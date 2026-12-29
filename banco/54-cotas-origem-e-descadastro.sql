-- Cotas de consumo por empresa, origem de cada oportunidade e descadastro de canais. Precisa do 48.
-- Vale para teste e produção. Só acrescenta: não muda nem apaga tabela, função ou política que já existe.

-- 1. Cotas. Usuários e canais já têm limite no 20; aqui fica o que se gasta por mês. Sem linha = sem limite.
create table public.cotas (empresa_id text not null references public.empresas on delete cascade, recurso text not null check (recurso in ('mensagens','disparos','tokens_ia')),
  limite bigint not null check (limite>=0), alterado_por text, alterado_em timestamptz not null default now(), primary key (empresa_id, recurso));
create table public.consumos (empresa_id text not null references public.empresas on delete cascade, recurso text not null check (recurso in ('mensagens','disparos','tokens_ia')),
  mes date not null check (mes=date_trunc('month',mes)::date), usado bigint not null check (usado>0), primary key (empresa_id, recurso, mes));
create trigger auditar after insert or update or delete on public.cotas for each row execute function public.tg_auditoria();

-- Limite vazio tira a cota.
create function public.salvar_cota(p_empresa text, p_recurso text, p_limite bigint) returns void language plpgsql security definer set search_path='' as $$ begin
  if public.gere_crms() is not true then raise exception 'Sem permissão'; end if;
  if not exists(select 1 from public.empresas where id=p_empresa and tipo<>'padrao') then raise exception 'Empresa não encontrada'; end if;
  if p_limite is null then delete from public.cotas where empresa_id=p_empresa and recurso=p_recurso; return; end if;
  insert into public.cotas(empresa_id,recurso,limite,alterado_por) values (p_empresa,p_recurso,p_limite,public.meu_email())
    on conflict (empresa_id,recurso) do update set limite=excluded.limite, alterado_por=excluded.alterado_por, alterado_em=now(); end $$;
-- O mês corrente, sem nenhum preço: a direção da empresa vê o próprio consumo.
create function public.cotas_da(p_empresa text) returns table(recurso text, limite bigint, usado bigint) language plpgsql stable security definer set search_path='' as $$ begin
  if (public.gere_crms() or public.pode(p_empresa,'admin')) is not true then raise exception 'Sem permissão'; end if;
  return query select r.nome, c.limite, coalesce(u.usado,0) from unnest(array['mensagens','disparos','tokens_ia']) with ordinality r(nome,ordem)
    left join public.cotas c on c.empresa_id=p_empresa and c.recurso=r.nome
    left join public.consumos u on u.empresa_id=p_empresa and u.recurso=r.nome and u.mes=date_trunc('month',public.hoje_sp())::date order by r.ordem; end $$;
-- Soma e confere no mesmo comando: dois pedidos juntos não passam do limite. Falso = não cabe, e nada é somado. Só o servidor chama.
create function public.consumir_cota(p_empresa text, p_recurso text, p_quantidade bigint) returns boolean language plpgsql security definer set search_path='' as $$ declare teto bigint; begin
  if p_quantidade is null or p_quantidade<=0 then raise exception 'Quantidade inválida'; end if;
  select limite into teto from public.cotas where empresa_id=p_empresa and recurso=p_recurso;
  if p_quantidade>teto then return false; end if;
  insert into public.consumos as u (empresa_id,recurso,mes,usado) values (p_empresa,p_recurso,date_trunc('month',public.hoje_sp())::date,p_quantidade)
    on conflict (empresa_id,recurso,mes) do update set usado=u.usado+excluded.usado where teto is null or u.usado+excluded.usado<=teto;
  return found; end $$;

-- 2. De onde veio cada oportunidade. Os UTMs já são guardados em captacao_envios (30): isto só os lê por oportunidade.
-- security_invoker: valem as regras de quem consulta, e ninguém vê oportunidade que já não via.
create view public.negocio_origens with (security_invoker=true) as
select n.id negocio_id, n.empresa_id, coalesce(p.canal,nullif(trim(c.origem),''),'Não informada') canal, p.campanha_id, p.campanha,
  p.origem->>'utm_source' utm_source, p.origem->>'utm_medium' utm_medium, p.origem->>'utm_campaign' utm_campaign, p.origem->>'utm_content' utm_content, p.origem->>'utm_term' utm_term,
  p.criado_em chegou_em, u.canal ultimo_canal, u.campanha ultima_campanha, u.criado_em ultimo_envio_em
from public.negocios n left join public.contatos c on c.id=n.contato_id
  left join lateral (select * from public.captacao_envios v where v.negocio_id=n.id order by v.criado_em, v.id limit 1) p on true
  left join lateral (select * from public.captacao_envios v where v.negocio_id=n.id order by v.criado_em desc, v.id desc limit 1) u on true;

-- 3. Descadastro. Guarda o número ou e-mail, e não só o contato: apagar ou cadastrar a pessoa de novo não desfaz o pedido dela.
create table public.descadastros (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  canal text not null check (canal in ('whatsapp','email','sms','ligacao')), destino text not null check (destino<>''), contato_id uuid references public.contatos on delete set null,
  motivo text not null check (length(trim(motivo)) between 1 and 300), registrado_por text, criado_em timestamptz not null default now(), unique (empresa_id, canal, destino));
create index on public.descadastros(contato_id);
create trigger auditar after insert or update or delete on public.descadastros for each row execute function public.tg_auditoria();

create function public.destino_do(c public.contatos, p_canal text) returns text language sql immutable set search_path='' as
$$ select nullif(case when p_canal='email' then lower(trim(c.email)) else public.chave_telefone(c.telefone) end,'') $$;
create function public.descadastrado(p_contato uuid, p_canal text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.contatos c join public.descadastros d on d.empresa_id=c.empresa_id and d.canal=p_canal and d.destino=public.destino_do(c,p_canal) where c.id=p_contato) $$;
create function public.descadastrar(p_contato uuid, p_canal text, p_motivo text) returns void language plpgsql security definer set search_path='' as $$ declare c public.contatos; begin
  select * into c from public.contatos where id=p_contato;
  if c.id is null or public.muda_contato(c.empresa_id,c.responsavel) is not true then raise exception 'Sem permissão'; end if;
  if public.destino_do(c,p_canal) is null then raise exception 'O contato não tem esse dado cadastrado'; end if;
  insert into public.descadastros(empresa_id,canal,destino,contato_id,motivo,registrado_por) values (c.empresa_id,p_canal,public.destino_do(c,p_canal),c.id,trim(p_motivo),public.meu_email())
    on conflict (empresa_id,canal,destino) do nothing; end $$;
-- Voltar a enviar é decisão da gestão. A auditoria guarda quem desfez e o pedido original.
create function public.desfazer_descadastro(p_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare e text; begin
  select empresa_id into e from public.descadastros where id=p_id;
  if e is null or public.pode(e,'admin','gestor_comercial') is not true then raise exception 'Sem permissão'; end if;
  delete from public.descadastros where id=p_id; end $$;

-- A pessoa responde só "SAIR" ou parecido. Frase inteira não conta. Uma falha aqui nunca perde a mensagem recebida.
create function public.tg_pediu_para_sair() returns trigger language plpgsql security definer set search_path='' as $$ begin
  begin
    insert into public.descadastros(empresa_id,canal,destino,contato_id,motivo)
      select v.empresa_id,'whatsapp',public.destino_do(c,'whatsapp'),c.id,'Pediu pela conversa: '||left(trim(new.texto),60)
      from public.conversas v join public.canais k on k.id=v.canal_id and k.tipo in ('whatsapp_qr','whatsapp_oficial') join public.contatos c on c.id=v.contato_id
      where v.id=new.conversa_id and public.destino_do(c,'whatsapp') is not null on conflict (empresa_id,canal,destino) do nothing;
  exception when others then raise warning 'descadastro da mensagem %: %', new.id, sqlerrm; end;
  return null; end $$;
create trigger pediu_para_sair after insert on public.mensagens for each row
  when (new.direcao='entrada' and new.texto ~* '^\s*(sair|parar|pare|stop|descadastrar|n[aã]o quero (mais )?receber( mais)?( mensagens)?)[\s.!]*$') execute function public.tg_pediu_para_sair();

-- Vale para toda mensagem automática que passe pelo histórico do 48. A mensagem escrita por uma pessoa continua saindo.
create function public.tg_respeita_descadastro() returns trigger language plpgsql security definer set search_path='' as $$ declare v uuid; begin
  if not public.descadastrado(new.contato_id,'whatsapp') then return new; end if;
  delete from public.mensagens where id=new.mensagem_id returning conversa_id into v;
  -- A conversa aberta agora mesmo, só para esta mensagem, sai junto.
  delete from public.conversas c where c.id=v and c.criado_em=now() and not exists(select 1 from public.mensagens m where m.conversa_id=c.id);
  new.mensagem_id := null; new.motivo := 'O contato pediu para não receber mensagens'; return new; end $$;
create trigger respeita_descadastro before insert on public.automacao_execucoes for each row when (new.mensagem_id is not null) execute function public.tg_respeita_descadastro();

-- 4. Quem lê e quem chama.
do $$ declare t text; f text; begin
  foreach t in array array['cotas','consumos','descadastros'] loop execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public, anon, authenticated',t); end loop;
  revoke all on public.negocio_origens from public, anon, authenticated; grant select on public.negocio_origens, public.descadastros to authenticated;
  foreach f in array array['salvar_cota(text,text,bigint)','cotas_da(text)','consumir_cota(text,text,bigint)','destino_do(public.contatos,text)','descadastrado(uuid,text)','descadastrar(uuid,text,text)','desfazer_descadastro(uuid)','tg_pediu_para_sair()','tg_respeita_descadastro()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  grant execute on function public.salvar_cota(text,text,bigint), public.cotas_da(text), public.descadastrar(uuid,text,text), public.desfazer_descadastro(uuid) to authenticated;
  if exists(select 1 from pg_roles where rolname='service_role') then
    grant all on public.cotas, public.consumos, public.descadastros to service_role; grant select on public.negocio_origens to service_role;
    grant execute on function public.consumir_cota(text,text,bigint), public.descadastrado(uuid,text) to service_role; end if; end $$;
-- Quem enxerga o contato enxerga o pedido dele. O de contato já apagado, só a gestão.
create policy ve on public.descadastros for select to authenticated using (case when contato_id is null then public.pode(empresa_id,'admin','gestor_comercial') else exists(select 1 from public.contatos c where c.id=contato_id) end);
