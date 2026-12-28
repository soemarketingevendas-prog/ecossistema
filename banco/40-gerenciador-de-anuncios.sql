-- Endereço do gerenciador de anúncios (BM) de cada cliente, para o botão da tela Clientes. Precisa do 28.
-- Vale para teste e produção. Só o endereço é guardado: o login na plataforma é o da própria pessoa.
create table public.cliente_gerenciadores (contato_id uuid primary key, empresa_id text not null, endereco text check (length(endereco)<=500 and endereco ~ '^https://[^\s"<>]+$'),
  alterado_por text, alterado_em timestamptz not null default now(), foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade);
alter table public.cliente_gerenciadores enable row level security;
revoke all on public.cliente_gerenciadores from public, anon, authenticated;

-- Só de quem a pessoa já enxerga na tela Clientes: a regra é a de clientes_da_empresa().
create function public.gerenciadores_da(p_empresa text) returns table(contato_id uuid, endereco text) language sql stable security definer set search_path='' as $$
  select g.contato_id, g.endereco from public.clientes_da_empresa(p_empresa) c join public.cliente_gerenciadores g on g.contato_id=c.id where g.endereco is not null $$;

-- Só a direção guarda. Vazio tira o endereço.
create function public.salvar_gerenciador(p_contato uuid, p_endereco text) returns void language plpgsql security definer set search_path='' as $$
declare o public.contatos; e text := nullif(trim(coalesce(p_endereco,'')),''); begin
  select * into o from public.contatos where id=p_contato;
  if o.id is null or public.pode_mod(o.empresa_id,'crm','admin') is not true then raise exception 'Sem permissão'; end if;
  if not exists(select 1 from public.compras_da(o.empresa_id) k where k.contato_id=o.id) then raise exception 'Só cliente tem gerenciador de anúncios'; end if;
  if e is not null and (length(e)>500 or e !~ '^https://[^\s"<>]+$') then raise exception 'O endereço precisa começar com https://'; end if;
  insert into public.cliente_gerenciadores(contato_id,empresa_id,endereco,alterado_por) values (o.id,o.empresa_id,e,public.meu_email())
    on conflict (contato_id) do update set endereco=excluded.endereco, alterado_por=excluded.alterado_por, alterado_em=now(); end $$;

revoke all on function public.gerenciadores_da(text), public.salvar_gerenciador(uuid,text) from public, anon, authenticated;
grant execute on function public.gerenciadores_da(text), public.salvar_gerenciador(uuid,text) to authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.cliente_gerenciadores to service_role'; end if; end $$;
