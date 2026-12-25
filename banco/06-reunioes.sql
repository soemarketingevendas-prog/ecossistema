-- Reuniões da agenda comercial. A agendamentos da base é de atendimento com profissional, não de reunião de venda.
-- Rodar depois do 03. Para desfazer (apaga as reuniões): drop table public.reunioes;
create table public.reunioes (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, contato_id uuid,
  titulo text not null check (trim(titulo)<>''), inicio timestamptz not null, fim timestamptz not null, responsavel text not null check (responsavel=lower(responsavel)),
  local text, observacao text, realizada_em timestamptz, criado_em timestamptz not null default now(), check (fim>inicio),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade);
create index on public.reunioes(empresa_id, inicio desc);
alter table public.reunioes enable row level security;
revoke all on public.reunioes from anon, authenticated;
-- sem delete: a tela conclui ou edita, não apaga
grant select, insert, update on public.reunioes to authenticated;
grant all on public.reunioes to service_role;
-- mesma regra das tarefas, sem o financeiro: cada um cuida das suas e o administrador, de todas
create policy cuida on public.reunioes for all to authenticated
  using (public.pode_mod(empresa_id,'crm','admin') or (public.pode_mod(empresa_id,'crm','comercial','suporte') and responsavel=public.meu_email()))
  with check (public.pode_mod(empresa_id,'crm','admin') or (public.pode_mod(empresa_id,'crm','comercial','suporte') and responsavel=public.meu_email()));
alter publication supabase_realtime add table public.reunioes;
