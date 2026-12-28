-- Atender mais rápido: respostas rápidas por empresa, a lista de quem pode receber uma conversa e a nota da transferência. Precisa do 17.
-- Vale para teste e produção.
create table public.respostas_rapidas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  titulo text not null check (titulo=trim(titulo) and length(titulo) between 2 and 40), texto text not null check (length(trim(texto)) between 1 and 4000),
  criado_em timestamptz not null default now(), unique (empresa_id, titulo));
alter table public.respostas_rapidas enable row level security;
revoke all on public.respostas_rapidas from public, anon, authenticated;
grant select, insert, update, delete on public.respostas_rapidas to authenticated;
-- Lê quem atende conversas; cria, muda e tira a direção e o gestor comercial.
create policy ve on public.respostas_rapidas for select to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial','comercial','suporte','financeiro'));
create policy cria on public.respostas_rapidas for insert to authenticated with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy muda on public.respostas_rapidas for update to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial')) with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy tira on public.respostas_rapidas for delete to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.respostas_rapidas to service_role'; end if; end $$;

-- Para o botão Transferir: quem pode receber uma conversa nesta empresa. Só o e-mail, e só para quem atende.
create function public.atendentes_da(p_empresa text) returns setof text language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode_mod(p_empresa,'conversas','admin','gestor_comercial','comercial','suporte','financeiro') is not true then raise exception 'Sem permissão'; end if;
  return query select distinct a.email from public.acessos a where a.empresa_id=p_empresa and a.ativo and public.equipe_ativa(p_empresa,a.email) order by 1; end $$;
revoke all on function public.atendentes_da(text) from public, anon, authenticated;
grant execute on function public.atendentes_da(text) to authenticated;

-- O motivo da transferência fica na conversa como nota interna, gravada junto com a transferência. Nota interna não vai para o cliente.
create function public.tg_nota_da_transferencia() returns trigger language plpgsql security definer set search_path='' as $$ begin
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao,autor) values (new.conversa_id,'interna','texto',
    'Transferida para '||coalesce(new.para_atendente,'o setor '||(select s.nome from public.setores s where s.id=new.para_setor),'outro setor')||'. Motivo: '||new.motivo,'interna',new.autor);
  return null; end $$;
create trigger nota_da_transferencia after insert on public.conversa_transferencias for each row execute function public.tg_nota_da_transferencia();
revoke all on function public.tg_nota_da_transferencia() from public, anon, authenticated;
