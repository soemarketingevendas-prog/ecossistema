-- O Implantador e quem a direção escolher também liberam acesso nas empresas do grupo. Rode depois do 23.
-- O poder é da pessoa, empresa por empresa: a chave "acessos" em acessos.departamentos. Cargo criado não o carrega.
create or replace function public.departamentos_validos(p jsonb) returns boolean language sql immutable set search_path='' as $$
  select coalesce(jsonb_typeof(p)='object',false) and not exists(select 1 from jsonb_each(case when jsonb_typeof(p)='object' then p else '{}' end) d
    where d.key not in ('comercial','marketing','sucesso','treinamento','financeiro','operacao','atendimento','tecnologia','acessos') or d.value not in ('"ver"','"mexer"') or (d.key='acessos' and d.value<>'"mexer"')) $$;
alter table public.cargos add constraint cargo_nao_libera check (not departamentos ? 'acessos');

create function public.libera_na(p_empresa text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa and e.tipo='propria' where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and (a.perfil='gestor_crm' or (a.empresa_id=p_empresa and a.departamentos->>'acessos'='mexer'))) $$;
-- Financeiro, direção e o próprio poder de liberar continuam só com a direção. Vale para a linha de antes e para a de depois.
create function public.delega_acesso(p_empresa text, p_perfil public.perfil, p_email text, p_departamentos jsonb, p_cargo uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.libera_na(p_empresa) and p_email<>public.meu_email() and p_perfil not in ('super','gestor_crm','admin','socio','financeiro')
    and not p_departamentos ?| array['financeiro','acessos'] and not exists(select 1 from public.cargos c where c.id=p_cargo and c.departamentos ? 'financeiro') $$;

create policy delegado_ve on public.acessos for select to authenticated using (public.libera_na(empresa_id));
create policy delegado_inclui on public.acessos for insert to authenticated with check (public.delega_acesso(empresa_id,perfil,email,departamentos,cargo_id));
create policy delegado_muda on public.acessos for update to authenticated using (public.delega_acesso(empresa_id,perfil,email,departamentos,cargo_id)) with check (public.delega_acesso(empresa_id,perfil,email,departamentos,cargo_id));
alter policy ve on public.cargos using (public.sou_gestor() or exists(select 1 from public.empresas e where e.tipo='propria' and (public.dirige(e.id) or public.libera_na(e.id))));

do $$ declare f text; begin
  foreach f in array array['libera_na(text)','delega_acesso(text,public.perfil,text,jsonb,uuid)'] loop
    execute format('revoke all on function public.%s from public, anon',f); execute format('grant execute on function public.%s to authenticated',f); end loop; end $$;
