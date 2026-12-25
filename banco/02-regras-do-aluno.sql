-- Prazo e taxa de cancelamento configuráveis, pedido de remarcação e trava do repasse no banco (25/12/2026)

-- Uma linha por empresa. "taxa" hoje é a própria aula: cancelar fora do prazo consome a aula ou não.
create table public.regras_aula (empresa_id text primary key references public.empresas on delete cascade,
  prazo_cancelar_horas int not null default 24 check (prazo_cancelar_horas between 0 and 168),
  prazo_remarcar_horas int not null default 24 check (prazo_remarcar_horas between 0 and 168),
  tardia_consome boolean not null default true);
insert into public.regras_aula(empresa_id) values ('via-direta');

create table public.pedidos_remarcacao (id uuid primary key default gen_random_uuid(), aula_id uuid not null references public.aulas on delete cascade,
  inicio timestamptz not null, fim timestamptz not null, motivo text not null check (trim(motivo)<>''),
  situacao text not null default 'pendente' check (situacao in ('pendente','aceito','recusado')),
  pedido_por text not null, resposta text, respondido_por text, respondido_em timestamptz, criado_em timestamptz not null default now(), check (fim>inicio));
create unique index um_pedido_pendente on public.pedidos_remarcacao(aula_id) where situacao='pendente';

alter table public.regras_aula enable row level security; alter table public.pedidos_remarcacao enable row level security;
revoke all on public.regras_aula, public.pedidos_remarcacao from anon, authenticated;
grant select on public.regras_aula, public.pedidos_remarcacao to authenticated;
grant update (prazo_cancelar_horas, prazo_remarcar_horas, tardia_consome) on public.regras_aula to authenticated;
grant all on public.regras_aula, public.pedidos_remarcacao to service_role;
create policy ve on public.regras_aula for select to authenticated using (public.sou_super() or public.sou_da_empresa(empresa_id));
create policy muda on public.regras_aula for update to authenticated using (public.pode_aulas(empresa_id,'admin')) with check (public.pode_aulas(empresa_id,'admin'));
-- segue quem enxerga a aula
create policy ve on public.pedidos_remarcacao for select to authenticated using (exists(select 1 from public.aulas a where a.id=aula_id));
create trigger auditar after insert or update or delete on public.regras_aula for each row execute function public.tg_auditoria();

-- mesmas travas de propor_aula, sem contar a própria aula que está mudando
create function public.conferir_novo_horario(p_aula uuid, p_inicio timestamptz, p_fim timestamptz) returns void language plpgsql stable security definer set search_path='' as $$
declare a public.aulas; k public.pacotes; i public.instrutores; li timestamp := p_inicio at time zone 'America/Sao_Paulo'; lf timestamp := p_fim at time zone 'America/Sao_Paulo'; begin
  select * into a from public.aulas where id=p_aula; select * into k from public.pacotes where id=a.pacote_id; select * into i from public.instrutores where id=a.instrutor_id;
  if k.status<>'pago' or k.valido_ate < li::date then raise exception 'Pacote não está pago ou venceu'; end if;
  if i.etapa not in ('aprovado','ativo') then raise exception 'Instrutor não está atendendo'; end if;
  if p_inicio < now() + make_interval(hours=>i.antecedencia_horas) then raise exception 'Escolha um horário com pelo menos % horas de antecedência', i.antecedencia_horas; end if;
  if li::date<>lf::date or not exists(select 1 from public.disponibilidade d where d.instrutor_id=i.id and d.dia_semana=extract(dow from li) and d.inicio<=li::time and d.fim>=lf::time) then raise exception 'Fora dos horários do instrutor'; end if;
  if exists(select 1 from public.bloqueios b where b.instrutor_id=i.id and b.inicio<p_fim and b.fim>p_inicio)
    or exists(select 1 from public.aulas x where x.instrutor_id=i.id and x.id<>a.id and x.status in ('agendada','confirmada','aguardando_validacao') and x.inicio<p_fim and x.fim>p_inicio) then raise exception 'Horário ocupado'; end if; end $$;

-- o aluno escolhe só o começo: a duração é a mesma da aula marcada
create function public.pedir_remarcacao(p_aula uuid, p_inicio timestamptz, p_motivo text) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.aulas; r public.regras_aula; f timestamptz; id_novo uuid; begin
  select * into a from public.aulas where id=p_aula for update;
  if a.id is null or a.contato_id is distinct from public.meu_contato() then raise exception 'Sem permissão'; end if;
  if a.status not in ('agendada','confirmada') or a.inicio<=now() then raise exception 'Esta aula não pode mais ser remarcada'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  if p_inicio is null then raise exception 'Escolha o novo horário'; end if;
  select x.* into r from public.regras_aula x join public.pacotes k on k.empresa_id=x.empresa_id where k.id=a.pacote_id;
  if a.status='confirmada' and a.inicio-now() < make_interval(hours=>coalesce(r.prazo_remarcar_horas,24)) then raise exception 'O prazo para remarcar é de % horas antes da aula', coalesce(r.prazo_remarcar_horas,24); end if;
  f := p_inicio+(a.fim-a.inicio); perform public.conferir_novo_horario(a.id,p_inicio,f);
  insert into public.pedidos_remarcacao(aula_id,inicio,fim,motivo,pedido_por) values (a.id,p_inicio,f,trim(p_motivo),public.meu_email()) returning id into id_novo; return id_novo;
exception when unique_violation then raise exception 'Já existe um pedido esperando resposta para esta aula'; end $$;

-- aceito pelo instrutor, a aula já fica confirmada; aceito pela central, o instrutor ainda confirma
create function public.responder_remarcacao(p_pedido uuid, p_aceita boolean, p_resposta text default null) returns void language plpgsql security definer set search_path='' as $$
declare p public.pedidos_remarcacao; a public.aulas; instrutor boolean; begin
  select * into a from public.aulas where id=(select aula_id from public.pedidos_remarcacao where id=p_pedido) for update;
  select * into p from public.pedidos_remarcacao where id=p_pedido for update;
  instrutor := coalesce(a.instrutor_id=public.meu_instrutor(),false);
  if p.id is null or not (instrutor or public.pode_aulas(public.empresa_do_instrutor(a.instrutor_id),'admin','suporte')) then raise exception 'Sem permissão'; end if;
  if p.situacao<>'pendente' then raise exception 'Este pedido já foi respondido'; end if;
  if p_aceita is null then raise exception 'Responda sim ou não'; end if;
  if p_aceita then
    if a.status not in ('agendada','confirmada') or a.inicio<=now() then raise exception 'Esta aula não pode mais ser remarcada'; end if;
    perform public.conferir_novo_horario(a.id,p.inicio,p.fim);
    update public.aulas set inicio=p.inicio, fim=p.fim, status=case when instrutor then 'confirmada' else 'agendada' end where id=a.id;
  elsif coalesce(trim(p_resposta),'')='' then raise exception 'Informe o motivo'; end if;
  update public.pedidos_remarcacao set situacao=case when p_aceita then 'aceito' else 'recusado' end, resposta=nullif(trim(p_resposta),''), respondido_por=public.meu_email(), respondido_em=now() where id=p.id;
exception when exclusion_violation then raise exception 'Horário ocupado'; end $$;

-- igual à base v3, trocando as 24 horas fixas pela regra da empresa
create or replace function public.cancelar_aula(p_aula uuid, p_motivo text, p_excecao boolean default false) returns text language plpgsql security definer set search_path='' as $$
declare a public.aulas; m text; equipe boolean; s text; r public.regras_aula; begin
  select * into a from public.aulas where id=p_aula for update; select empresa_id into m from public.pacotes where id=a.pacote_id; select * into r from public.regras_aula where empresa_id=m;
  equipe := public.pode_aulas(m,'admin','suporte');
  if a.id is null or (equipe or a.contato_id=public.meu_contato() or a.instrutor_id=public.meu_instrutor()) is not true then raise exception 'Sem permissão'; end if;
  if not (a.status='agendada' or (a.status='confirmada' and a.inicio>now())) then raise exception 'Esta aula não pode mais ser cancelada'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  if p_excecao and not equipe then raise exception 'Só o suporte aprova exceção'; end if;
  s := case when a.instrutor_id=public.meu_instrutor() or a.status='agendada' or p_excecao or not coalesce(r.tardia_consome,true) or a.inicio-now() >= make_interval(hours=>coalesce(r.prazo_cancelar_horas,24)) then 'cancelada' else 'cancelada_tardia' end;
  update public.aulas set status=s, motivo=p_motivo, excecao_por=case when p_excecao then public.meu_email() end where id=a.id; return s; end $$;

-- a central aceita a justificativa de quem cancelou fora do prazo e a aula volta para o saldo
create function public.aceitar_justificativa(p_aula uuid) returns void language plpgsql security definer set search_path='' as $$
declare a public.aulas; begin select * into a from public.aulas where id=p_aula for update;
  if a.id is null or not public.pode_aulas(public.empresa_do_instrutor(a.instrutor_id),'admin','suporte') then raise exception 'Sem permissão'; end if;
  if a.status<>'cancelada_tardia' then raise exception 'Esta aula não foi cancelada fora do prazo'; end if;
  update public.aulas set status='cancelada', excecao_por=public.meu_email() where id=a.id; end $$;

-- igual à base v3, com a trava: só aprova repasse em que o aluno e o instrutor disseram que cada aula aconteceu
create or replace function public.avancar_repasse(p_repasse uuid, p_comprovante text default null) returns text language plpgsql security definer set search_path='' as $$
declare r public.repasses; begin select * into r from public.repasses where id=p_repasse for update;
  if r.id is null or not public.pode_aulas(r.empresa_id,'admin','financeiro') then raise exception 'Sem permissão'; end if;
  if r.status<>'pago' and exists(select 1 from public.repasse_itens x where x.repasse_id=r.id and (select count(*) from public.validacoes v where v.aula_id=x.aula_id and v.aconteceu)<2) then raise exception 'Há aula sem a validação do aluno e do instrutor'; end if;
  if r.status='aberto' then update public.repasses set status='aprovado',aprovado_por=public.meu_email(),aprovado_em=now() where id=r.id; return 'aprovado';
  elsif r.status='aprovado' then if coalesce(trim(p_comprovante),'')='' then raise exception 'Informe o comprovante'; end if;
    update public.repasses set status='pago',pago_em=now(),comprovante=p_comprovante where id=r.id; return 'pago'; end if;
  raise exception 'Repasse já pago'; end $$;

revoke execute on function public.conferir_novo_horario(uuid,timestamptz,timestamptz) from public, anon, authenticated;
revoke execute on function public.pedir_remarcacao(uuid,timestamptz,text), public.responder_remarcacao(uuid,boolean,text), public.aceitar_justificativa(uuid) from public, anon;
grant execute on function public.pedir_remarcacao(uuid,timestamptz,text), public.responder_remarcacao(uuid,boolean,text), public.aceitar_justificativa(uuid) to authenticated;
