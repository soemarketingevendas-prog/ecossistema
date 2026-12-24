create extension if not exists btree_gist with schema extensions;
create type public.perfil as enum ('super','admin','comercial','suporte','financeiro','instrutor','aluno');

create table public.marcas (id text primary key, nome text not null, ativa boolean not null default true);
insert into public.marcas(id,nome) values ('via-direta','Via Direta'),('soe','SOE'),('soe-sales','SOE Sales'),('studio-ufo','Studio UFO'),('viagemads','ViagemAds');

create table public.leads (
  id uuid primary key default gen_random_uuid(), marca_id text not null references public.marcas,
  nome text not null, whatsapp text, email text, cidade text, bairro text,
  categoria text check (categoria in ('A','B','A+B')), cambio text check (cambio in ('manual','automatico','tanto_faz')),
  modelos text, horarios text, origem text, licenca_aprendizagem boolean not null default false,
  etapa text not null default 'novo' check (etapa in ('novo','atendimento','proposta','aguardando_pagamento','pago','em_aulas','concluido','nova_categoria','perdido')),
  motivo_perda text, responsavel text, proximo_contato timestamptz, observacao text, criado_em timestamptz not null default now(),
  constraint perda_com_motivo check (etapa <> 'perdido' or coalesce(motivo_perda,'') <> ''));
create index on public.leads(marca_id, etapa);

create table public.lead_historico (id uuid primary key default gen_random_uuid(), lead_id uuid not null references public.leads on delete cascade,
  tipo text not null default 'nota', texto text not null, autor text, criado_em timestamptz not null default now());

create table public.instrutores (
  id uuid primary key default gen_random_uuid(), marca_id text not null default 'via-direta' references public.marcas,
  nome text not null, foto_url text, cidade text not null, bairros text[] not null default '{}', categorias text[] not null default '{}',
  etapa text not null default 'interessado' check (etapa in ('interessado','triagem','documentos','aprovado','ativo','suspenso','inativo')),
  entrevista_ok boolean not null default false, antecedencia_horas int not null default 24, nota numeric(2,1), criado_em timestamptz not null default now());
create table public.instrutor_contato (instrutor_id uuid primary key references public.instrutores on delete cascade, telefone text, email text, cpf_cnpj text, endereco text);
create table public.instrutor_pagamento (instrutor_id uuid primary key references public.instrutores on delete cascade, chave_pix text not null);
create table public.instrutor_documentos (
  id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  tipo text not null check (tipo in ('autorizacao_detran','cnh','antecedentes','identificacao','endereco','contrato','curso_atualizacao')),
  arquivo text, validade date, conferido boolean not null default false, conferido_por text, conferido_em timestamptz, unique(instrutor_id,tipo));
create table public.veiculos (
  id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  tipo text not null check (tipo in ('carro','moto')), modelo text not null, ano int not null, placa text,
  cambio text check (cambio in ('manual','automatico')), proprietario text, duplo_comando boolean not null default false,
  crlv_validade date, crlv_ok boolean not null default false, faixa_ok boolean not null default false, estado_ok boolean not null default false, seguro_ok boolean not null default false);
create table public.disponibilidade (id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  dia_semana int not null check (dia_semana between 0 and 6), inicio time not null, fim time not null, check (fim > inicio));
create table public.bloqueios (id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  inicio timestamptz not null, fim timestamptz not null, tipo text not null default 'particular' check (tipo in ('particular','folga','google')), anotacao text, check (fim > inicio));

create table public.acessos (
  id uuid primary key default gen_random_uuid(), email text not null check (email = lower(email)), perfil public.perfil not null,
  marca_id text references public.marcas, instrutor_id uuid references public.instrutores on delete cascade, lead_id uuid references public.leads on delete cascade,
  ativo boolean not null default true, criado_em timestamptz not null default now(),
  check ((perfil='super') = (marca_id is null)), check ((perfil='instrutor') = (instrutor_id is not null)), check ((perfil='aluno') = (lead_id is not null)));
create unique index on public.acessos (email, coalesce(marca_id,''), perfil);

create table public.tabela_pacotes (id uuid primary key default gen_random_uuid(), marca_id text not null default 'via-direta' references public.marcas,
  nome text not null, aulas int not null check (aulas>0), preco numeric(10,2) not null check (preco>=0), validade_meses int not null default 6, ativo boolean not null default true);
insert into public.tabela_pacotes(nome,aulas,preco) values ('Essencial',2,220),('Mais pedido',5,500),('Completo',10,900);
create table public.regras_repasse (id uuid primary key default gen_random_uuid(), marca_id text not null default 'via-direta' references public.marcas,
  percentual_instrutor numeric(5,2) not null check (percentual_instrutor between 0 and 100), vigente_desde timestamptz not null default now());
insert into public.regras_repasse(percentual_instrutor) values (75);

create table public.pacotes (
  id uuid primary key default gen_random_uuid(), marca_id text not null default 'via-direta' references public.marcas,
  lead_id uuid not null references public.leads, instrutor_id uuid not null references public.instrutores, tabela_id uuid not null references public.tabela_pacotes,
  aulas int not null, preco_total numeric(10,2) not null, forma text not null check (forma in ('pix','cartao')),
  status text not null default 'aguardando' check (status in ('aguardando','pago','cancelado','estornado')), cobranca_id text, pago_em timestamptz, valido_ate date,
  vendido_por text, criado_em timestamptz not null default now());
create table public.pacote_repasse (pacote_id uuid primary key references public.pacotes on delete cascade, percentual_instrutor numeric(5,2) not null, valor_aula_instrutor numeric(10,2) not null);

create table public.aulas (
  id uuid primary key default gen_random_uuid(), pacote_id uuid not null references public.pacotes, instrutor_id uuid not null references public.instrutores,
  lead_id uuid not null references public.leads, inicio timestamptz not null, fim timestamptz not null, local text not null,
  status text not null default 'agendada' check (status in ('agendada','confirmada','aguardando_validacao','concluida','divergente','falta_aluno','falta_instrutor','cancelada','cancelada_tardia')),
  motivo text, excecao_por text, concluida_em timestamptz, criado_em timestamptz not null default now(), check (fim > inicio),
  constraint sem_conflito exclude using gist (instrutor_id with =, tstzrange(inicio,fim) with &&) where (status in ('agendada','confirmada','aguardando_validacao')));
create table public.validacoes (id uuid primary key default gen_random_uuid(), aula_id uuid not null references public.aulas on delete cascade,
  lado text not null check (lado in ('aluno','instrutor')), aconteceu boolean not null, observacao text, autor text not null, criado_em timestamptz not null default now(), unique(aula_id,lado));

create table public.repasses (id uuid primary key default gen_random_uuid(), marca_id text not null default 'via-direta' references public.marcas, instrutor_id uuid not null references public.instrutores,
  segunda date not null, valor numeric(10,2) not null default 0, status text not null default 'aberto' check (status in ('aberto','aprovado','pago')),
  aprovado_por text, aprovado_em timestamptz, pago_em timestamptz, comprovante text, unique(instrutor_id,segunda));
create table public.repasse_itens (aula_id uuid primary key references public.aulas, repasse_id uuid not null references public.repasses on delete cascade, valor numeric(10,2) not null);

create table public.procura_sem_instrutor (id uuid primary key default gen_random_uuid(), marca_id text not null default 'via-direta' references public.marcas,
  lead_id uuid references public.leads on delete set null, cidade text not null, categoria text, cambio text, criado_em timestamptz not null default now());
create table public.auditoria (id bigint generated always as identity primary key, tabela text not null, registro text, acao text not null, autor text, antes jsonb, depois jsonb, criado_em timestamptz not null default now());

-- quem sou eu: só vale e-mail confirmado
create function public.meu_email() returns text language sql stable security definer set search_path='' as
$$ select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null $$;
create function public.sou_super() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where email = public.meu_email() and ativo and perfil='super') $$;
create function public.pode(p_marca text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where email = public.meu_email() and ativo and (perfil='super' or (marca_id=p_marca and perfil = any(p_perfis)))) $$;
create function public.meu_instrutor() returns uuid language sql stable security definer set search_path='' as
$$ select instrutor_id from public.acessos where email = public.meu_email() and ativo and perfil='instrutor' limit 1 $$;
create function public.meu_lead() returns uuid language sql stable security definer set search_path='' as
$$ select lead_id from public.acessos where email = public.meu_email() and ativo and perfil='aluno' limit 1 $$;
create function public.marca_do_instrutor(p uuid) returns text language sql stable security definer set search_path='' as
$$ select marca_id from public.instrutores where id=p $$;

-- instrutor só é aprovado com tudo conferido
create function public.pendencias_instrutor(p uuid) returns text[] language sql stable security definer set search_path='' as $$
  select array_remove(array(select 'documento:'||t from unnest(array['autorizacao_detran','cnh','antecedentes','identificacao','endereco','contrato']) t
      where not exists(select 1 from public.instrutor_documentos d where d.instrutor_id=p and d.tipo=t and d.conferido and (d.validade is null or d.validade >= current_date) and (t not in ('autorizacao_detran','cnh') or d.validade is not null)))
    || case when exists(select 1 from public.instrutor_pagamento where instrutor_id=p) then null else 'chave_pix' end
    || case when (select entrevista_ok from public.instrutores where id=p) then null else 'entrevista' end
    || case when exists(select 1 from public.veiculos v where v.instrutor_id=p and v.crlv_ok and v.faixa_ok and v.estado_ok and v.seguro_ok and (v.crlv_validade is null or v.crlv_validade>=current_date)
         and extract(year from current_date)-v.ano <= case v.tipo when 'moto' then 8 else 12 end) then null else 'veiculo' end, null)
  where public.meu_instrutor()=p or public.pode(public.marca_do_instrutor(p),'admin','suporte','comercial','financeiro') $$;
create function public.tg_instrutor() returns trigger language plpgsql security definer set search_path='' as $$
declare f text[]; begin
  if new.etapa in ('aprovado','ativo') and (tg_op='INSERT' or old.etapa not in ('aprovado','ativo')) then
    if not public.pode(new.marca_id,'admin') then raise exception 'Só o administrador aprova instrutor'; end if;
    f := public.pendencias_instrutor(new.id);
    if new.entrevista_ok then f := array_remove(f,'entrevista'); end if;
    if coalesce(cardinality(f),1) > 0 then raise exception 'Faltam itens: %', array_to_string(f,', '); end if;
  end if; return new; end $$;
create trigger instrutor_aprovacao before insert or update on public.instrutores for each row execute function public.tg_instrutor();
create function public.tg_documento() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.conferido then new.conferido_por:=public.meu_email(); new.conferido_em:=now(); else new.conferido_por:=null; new.conferido_em:=null; end if; return new; end $$;
create trigger documento_conferido before insert or update of conferido on public.instrutor_documentos for each row execute function public.tg_documento();

create function public.buscar_instrutores(p_cidade text, p_categoria text, p_cambio text default 'tanto_faz', p_bairro text default null)
returns table(id uuid, nome text, foto_url text, cidade text, bairros text[], categorias text[], nota numeric, veiculos jsonb, no_bairro boolean)
language sql stable security definer set search_path='' as $$
  select i.id,i.nome,i.foto_url,i.cidade,i.bairros,i.categorias,i.nota,
    (select jsonb_agg(jsonb_build_object('tipo',v.tipo,'modelo',v.modelo,'ano',v.ano,'cambio',v.cambio,'duplo_comando',v.duplo_comando)) from public.veiculos v where v.instrutor_id=i.id),
    coalesce(p_bairro = any(i.bairros),false)
  from public.instrutores i
  where public.pode('via-direta','admin','comercial','suporte') and i.marca_id='via-direta' and i.etapa in ('aprovado','ativo') and lower(i.cidade)=lower(p_cidade)
    and string_to_array(p_categoria,'+') <@ i.categorias
    and (p_cambio='tanto_faz' or p_categoria='A' or exists(select 1 from public.veiculos v where v.instrutor_id=i.id and v.tipo='carro' and v.cambio=p_cambio))
    and cardinality(public.pendencias_instrutor(i.id))=0
  order by 9 desc, i.nota desc nulls last, i.nome $$;
create function public.agenda_ocupada(p_instrutor uuid, p_de timestamptz, p_ate timestamptz) returns table(inicio timestamptz, fim timestamptz)
language sql stable security definer set search_path='' as $$
  select x.inicio,x.fim from (select b.inicio,b.fim from public.bloqueios b where b.instrutor_id=p_instrutor
    union all select a.inicio,a.fim from public.aulas a where a.instrutor_id=p_instrutor and a.status in ('agendada','confirmada','aguardando_validacao','concluida')) x
  where x.inicio<p_ate and x.fim>p_de and (public.meu_instrutor()=p_instrutor or public.pode(public.marca_do_instrutor(p_instrutor),'admin','comercial','suporte')) order by 1 $$;

-- venda: preço sempre vem da tabela da central
create function public.vender_pacote(p_lead uuid, p_instrutor uuid, p_tabela uuid, p_forma text) returns uuid language plpgsql security definer set search_path='' as $$
declare t public.tabela_pacotes; l public.leads; i public.instrutores; pc numeric; r uuid; begin
  select * into l from public.leads where id=p_lead; select * into i from public.instrutores where id=p_instrutor; select * into t from public.tabela_pacotes where id=p_tabela and ativo;
  if l.id is null or i.id is null or t.id is null or l.marca_id<>i.marca_id or t.marca_id<>l.marca_id then raise exception 'Venda inválida'; end if;
  if not public.pode(l.marca_id,'admin','comercial') then raise exception 'Sem permissão'; end if;
  if not public.pode(l.marca_id,'admin') and l.responsavel is distinct from public.meu_email() then raise exception 'Este aluno é de outro vendedor'; end if;
  if i.etapa not in ('aprovado','ativo') or coalesce(cardinality(public.pendencias_instrutor(i.id)),1)>0 then raise exception 'Instrutor com pendência'; end if;
  select percentual_instrutor into pc from public.regras_repasse where marca_id=l.marca_id and vigente_desde<=now() order by vigente_desde desc limit 1;
  if pc is null then raise exception 'Falta a regra de repasse'; end if;
  insert into public.pacotes(marca_id,lead_id,instrutor_id,tabela_id,aulas,preco_total,forma,vendido_por) values (l.marca_id,l.id,i.id,t.id,t.aulas,t.preco,p_forma,public.meu_email()) returning id into r;
  insert into public.pacote_repasse values (r,pc,round(t.preco/t.aulas*pc/100,2));
  update public.leads set etapa='aguardando_pagamento' where id=l.id; return r; end $$;
create function public.confirmar_pagamento(p_pacote uuid, p_cobranca text default null) returns void language plpgsql security definer set search_path='' as $$
declare p public.pacotes; begin select * into p from public.pacotes where id=p_pacote for update;
  if p.id is null or not public.pode(p.marca_id,'admin','financeiro') then raise exception 'Sem permissão'; end if;
  if p.status<>'aguardando' then raise exception 'Pacote não está aguardando pagamento'; end if;
  update public.pacotes set status='pago', pago_em=now(), cobranca_id=coalesce(p_cobranca,cobranca_id),
    valido_ate=((now() at time zone 'America/Sao_Paulo')::date + make_interval(months=>(select validade_meses from public.tabela_pacotes where id=p.tabela_id)))::date where id=p.id;
  update public.leads set etapa='pago' where id=p.lead_id; end $$;
create function public.saldo_pacote(p uuid) returns int language sql stable security definer set search_path='' as $$
  select k.aulas - (select count(*) from public.aulas a where a.pacote_id=k.id and a.status not in ('cancelada','falta_instrutor'))::int from public.pacotes k
  where k.id=p and (k.lead_id=public.meu_lead() or k.instrutor_id=public.meu_instrutor() or public.pode(k.marca_id,'admin','comercial','suporte','financeiro')) $$;

create function public.propor_aula(p_pacote uuid, p_inicio timestamptz, p_fim timestamptz, p_local text) returns uuid language plpgsql security definer set search_path='' as $$
declare k public.pacotes; i public.instrutores; r uuid; li timestamp := p_inicio at time zone 'America/Sao_Paulo'; lf timestamp := p_fim at time zone 'America/Sao_Paulo'; begin
  select * into k from public.pacotes where id=p_pacote for update;
  if k.id is null or not public.pode(k.marca_id,'admin','comercial','suporte') then raise exception 'Sem permissão'; end if;
  select * into i from public.instrutores where id=k.instrutor_id for update;
  if k.status<>'pago' or k.valido_ate < li::date then raise exception 'Pacote não está pago ou venceu'; end if;
  if not (select licenca_aprendizagem from public.leads where id=k.lead_id) then raise exception 'Falta a licença de aprendizagem do aluno'; end if;
  if i.etapa not in ('aprovado','ativo') or coalesce(cardinality(public.pendencias_instrutor(i.id)),1)>0 then raise exception 'Instrutor com pendência'; end if;
  if coalesce(public.saldo_pacote(k.id),0) < 1 then raise exception 'Pacote sem saldo de aulas'; end if;
  if p_inicio < now() + make_interval(hours=>i.antecedencia_horas) then raise exception 'Antes da antecedência mínima do instrutor'; end if;
  if li::date<>lf::date or not exists(select 1 from public.disponibilidade d where d.instrutor_id=i.id and d.dia_semana=extract(dow from li) and d.inicio<=li::time and d.fim>=lf::time) then raise exception 'Fora dos horários do instrutor'; end if;
  if exists(select 1 from public.bloqueios b where b.instrutor_id=i.id and b.inicio<p_fim and b.fim>p_inicio) then raise exception 'Horário ocupado'; end if;
  insert into public.aulas(pacote_id,instrutor_id,lead_id,inicio,fim,local) values (k.id,k.instrutor_id,k.lead_id,p_inicio,p_fim,p_local) returning id into r;
  update public.leads set etapa='em_aulas' where id=k.lead_id and etapa='pago'; return r;
exception when exclusion_violation then raise exception 'Horário ocupado'; end $$;
create function public.responder_aula(p_aula uuid, p_aceita boolean, p_motivo text default null) returns void language plpgsql security definer set search_path='' as $$ begin
  update public.aulas set status=case when p_aceita then 'confirmada' else 'cancelada' end, motivo=p_motivo where id=p_aula and status='agendada' and inicio>now() and instrutor_id=public.meu_instrutor();
  if not found then raise exception 'Aula não está aguardando sua confirmação'; end if; end $$;
create function public.cancelar_aula(p_aula uuid, p_motivo text, p_excecao boolean default false) returns text language plpgsql security definer set search_path='' as $$
declare a public.aulas; m text; equipe boolean; s text; begin
  select * into a from public.aulas where id=p_aula for update; select marca_id into m from public.pacotes where id=a.pacote_id;
  equipe := public.pode(m,'admin','suporte');
  if a.id is null or (equipe or a.lead_id=public.meu_lead() or a.instrutor_id=public.meu_instrutor()) is not true then raise exception 'Sem permissão'; end if;
  if not (a.status='agendada' or (a.status='confirmada' and a.inicio>now())) then raise exception 'Esta aula não pode mais ser cancelada'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  if p_excecao and not equipe then raise exception 'Só o suporte aprova exceção'; end if;
  s := case when a.instrutor_id=public.meu_instrutor() or a.status='agendada' or p_excecao or a.inicio-now() >= interval '24 hours' then 'cancelada' else 'cancelada_tardia' end;
  update public.aulas set status=s, motivo=p_motivo, excecao_por=case when p_excecao then public.meu_email() end where id=a.id; return s; end $$;
create function public.registrar_ocorrencia(p_aula uuid, p_status text, p_motivo text) returns void language plpgsql security definer set search_path='' as $$
declare a public.aulas; begin select * into a from public.aulas where id=p_aula for update;
  if a.id is null or not public.pode((select marca_id from public.pacotes where id=a.pacote_id),'admin','suporte') then raise exception 'Sem permissão'; end if;
  if p_status not in ('falta_aluno','falta_instrutor','concluida') or a.fim>now() or a.status not in ('confirmada','aguardando_validacao','divergente') then raise exception 'Mudança não permitida'; end if;
  if p_status='concluida' and (a.status<>'divergente' or not public.pode((select marca_id from public.pacotes where id=a.pacote_id),'admin')) then raise exception 'Só o administrador conclui uma aula divergente'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  update public.aulas set status=p_status, motivo=p_motivo, concluida_em=case when p_status='concluida' then now() end where id=a.id; end $$;
create function public.validar_aula(p_aula uuid, p_aconteceu boolean, p_obs text default null) returns text language plpgsql security definer set search_path='' as $$
declare a public.aulas; v_lado text; s text; begin
  select * into a from public.aulas where id=p_aula for update;
  v_lado := case when a.instrutor_id=public.meu_instrutor() then 'instrutor' when a.lead_id=public.meu_lead() then 'aluno' end;
  if v_lado is null then raise exception 'Sem permissão'; end if;
  if a.fim>now() then raise exception 'A aula ainda não terminou'; end if;
  if a.status not in ('confirmada','aguardando_validacao') then raise exception 'Esta aula não está aguardando validação'; end if;
  insert into public.validacoes(aula_id,lado,aconteceu,observacao,autor) values (a.id,v_lado,p_aconteceu,p_obs,public.meu_email());
  s := case when exists(select 1 from public.validacoes where aula_id=a.id and not aconteceu) then 'divergente'
    when (select count(*) from public.validacoes where aula_id=a.id)=2 then 'concluida' else 'aguardando_validacao' end;
  update public.aulas set status=s, concluida_em=case when s='concluida' then now() end where id=a.id; return s;
exception when unique_violation then raise exception 'Você já respondeu esta aula'; end $$;
create function public.minhas_aulas() returns table(id uuid, inicio timestamptz, fim timestamptz, local text, status text, com_quem text, categoria text, ja_respondi boolean)
language sql stable security definer set search_path='' as $$
  select a.id,a.inicio,a.fim,a.local,a.status, case when a.instrutor_id=public.meu_instrutor() then l.nome else i.nome end, l.categoria,
    exists(select 1 from public.validacoes v where v.aula_id=a.id and v.lado = case when a.instrutor_id=public.meu_instrutor() then 'instrutor' else 'aluno' end)
  from public.aulas a join public.leads l on l.id=a.lead_id join public.instrutores i on i.id=a.instrutor_id
  where a.instrutor_id=public.meu_instrutor() or a.lead_id=public.meu_lead() order by a.inicio $$;

-- fecha segunda, paga terça; aula nunca entra duas vezes
create function public.fechar_semana(p_segunda date) returns int language plpgsql security definer set search_path='' as $$
declare n int; corte timestamptz := p_segunda::timestamp at time zone 'America/Sao_Paulo'; begin
  if not public.pode('via-direta','admin','financeiro') then raise exception 'Sem permissão'; end if;
  if extract(isodow from p_segunda)<>1 or corte>now() then raise exception 'Escolha uma segunda-feira que já chegou'; end if;
  perform pg_advisory_xact_lock(hashtext('fechar_semana'));
  insert into public.repasses(instrutor_id,segunda) select distinct a.instrutor_id,p_segunda from public.aulas a
    where a.status='concluida' and a.concluida_em<corte and not exists(select 1 from public.repasse_itens x where x.aula_id=a.id) on conflict do nothing;
  insert into public.repasse_itens(aula_id,repasse_id,valor) select a.id,r.id,pr.valor_aula_instrutor from public.aulas a
    join public.repasses r on r.instrutor_id=a.instrutor_id and r.segunda=p_segunda and r.status='aberto' join public.pacote_repasse pr on pr.pacote_id=a.pacote_id
    where a.status='concluida' and a.concluida_em<corte on conflict do nothing;
  get diagnostics n = row_count;
  update public.repasses r set valor=coalesce((select sum(valor) from public.repasse_itens where repasse_id=r.id),0) where r.segunda=p_segunda and r.status='aberto'; return n; end $$;
create function public.avancar_repasse(p_repasse uuid, p_comprovante text default null) returns text language plpgsql security definer set search_path='' as $$
declare r public.repasses; begin select * into r from public.repasses where id=p_repasse for update;
  if r.id is null or not public.pode(r.marca_id,'admin','financeiro') then raise exception 'Sem permissão'; end if;
  if r.status='aberto' then update public.repasses set status='aprovado',aprovado_por=public.meu_email(),aprovado_em=now() where id=r.id; return 'aprovado';
  elsif r.status='aprovado' then if coalesce(trim(p_comprovante),'')='' then raise exception 'Informe o comprovante'; end if;
    update public.repasses set status='pago',pago_em=now(),comprovante=p_comprovante where id=r.id; return 'pago'; end if;
  raise exception 'Repasse já pago'; end $$;

-- etapas de dinheiro e de aula só mudam pelas funções
create function public.tg_lead() returns trigger language plpgsql set search_path='' as $$ begin
  if current_user='authenticated' and new.etapa is distinct from old.etapa and (new.etapa in ('aguardando_pagamento','pago','em_aulas') or old.etapa in ('pago','em_aulas') and new.etapa not in ('concluido','nova_categoria')) then
    raise exception 'Esta etapa muda sozinha pela venda, pelo pagamento ou pela aula'; end if; return new; end $$;
create trigger lead_etapa before update on public.leads for each row execute function public.tg_lead();
create function public.tg_acesso() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.instrutor_id is not null and (select marca_id from public.instrutores where id=new.instrutor_id) is distinct from new.marca_id
    or new.lead_id is not null and (select marca_id from public.leads where id=new.lead_id) is distinct from new.marca_id then raise exception 'Cadastro de outra marca'; end if; return new; end $$;
create trigger acesso_marca before insert or update on public.acessos for each row execute function public.tg_acesso();

create function public.tg_auditoria() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb := to_jsonb(coalesce(new,old)); begin
  insert into public.auditoria(tabela,registro,acao,autor,antes,depois) values (tg_table_name,coalesce(j->>'id',j->>'instrutor_id'),tg_op,public.meu_email(),
    case when tg_op<>'INSERT' then to_jsonb(old)-'chave_pix' end, case when tg_op<>'DELETE' then to_jsonb(new)-'chave_pix' end); return null; end $$;
do $$ declare t text; begin
  foreach t in array array['leads','instrutores','instrutor_pagamento','instrutor_documentos','veiculos','acessos','tabela_pacotes','regras_repasse','pacotes','aulas','repasses'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.tg_auditoria()',t); end loop;
  for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon',t); end loop; end $$;

create policy ler on public.marcas for select to authenticated using (public.sou_super() or exists(select 1 from public.acessos a where a.marca_id=marcas.id and a.ativo and a.email=public.meu_email()));
create policy meu on public.acessos for select to authenticated using (email=public.meu_email() or public.sou_super() or public.pode(marca_id,'admin'));
create policy super_tudo on public.acessos for all to authenticated using (public.sou_super()) with check (public.sou_super());
create policy admin_inclui on public.acessos for insert to authenticated with check (public.pode(marca_id,'admin') and perfil not in ('super','admin'));
create policy admin_muda on public.acessos for update to authenticated using (public.pode(marca_id,'admin') and perfil not in ('super','admin')) with check (public.pode(marca_id,'admin') and perfil not in ('super','admin'));
create policy equipe_ve on public.leads for select to authenticated using (public.pode(marca_id,'admin','suporte','financeiro') or (public.pode(marca_id,'comercial') and (responsavel is null or responsavel=public.meu_email())));
create policy vende_inclui on public.leads for insert to authenticated with check (etapa in ('novo','atendimento') and (public.pode(marca_id,'admin') or (public.pode(marca_id,'comercial') and responsavel=public.meu_email())));
create policy equipe_muda on public.leads for update to authenticated using (public.pode(marca_id,'admin','suporte') or (public.pode(marca_id,'comercial') and (responsavel is null or responsavel=public.meu_email())))
  with check (public.pode(marca_id,'admin','suporte') or (public.pode(marca_id,'comercial') and responsavel=public.meu_email()));
create policy historico_ve on public.lead_historico for select to authenticated using (exists(select 1 from public.leads l where l.id=lead_id and public.pode(l.marca_id,'admin','comercial','suporte')));
create policy historico_inclui on public.lead_historico for insert to authenticated with check (autor=public.meu_email() and exists(select 1 from public.leads l where l.id=lead_id and public.pode(l.marca_id,'admin','comercial','suporte')));
create policy ve on public.instrutores for select to authenticated using (public.pode(marca_id,'admin','comercial','suporte','financeiro') or id=public.meu_instrutor() or id in (select p.instrutor_id from public.pacotes p where p.lead_id=public.meu_lead()));
create policy inclui on public.instrutores for insert to authenticated with check (public.pode(marca_id,'admin','comercial','suporte'));
create policy muda on public.instrutores for update to authenticated using (public.pode(marca_id,'admin','suporte')) with check (public.pode(marca_id,'admin','suporte'));
create policy cuida on public.instrutor_contato for all to authenticated using (public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte')) with check (public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte'));
create policy meu_contato on public.instrutor_contato for select to authenticated using (instrutor_id=public.meu_instrutor());
create policy cuida on public.instrutor_pagamento for all to authenticated using (public.pode(public.marca_do_instrutor(instrutor_id),'admin','financeiro')) with check (public.pode(public.marca_do_instrutor(instrutor_id),'admin','financeiro'));
create policy meu_pagamento on public.instrutor_pagamento for select to authenticated using (instrutor_id=public.meu_instrutor());
create policy cuida on public.instrutor_documentos for all to authenticated using (public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte')) with check (public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte'));
create policy meus on public.instrutor_documentos for select to authenticated using (instrutor_id=public.meu_instrutor());
create policy cuida on public.veiculos for all to authenticated using (public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte')) with check (public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte'));
create policy ve on public.veiculos for select to authenticated using (instrutor_id=public.meu_instrutor() or public.pode(public.marca_do_instrutor(instrutor_id),'comercial'));
create policy minha on public.disponibilidade for all to authenticated using (instrutor_id=public.meu_instrutor() or public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte')) with check (instrutor_id=public.meu_instrutor() or public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte'));
create policy ve on public.disponibilidade for select to authenticated using (public.pode(public.marca_do_instrutor(instrutor_id),'comercial'));
create policy meus on public.bloqueios for all to authenticated using (instrutor_id=public.meu_instrutor()) with check (instrutor_id=public.meu_instrutor());
create policy ve on public.tabela_pacotes for select to authenticated using (public.pode(marca_id,'comercial','suporte','financeiro'));
create policy cuida on public.tabela_pacotes for all to authenticated using (public.pode(marca_id,'admin')) with check (public.pode(marca_id,'admin'));
create policy ve on public.regras_repasse for select to authenticated using (public.pode(marca_id,'admin','financeiro'));
create policy inclui on public.regras_repasse for insert to authenticated with check (public.pode(marca_id,'admin'));
create policy ve on public.pacotes for select to authenticated using (public.pode(marca_id,'admin','suporte','financeiro') or (public.pode(marca_id,'comercial') and vendido_por=public.meu_email()) or lead_id=public.meu_lead());
create policy ve on public.pacote_repasse for select to authenticated using (exists(select 1 from public.pacotes p where p.id=pacote_id and public.pode(p.marca_id,'admin','financeiro')));
create policy ve on public.aulas for select to authenticated using (instrutor_id=public.meu_instrutor() or lead_id=public.meu_lead() or public.pode(public.marca_do_instrutor(instrutor_id),'admin','suporte','financeiro')
  or (public.pode(public.marca_do_instrutor(instrutor_id),'comercial') and exists(select 1 from public.pacotes p where p.id=pacote_id and p.vendido_por=public.meu_email())));
create policy ve on public.validacoes for select to authenticated using (autor=public.meu_email() or exists(select 1 from public.aulas a where a.id=aula_id and public.pode(public.marca_do_instrutor(a.instrutor_id),'admin','suporte','financeiro')));
create policy ve on public.repasses for select to authenticated using (instrutor_id=public.meu_instrutor() or public.pode(marca_id,'admin','financeiro'));
create policy ve on public.repasse_itens for select to authenticated using (exists(select 1 from public.repasses r where r.id=repasse_id and (r.instrutor_id=public.meu_instrutor() or public.pode(r.marca_id,'admin','financeiro'))));
create policy cuida on public.procura_sem_instrutor for all to authenticated using (public.pode(marca_id,'admin','comercial','suporte')) with check (public.pode(marca_id,'admin','comercial','suporte'));
create policy ve on public.auditoria for select to authenticated using (public.sou_super() or public.pode('via-direta','admin'));

grant select,insert,update,delete on all tables in schema public to authenticated;
do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and not exists(select 1 from pg_depend d where d.objid=p.oid and d.deptype='e') loop
  execute format('revoke execute on function %s from public, anon',f); execute format('grant execute on function %s to authenticated',f); end loop; end $$;
