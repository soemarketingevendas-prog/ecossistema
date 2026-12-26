-- Cargos criados pelo Diretor do grupo e departamentos liberados por pessoa. Rode depois do 16.
create function public.departamentos_validos(p jsonb) returns boolean language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(p)='object',false) and not exists(select 1 from jsonb_each(case when jsonb_typeof(p)='object' then p else '{}' end) d
    where d.key not in ('comercial','marketing','sucesso','treinamento','financeiro','operacao','atendimento','tecnologia') or d.value not in ('"ver"','"mexer"')) $$;
create table public.cargos (id uuid primary key default gen_random_uuid(), nome text not null check (nome=trim(nome) and length(nome) between 2 and 60),
  nivel text not null check (nivel in ('gestor','equipe')), area text not null, departamentos jsonb not null check (public.departamentos_validos(departamentos)),
  ativo boolean not null default true, criado_em timestamptz not null default now(), constraint area_liberada check (departamentos ? area));
create unique index cargos_nome on public.cargos(lower(nome));

alter table public.acessos drop constraint setores_do_cargo;
alter table public.acessos add constraint setores_do_cargo check (array_position(setores,null) is null and case perfil
    when 'supervisor' then cardinality(setores)>0 and setores <@ array['atendimento','operacao','sucesso','marketing','treinamento','tecnologia']
    when 'consultor' then setores <@ array['comercial','marketing']
    else setores='{}' end),
  add column cargo_id uuid references public.cargos, add constraint cargo_do_perfil check ((perfil='personalizado')=(cargo_id is not null)),
  add column departamentos jsonb not null default '{}',
  -- A direção já vê tudo; instrutor, aluno e consultor são de fora.
  add constraint departamentos_do_acesso check (public.departamentos_validos(departamentos) and (departamentos='{}' or perfil not in ('super','gestor_crm','admin','socio','instrutor','aluno','consultor')));

-- O que cada departamento abre, nos cargos que as regras já conhecem.
create or replace function public.cargos_dos(p_setores text[]) returns public.perfil[] language sql stable set search_path='' as $$
  select coalesce(array_agg(v.c::public.perfil),'{}') from (values ('atendimento','suporte'),('operacao','suporte'),('sucesso','cs'),('marketing','trafego'),('marketing','social_media'),('treinamento','treinador'),
    ('comercial','gestor_comercial'),('comercial','comercial'),('financeiro','financeiro'),('tecnologia','gestor_crm')) v(s,c) where v.s=any(p_setores) $$;
-- Na própria área, quem é da equipe vende só a carteira dele. Fora dela, o departamento liberado abre inteiro.
create function public.perfis_liberados(p_cargo uuid, p_departamentos jsonb, p_ver boolean) returns public.perfil[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(distinct x),'{}') from (
      select d.key, d.value, false so_meu from jsonb_each_text(p_departamentos) d
      union all select d.key, d.value, c.nivel='equipe' and d.key=c.area from public.cargos c cross join lateral jsonb_each_text(c.departamentos) d where c.id=p_cargo) v
    cross join lateral unnest(case when v.so_meu and v.key='comercial' then array['comercial'::public.perfil] else public.cargos_dos(array[v.key]) end) x
  where v.value='mexer' or p_ver $$;

-- "Só ver" vale apenas em transação de leitura: é assim que o PostgREST abre consulta e função stable, e nela o Postgres recusa gravar.
create or replace function public.pode(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.perfil in ('super','gestor_crm') and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil=any(p_perfis) or (a.perfil='gestor_comercial' and 'comercial'=any(p_perfis))
      or (e.tipo='propria' and a.perfil='socio' and 'admin'=any(p_perfis))
      or (e.tipo='propria' and a.perfil='supervisor' and public.cargos_dos(a.setores) && p_perfis)
      or (e.tipo='propria' and (a.cargo_id is not null or a.departamentos<>'{}') and public.perfis_liberados(a.cargo_id,a.departamentos,current_setting('transaction_read_only')='on') && p_perfis))))) $$;
-- Dirigir é mais do que mexer em tudo: o Implantador mexe, mas não libera acesso.
create function public.dirige(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo
    and ((a.perfil='super' and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil='admin' or (a.perfil='socio' and e.tipo='propria'))))) $$;
create or replace function public.configura(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.sou_gestor() or (p_empresa is not null and public.pode(p_empresa,'admin','gestor_crm')) $$;
create or replace function public.sou_equipe(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.pode(p_empresa,'admin','comercial','suporte','financeiro','gestor_crm') $$;
create or replace function public.equipe_ativa(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where empresa_id=p_empresa and email=lower(p_email) and ativo and (perfil in ('admin','socio','gestor_comercial','comercial','suporte','financeiro')
    or (perfil='supervisor' and setores && array['atendimento','operacao']) or public.perfis_liberados(cargo_id,departamentos,false) && array['comercial','suporte','financeiro']::public.perfil[])) $$;
drop policy ve on public.regras_aula;
create policy ve on public.regras_aula for select to authenticated using (public.sou_super() or public.sou_da_empresa(empresa_id) or public.pode(empresa_id,'admin'));

-- Quem libera quem
create or replace function public.tg_acesso() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.instrutor_id is not null and (select empresa_id from public.instrutores where id=new.instrutor_id) is distinct from new.empresa_id
    or new.contato_id is not null and (select empresa_id from public.contatos where id=new.contato_id) is distinct from new.empresa_id then raise exception 'Cadastro de outra empresa'; end if;
  if (new.perfil in ('socio','supervisor','cs','social_media','treinador','personalizado') or new.departamentos<>'{}') and not exists(select 1 from public.empresas where id=new.empresa_id and tipo='propria') then raise exception 'Este cargo é só das empresas do grupo'; end if;
  if new.cargo_id is not null and (tg_op='INSERT' or new.cargo_id is distinct from old.cargo_id) and not exists(select 1 from public.cargos where id=new.cargo_id and ativo) then raise exception 'Este cargo está desativado'; end if;
  return new; end $$;
create or replace function public.libera_acesso(p_empresa text, p_perfil public.perfil, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select public.dirige(p_empresa) and p_email<>public.meu_email() and p_perfil not in ('super','gestor_crm','admin','socio') $$;
create or replace function public.liberar_suporte(p_pedido uuid, p_horas int default 24) returns timestamptz language plpgsql security definer set search_path='' as $$ declare s public.acessos_suporte; begin
  select * into s from public.acessos_suporte where id=p_pedido for update;
  if s.id is null or not exists(select 1 from public.acessos where email=public.meu_email() and ativo and (perfil='admin' or (perfil='socio' and exists(select 1 from public.empresas where id=s.empresa_id and tipo='propria'))) and empresa_id=s.empresa_id) or s.pedido_por=public.meu_email() then raise exception 'Só o administrador da empresa libera'; end if;
  if s.liberado_em is not null then raise exception 'Este pedido já foi liberado'; end if;
  if p_horas is null or p_horas not between 1 and 72 then raise exception 'Escolha de 1 a 72 horas'; end if;
  update public.acessos_suporte set liberado_por=public.meu_email(), liberado_em=now(), vale_ate=now()+make_interval(hours=>p_horas) where id=s.id returning vale_ate into s.vale_ate; return s.vale_ate; end $$;
create or replace function public.encerrar_suporte(p_pedido uuid) returns void language plpgsql security definer set search_path='' as $$ begin
  update public.acessos_suporte s set vale_ate=now() where id=p_pedido and vale_ate>now() and (s.pedido_por=public.meu_email() or exists(select 1 from public.acessos where email=public.meu_email() and ativo and (perfil='admin' or (perfil='socio' and exists(select 1 from public.empresas where id=s.empresa_id and tipo='propria'))) and empresa_id=s.empresa_id));
  if not found then raise exception 'Nenhum acesso aberto para encerrar'; end if; end $$;

alter table public.cargos enable row level security;
revoke all on public.cargos from anon, authenticated;
grant select, insert, update on public.cargos to authenticated;
create policy ve on public.cargos for select to authenticated using (public.sou_gestor() or exists(select 1 from public.empresas e where e.tipo='propria' and public.dirige(e.id)));
create policy inclui on public.cargos for insert to authenticated with check (public.sou_super());
create policy muda on public.cargos for update to authenticated using (public.sou_super()) with check (public.sou_super());
create trigger auditar after insert or update or delete on public.cargos for each row execute function public.tg_auditoria();

-- De que área é cada acesso, e quem coordena quem. null: ninguém coordena (direção e quem é de fora).
create function public.area_do(p_perfil public.perfil, p_setores text[], p_cargo uuid) returns text[] language sql stable security definer set search_path='' as $$
  select case when p_perfil='supervisor' then p_setores when p_perfil='personalizado' then array[(select c.area from public.cargos c where c.id=p_cargo)]
    when p_perfil='suporte' then array['atendimento','operacao'] when p_perfil='cs' then array['sucesso'] when p_perfil in ('trafego','social_media') then array['marketing']
    when p_perfil='treinador' then array['treinamento'] when p_perfil in ('comercial','gestor_comercial') then array['comercial'] when p_perfil='financeiro' then array['financeiro'] end $$;
create function public.coordena(p_empresa text) returns text[] language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(distinct x),'{}') from public.acessos s join public.empresas e on e.id=s.empresa_id and e.ativa and e.tipo='propria' left join public.cargos c on c.id=s.cargo_id cross join lateral unnest(public.area_do(s.perfil,s.setores,s.cargo_id)) x
  where s.email=public.meu_email() and s.ativo and s.empresa_id=p_empresa
    and (s.perfil='supervisor' or (c.nivel='gestor' and (c.departamentos->>c.area='mexer' or current_setting('transaction_read_only')='on'))) $$;
create or replace function public.supervisiona(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.acessos a where a.email=lower(p_email) and a.ativo and a.empresa_id=p_empresa)
    and not exists(select 1 from public.acessos a cross join lateral public.area_do(a.perfil,a.setores,a.cargo_id) area where a.email=lower(p_email) and a.ativo and (a.empresa_id is null or a.empresa_id=p_empresa)
      and (case when a.perfil='supervisor' then area <@ m.areas else area && m.areas end) is not true)
  from (select public.coordena(p_empresa) areas) m $$;
create or replace function public.cuida_do_setor(p_empresa text, p_responsavel text, p_contato uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and ((p_responsavel=public.meu_email() and public.pode(p_empresa,'cs','social_media','trafego','treinador','gestor_crm')) or public.supervisiona(p_empresa,p_responsavel))
    and (p_contato is null or public.pode(p_empresa,'suporte') or (public.pode(p_empresa,'cs') and public.e_cliente(p_empresa,p_contato))) $$;
create or replace function public.equipe_do_setor(p_empresa text) returns table(email text, setor text) language sql stable security definer set search_path='' as $$
  with eu as (select public.pode(p_empresa,'admin') direcao, public.coordena(p_empresa) meus)
  select distinct a.email, x.setor from public.acessos a cross join eu cross join lateral unnest(case when a.perfil='estrategista' then array['comercial','marketing'] else public.area_do(a.perfil,a.setores,a.cargo_id) end) x(setor)
  where a.empresa_id=p_empresa and a.ativo and (eu.direcao or (x.setor=any(eu.meus) and (a.email=public.meu_email() or public.supervisiona(p_empresa,a.email)))) order by 1,2 $$;

-- A tela recebe os departamentos já somados: os do cargo criado e os liberados para a pessoa.
drop function public.minhas_empresas();
create function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[], setores text[], cargo text, nivel text, area text, departamentos jsonb) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',m.logo_url,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem), a.setores, c.nome, c.nivel, c.area,
    coalesce((select jsonb_object_agg(d.key,d.v) from (select key, min(value) v from (select * from jsonb_each_text(a.departamentos) union all select * from jsonb_each_text(coalesce(c.departamentos,'{}'))) t group by key) d),'{}')
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa join public.marcas m on m.id=e.marca_id left join public.cargos c on c.id=a.cargo_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;

do $$ declare f text; begin foreach f in array array['departamentos_validos(jsonb)','minhas_empresas()','dirige(text)','coordena(text)','area_do(public.perfil,text[],uuid)','perfis_liberados(uuid,jsonb,boolean)'] loop
  execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  foreach f in array array['departamentos_validos(jsonb)','minhas_empresas()','dirige(text)'] loop execute format('grant execute on function public.%s to authenticated',f); end loop;
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.cargos to service_role'; execute 'grant execute on function public.minhas_empresas(), public.departamentos_validos(jsonb) to service_role'; end if; end $$;
