-- O que cada cargo novo pode. Rode depois do 07.
-- Tráfego, estrategista e consultor só enxergam a empresa: cada entrega abre o que é deles.
alter table public.acessos add column vale_ate timestamptz, add constraint consultor_tem_prazo check ((perfil='consultor') = (vale_ate is not null));

-- O gestor comercial pode tudo o que o vendedor pode; o que vai além está nas regras abaixo.
create or replace function public.pode(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.perfil='super' and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil=any(p_perfis) or (a.perfil='gestor_comercial' and 'comercial'=any(p_perfis)))))) $$;
create or replace function public.sou_da_empresa(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=a.empresa_id and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) and a.empresa_id=p_empresa) $$;
create or replace function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[]) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',m.logo_url,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem)
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa join public.marcas m on m.id=e.marca_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;
create or replace function public.equipe_ativa(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where empresa_id=p_empresa and email=lower(p_email) and ativo and perfil in ('admin','gestor_comercial','comercial','suporte','financeiro')) $$;

-- Carteira, tarefas e vendas de todos os vendedores
create or replace function public.ve_contato(p_empresa text, p_responsavel text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and (public.pode(p_empresa,'admin','gestor_comercial','suporte','financeiro') or public.em_suporte(p_empresa) or (public.pode(p_empresa,'comercial') and (p_responsavel is null or p_responsavel=public.meu_email()))) $$;
create or replace function public.muda_contato(p_empresa text, p_responsavel text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and (public.pode(p_empresa,'admin','gestor_comercial','suporte') or (public.pode(p_empresa,'comercial') and p_responsavel=public.meu_email())) $$;
create policy gestor_comercial_cuida on public.tarefas for all to authenticated using (public.pode_mod(empresa_id,'crm','gestor_comercial')) with check (public.pode_mod(empresa_id,'crm','gestor_comercial'));
create policy gestor_comercial_ve on public.pacotes for select to authenticated using (public.pode_aulas(empresa_id,'gestor_comercial'));
create policy gestor_comercial_ve on public.aulas for select to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'gestor_comercial'));
-- Para escolher o responsável, ele precisa ver quem vende. Só isso: não libera nem muda acesso.
create policy gestor_comercial_ve on public.acessos for select to authenticated using (perfil in ('comercial','gestor_comercial') and public.pode(empresa_id,'gestor_comercial'));
create policy gestor_comercial_cuida on public.reunioes for all to authenticated using (public.pode_mod(empresa_id,'crm','gestor_comercial')) with check (public.pode_mod(empresa_id,'crm','gestor_comercial'));
