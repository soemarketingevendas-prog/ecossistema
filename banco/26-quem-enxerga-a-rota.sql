-- Quem enxerga a ROTA, a visão de todas as empresas. Rode depois do 24. Vale para teste e produção.
-- O Diretor do grupo e o Implantador enxergam sempre. Os outros entram direto na própria empresa e não sabem dela,
-- até um dos dois liberar. Isto não abre dado nenhum: cada empresa continua com as regras dela.
create table public.rota_pessoas (email text primary key check (email=lower(trim(email)) and email<>''), liberado_por text not null default public.meu_email(), criado_em timestamptz not null default now());
alter table public.rota_pessoas enable row level security;
revoke all on public.rota_pessoas from public, anon, authenticated;
grant select, insert, delete on public.rota_pessoas to authenticated;

-- Só quem trabalha em empresa do grupo: cliente, instrutor e aluno nunca. Cada um só pergunta de si, menos os dois.
create function public.da_equipe(p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select (public.sou_gestor() or p_email=public.meu_email()) and exists(select 1 from public.acessos a join public.empresas e on e.id=a.empresa_id and e.ativa and e.tipo='propria' where a.email=p_email and a.ativo and (a.vale_ate is null or a.vale_ate>now()) and a.perfil not in ('instrutor','aluno')) $$;
create function public.ve_rota() returns boolean language sql stable security definer set search_path='' as $$
  select public.sou_gestor() or (exists(select 1 from public.rota_pessoas r where r.email=public.meu_email()) and public.da_equipe(public.meu_email())) $$;

create policy gestor_ve on public.rota_pessoas for select to authenticated using (public.sou_gestor());
create policy gestor_libera on public.rota_pessoas for insert to authenticated with check (public.sou_gestor() and liberado_por=public.meu_email() and public.da_equipe(email));
create policy gestor_tira on public.rota_pessoas for delete to authenticated using (public.sou_gestor());

revoke all on function public.da_equipe(text), public.ve_rota() from public, anon;
grant execute on function public.da_equipe(text), public.ve_rota() to authenticated;
