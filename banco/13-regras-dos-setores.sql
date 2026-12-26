-- O que cada cargo do 12 pode. Rode depois do 12.
-- setores só vale para supervisor (o que ele cuida) e consultor (o que ele vê, só em totais).
alter table public.acessos add column setores text[] not null default '{}',
  add constraint setores_do_cargo check (array_position(setores,null) is null and case perfil
    when 'supervisor' then cardinality(setores)>0 and setores <@ array['atendimento','sucesso','marketing','treinamento']
    when 'consultor' then setores <@ array['comercial','marketing']
    else setores='{}' end);

-- Os cargos que cada setor supervisiona. Estrategista fica fora: ele vê totais de vendas.
create function public.cargos_dos(p_setores text[]) returns public.perfil[] language sql stable set search_path='' as $$
  select coalesce(array_agg(v.c::public.perfil),'{}') from (values ('atendimento','suporte'),('sucesso','cs'),('marketing','trafego'),('marketing','social_media'),('treinamento','treinador')) v(s,c) where v.s=any(p_setores) $$;

-- Sócio e financeiro agem como diretor, só em empresa do grupo. Supervisor age como os cargos dos setores dele.
create or replace function public.pode(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.perfil='super' and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil=any(p_perfis) or (a.perfil='gestor_comercial' and 'comercial'=any(p_perfis))
      or (e.tipo='propria' and a.perfil in ('socio','financeiro') and 'admin'=any(p_perfis))
      or (e.tipo='propria' and a.perfil='supervisor' and public.cargos_dos(a.setores) && p_perfis))))) $$;
create or replace function public.equipe_ativa(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where empresa_id=p_empresa and email=lower(p_email) and ativo and (perfil in ('admin','socio','gestor_comercial','comercial','suporte','financeiro') or (perfil='supervisor' and 'atendimento'=any(setores)))) $$;
drop function public.minhas_empresas();
create function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[], setores text[]) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',m.logo_url,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem), a.setores
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa join public.marcas m on m.id=e.marca_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;

-- Quem libera quem. Vale para a linha antiga e para a nova: ninguém troca um acesso para o próprio e-mail.
create or replace function public.tg_acesso() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.instrutor_id is not null and (select empresa_id from public.instrutores where id=new.instrutor_id) is distinct from new.empresa_id
    or new.contato_id is not null and (select empresa_id from public.contatos where id=new.contato_id) is distinct from new.empresa_id then raise exception 'Cadastro de outra empresa'; end if;
  if new.perfil in ('socio','supervisor','cs','social_media','treinador') and not exists(select 1 from public.empresas where id=new.empresa_id and tipo='propria') then raise exception 'Este cargo é só das empresas do grupo'; end if;
  return new; end $$;
create function public.libera_acesso(p_empresa text, p_perfil public.perfil, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select public.pode(p_empresa,'admin') and p_email<>public.meu_email() and p_perfil not in ('super','gestor_crm','admin','socio')
    and (p_perfil<>'financeiro' or exists(select 1 from public.empresas where id=p_empresa and tipo='cliente')) $$;
drop policy admin_inclui on public.acessos;
drop policy admin_muda on public.acessos;
create policy admin_inclui on public.acessos for insert to authenticated with check (public.libera_acesso(empresa_id,perfil,email));
create policy admin_muda on public.acessos for update to authenticated using (public.libera_acesso(empresa_id,perfil,email)) with check (public.libera_acesso(empresa_id,perfil,email));

-- Sócio e financeiro do grupo liberam e encerram o suporte como o diretor. Não usa pode(): o super não libera o próprio alcance.
create or replace function public.liberar_suporte(p_pedido uuid, p_horas int default 24) returns timestamptz language plpgsql security definer set search_path='' as $$ declare s public.acessos_suporte; begin
  select * into s from public.acessos_suporte where id=p_pedido for update;
  if s.id is null or not exists(select 1 from public.acessos where email=public.meu_email() and ativo and (perfil='admin' or (perfil in ('socio','financeiro') and exists(select 1 from public.empresas where id=s.empresa_id and tipo='propria'))) and empresa_id=s.empresa_id) or s.pedido_por=public.meu_email() then raise exception 'Só o administrador da empresa libera'; end if;
  if s.liberado_em is not null then raise exception 'Este pedido já foi liberado'; end if;
  if p_horas is null or p_horas not between 1 and 72 then raise exception 'Escolha de 1 a 72 horas'; end if;
  update public.acessos_suporte set liberado_por=public.meu_email(), liberado_em=now(), vale_ate=now()+make_interval(hours=>p_horas) where id=s.id returning vale_ate into s.vale_ate; return s.vale_ate; end $$;
create or replace function public.encerrar_suporte(p_pedido uuid) returns void language plpgsql security definer set search_path='' as $$ begin
  update public.acessos_suporte s set vale_ate=now() where id=p_pedido and vale_ate>now() and (s.pedido_por=public.meu_email() or exists(select 1 from public.acessos where email=public.meu_email() and ativo and (perfil='admin' or (perfil in ('socio','financeiro') and exists(select 1 from public.empresas where id=s.empresa_id and tipo='propria'))) and empresa_id=s.empresa_id));
  if not found then raise exception 'Nenhum acesso aberto para encerrar'; end if; end $$;

-- Só cuido de quem está inteiro nos meus setores: ninguém da direção nem quem também tem cargo em outra área.
create function public.supervisiona(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.acessos s join public.empresas e on e.id=s.empresa_id and e.ativa and e.tipo='propria'
    where s.email=public.meu_email() and s.ativo and s.perfil='supervisor' and s.empresa_id=p_empresa
      and exists(select 1 from public.acessos a where a.email=lower(p_email) and a.ativo and a.empresa_id=p_empresa)
      and not exists(select 1 from public.acessos a where a.email=lower(p_email) and a.ativo and (a.empresa_id is null or a.empresa_id=p_empresa)
        and not (a.perfil=any(public.cargos_dos(s.setores)) or (a.perfil='supervisor' and a.setores <@ s.setores)))) $$;
-- Cliente é quem já comprou: pacote pago onde há aulas, negócio ganho nas outras. Prospecção não é venda.
create function public.compras_da(p_empresa text) returns table(contato_id uuid, em timestamptz) language sql stable security definer set search_path='' as $$
  select p.contato_id, p.pago_em from public.pacotes p where p.empresa_id=p_empresa and p.status='pago' and public.modulo_ligado(p_empresa,'aulas')
  union all select n.contato_id, n.fechado_em from public.negocios n join public.funis f on f.id=n.funil_id
    where n.empresa_id=p_empresa and n.situacao='ganho' and f.modelo is distinct from 'prospeccao' and not public.modulo_ligado(p_empresa,'aulas') $$;
create function public.e_cliente(p_empresa text, p_contato uuid) returns boolean language sql stable security definer set search_path='' as
$$ select public.pode(p_empresa,'cs','admin') and exists(select 1 from public.compras_da(p_empresa) c where c.contato_id=p_contato) $$;
create function public.cuida_do_setor(p_empresa text, p_responsavel text, p_contato uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and ((p_responsavel=public.meu_email() and public.pode(p_empresa,'cs','social_media','trafego','treinador')) or public.supervisiona(p_empresa,p_responsavel))
    and (p_contato is null or public.pode(p_empresa,'suporte') or (public.pode(p_empresa,'cs') and public.e_cliente(p_empresa,p_contato))) $$;
create policy setor_cuida on public.tarefas for all to authenticated using (public.cuida_do_setor(empresa_id,responsavel,contato_id) and (negocio_id is null or public.pode(empresa_id,'suporte')))
  with check (public.cuida_do_setor(empresa_id,responsavel,contato_id) and (negocio_id is null or public.pode(empresa_id,'suporte')));
create policy setor_cuida on public.reunioes for all to authenticated using (public.cuida_do_setor(empresa_id,responsavel,contato_id)) with check (public.cuida_do_setor(empresa_id,responsavel,contato_id));

-- Quem é de cada setor. A direção vê todos; o supervisor, ele mesmo e quem ele cuida.
create function public.equipe_do_setor(p_empresa text) returns table(email text, setor text) language sql stable security definer set search_path='' as $$
  with eu as (select public.pode(p_empresa,'admin') direcao, coalesce((select s.setores from public.acessos s where s.email=public.meu_email() and s.ativo and s.perfil='supervisor' and s.empresa_id=p_empresa),'{}') meus)
  select distinct a.email, x.setor from public.acessos a cross join eu cross join lateral (
    select v.s setor from (values ('comercial','gestor_comercial'),('comercial','comercial'),('comercial','estrategista'),('marketing','estrategista'),('marketing','trafego'),('marketing','social_media'),
      ('sucesso','cs'),('treinamento','treinador'),('atendimento','suporte')) v(s,c) where v.c=a.perfil::text
    union select unnest(a.setores) where a.perfil='supervisor') x
  where a.empresa_id=p_empresa and a.ativo and (eu.direcao or (x.setor=any(eu.meus) and (a.email=public.meu_email() or public.supervisiona(p_empresa,a.email)))) order by 1,2 $$;
-- A lista do CS: contato e datas, sem valor, observação nem responsável. Sem registro nenhum, conta a primeira compra.
create function public.clientes_da_empresa(p_empresa text) returns table(id uuid, nome text, telefone text, email text, cidade text, primeira_compra timestamptz, ultimo_contato timestamptz) language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode_mod(p_empresa,'crm','cs','admin') is not true then raise exception 'Sem permissão'; end if;
  return query with c as (select k.contato_id, min(k.em) em from public.compras_da(p_empresa) k group by k.contato_id)
    select o.id,o.nome,o.telefone,o.email,o.cidade,c.em, greatest(c.em,
      (select max(h.criado_em) from public.negocio_historico h join public.negocios n on n.id=h.negocio_id where n.contato_id=o.id and h.tipo='nota'),
      (select max(t.feita_em) from public.tarefas t where t.contato_id=o.id),
      (select max(r.realizada_em) from public.reunioes r where r.contato_id=o.id))
    from c join public.contatos o on o.id=c.contato_id order by o.nome,o.id; end $$;

-- Os totais do 10, agora também para social media e consultor. Para o consultor, origem com menos de cinco contatos vira 'Outras'.
create or replace function public.totais_da_empresa(p_empresa text, p_de timestamptz, p_ate timestamptz)
returns table(grupo text, nome text, total bigint, valor numeric) language plpgsql stable security definer set search_path='' as $$
declare tudo boolean := public.pode_mod(p_empresa,'crm','estrategista'); marketing boolean := public.pode_mod(p_empresa,'crm','trafego','social_media'); de_fora text[]; minimo int; begin
  -- O consultor vê só o que foi escolhido para ele, sem valores.
  select coalesce(a.setores,'{}') into de_fora from public.acessos a where public.pode_mod(p_empresa,'crm','consultor') and a.email=public.meu_email() and a.perfil='consultor' and a.empresa_id=p_empresa and a.ativo and a.vale_ate>now();
  de_fora := coalesce(de_fora,'{}'); minimo := case when tudo or marketing then 2 else 5 end;
  if (tudo or marketing or cardinality(de_fora)>0) is not true then raise exception 'Sem permissão'; end if;
  if p_de is null or p_ate is null or p_ate<=p_de then raise exception 'Informe o período'; end if;
  -- Janela curta ou hora quebrada isolaria uma pessoa. Origem é texto livre: a que só um contato tem vira 'Outras'.
  if p_ate-p_de<interval '7 days' or p_de<>date_trunc('day',p_de,'America/Sao_Paulo') or p_ate<>date_trunc('day',p_ate,'America/Sao_Paulo') then raise exception 'Use dias inteiros, no mínimo 7'; end if;
  -- Prospecção fica fora: lá "Qualificado" fecha como ganho, mas não é venda.
  return query with n as (
    select g.* from public.negocios g join public.funis f on f.id=g.funil_id where g.empresa_id=p_empresa and f.modelo is distinct from 'prospeccao'
  ), l as (
    select n.id, n.situacao, n.criado_em, n.proximo_contato, case when coalesce(trim(c.origem),'')='' then 'Sem origem' when (select count(*) from public.contatos o where o.empresa_id=p_empresa and trim(o.origem)=trim(c.origem))>=minimo then trim(c.origem) else 'Outras' end origem, e.nome etapa, e.ordem,
      greatest(n.criado_em, n.etapa_desde, (select max(h.criado_em) from public.negocio_historico h where h.negocio_id=n.id)) ultimo
    from n join public.contatos c on c.id=n.contato_id join public.funil_etapas e on e.id=n.etapa_id
  ), v as (
    select p.negocio_id, p.preco_total preco, p.pago_em em from public.pacotes p where p.empresa_id=p_empresa and p.status='pago' and public.modulo_ligado(p_empresa,'aulas')
    union all select n.id, n.valor, n.fechado_em from n where n.situacao='ganho' and not public.modulo_ligado(p_empresa,'aulas')
  ), novos as (select * from l where l.criado_em>=p_de and l.criado_em<p_ate), r as (
    select 'leads' g, '' n, count(*) t, null::numeric s from novos
    union all select 'origem', novos.origem, count(*), null from novos group by novos.origem
    union all select 'etapa', novos.etapa, count(*), min(novos.ordem) from novos group by novos.etapa
    union all select 'compraram', '', count(*), null from novos where exists(select 1 from v where v.negocio_id=novos.id)
    union all select 'vendas', '', count(*), coalesce(sum(v.preco),0) from v where v.em>=p_de and v.em<p_ate
    union all select 'parados', '', count(*), null from l where l.situacao='aberto' and l.ultimo<=now()-interval '5 days' and (l.proximo_contato is null or l.proximo_contato<=now())
    union all select 'reunioes', '', count(*), null from public.reunioes u where u.empresa_id=p_empresa and u.inicio>=p_de and u.inicio<least(p_ate,now())
  ) select r.g, r.n, r.t, case when r.g='vendas' and not tudo then null else r.s end from r
    where tudo or r.g='leads' or (r.g='origem' and (marketing or 'marketing'=any(de_fora))) or (r.g<>'origem' and 'comercial'=any(de_fora)); end $$;

do $$ declare f text; begin foreach f in array array['cargos_dos(text[])','minhas_empresas()','libera_acesso(text,public.perfil,text)','supervisiona(text,text)','compras_da(text)','e_cliente(text,uuid)','cuida_do_setor(text,text,uuid)','equipe_do_setor(text)','clientes_da_empresa(text)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated',f); execute format('grant execute on function public.%s to authenticated',f); end loop; end $$;
-- A função foi recriada: volta com a mesma permissão que o 01 deu.
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant execute on function public.minhas_empresas() to service_role'; end if; end $$;
-- Ajudantes de dentro: leem sem conferir quem pergunta.
revoke execute on function public.compras_da(text) from authenticated;
