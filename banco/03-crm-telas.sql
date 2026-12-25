-- O que as telas do CRM já leem e a base v3 não tem. O restante do WhatsApp vem com o banco 3.2.
alter table public.canais add column usa_mensagens boolean not null default true, add column usa_ligacoes boolean not null default false;
create table public.ligacoes (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, canal_id uuid not null, contato_id uuid not null,
  direcao text not null check (direcao in ('entrada','saida')), situacao text not null default 'chamando' check (situacao in ('chamando','tocando','em_ligacao','encerrada','perdida','recusada')),
  inicio timestamptz not null default now(), atendida_em timestamptz, fim timestamptz, autor text,
  foreign key (canal_id, empresa_id) references public.canais(id, empresa_id), foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id));
create index on public.ligacoes(empresa_id, inicio desc);
alter table public.ligacoes enable row level security;
revoke all on public.ligacoes from anon, authenticated;
grant select on public.ligacoes to authenticated;
grant all on public.ligacoes to service_role;
create policy ve on public.ligacoes for select to authenticated using (public.modulo_ligado(empresa_id,'conversas') and (public.pode(empresa_id,'admin','suporte') or (public.pode(empresa_id,'comercial') and (autor is null or autor=public.meu_email()))));
alter publication supabase_realtime add table public.negocios, public.contatos, public.conversas, public.mensagens, public.ligacoes, public.canais, public.tarefas;
