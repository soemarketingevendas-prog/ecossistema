-- 71. Limite por etapa do funil: a direção escolhe, pessoa por pessoa, as etapas que ela vê numa empresa. Precisa do 70. Vale para teste e produção.
-- Só acrescenta: nenhuma regra antiga muda e, sem linha nesta tabela, tudo fica igual. O contato continua visível; o limite vale para a oportunidade.

-- A linha existir é o limite. Os códigos ficam em lista, sem ligação: apagar uma etapa do funil não pode soltar o limite de ninguém.
create table public.acesso_etapas (id uuid primary key references public.acessos on delete cascade, empresa_id text not null references public.empresas on delete cascade,
  etapas uuid[] not null check (cardinality(etapas) between 1 and 200 and array_position(etapas,null) is null));
alter table public.acesso_etapas enable row level security;
revoke all on public.acesso_etapas from anon, authenticated;
grant select, insert, update, delete on public.acesso_etapas to authenticated;
create trigger auditar after insert or update or delete on public.acesso_etapas for each row execute function public.tg_auditoria();

create function public.etapa_liberada(p_empresa text, p_etapa uuid) returns boolean language sql stable security definer set search_path='' as $$
  select not exists(select 1 from public.acesso_etapas l join public.acessos a on a.id=l.id where l.empresa_id=p_empresa and a.email=public.meu_email() and a.ativo
    and (a.vale_ate is null or a.vale_ate>now()) and not p_etapa=any(l.etapas)) $$;
revoke all on function public.etapa_liberada(text,uuid) from public, anon;
grant execute on function public.etapa_liberada(text,uuid) to authenticated;

-- Mexe no limite quem pode mexer naquele acesso. Ninguém muda o próprio, e as etapas têm de ser da mesma empresa.
create policy cuida on public.acesso_etapas for all to authenticated
  using (exists(select 1 from public.acessos a where a.id=acesso_etapas.id and a.email<>public.meu_email()
    and (public.sou_super() or public.libera_acesso(a.empresa_id,a.perfil,a.email) or public.delega_acesso(a.empresa_id,a.perfil,a.email,a.departamentos,a.cargo_id))))
  with check (exists(select 1 from public.acessos a where a.id=acesso_etapas.id and a.empresa_id=acesso_etapas.empresa_id and a.email<>public.meu_email()
      and (public.sou_super() or public.libera_acesso(a.empresa_id,a.perfil,a.email) or public.delega_acesso(a.empresa_id,a.perfil,a.email,a.departamentos,a.cargo_id)))
    and not exists(select 1 from unnest(etapas) x where not exists(select 1 from public.funil_etapas e join public.funis f on f.id=e.funil_id where e.id=x and f.empresa_id=acesso_etapas.empresa_id)));

-- Restritivas: somam-se às regras que já existem e nunca abrem nada.
create policy etapa_ve on public.negocios as restrictive for select to authenticated using (public.etapa_liberada(empresa_id,etapa_id));
create policy etapa_inclui on public.negocios as restrictive for insert to authenticated with check (public.etapa_liberada(empresa_id,etapa_id));
create policy etapa_muda on public.negocios as restrictive for update to authenticated using (public.etapa_liberada(empresa_id,etapa_id)) with check (public.etapa_liberada(empresa_id,etapa_id));
