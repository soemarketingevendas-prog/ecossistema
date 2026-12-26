-- Página de Registros: quem lê a auditoria e os erros das telas. Rode depois do 17.
create table public.erros (id bigint generated always as identity primary key, criado_em timestamptz not null default now(), autor text not null, empresa_id text references public.empresas on delete cascade,
  departamento text check (departamento in ('comercial','marketing','sucesso','treinamento','financeiro','operacao','atendimento','tecnologia')), tela text not null, tipo text not null check (tipo in ('tela','leitura','gravacao')), mensagem text not null, codigo text, versao text);
create index on public.erros(criado_em desc);
create index on public.erros(autor, criado_em desc);
create index on public.auditoria(empresa_id, id desc);
alter table public.erros enable row level security;
revoke all on public.erros from anon, authenticated;
grant select on public.erros to authenticated;
create policy ve on public.erros for select to authenticated using (public.sou_gestor() or public.pode(empresa_id,'admin','gestor_crm'));
drop policy ve on public.auditoria;
create policy ve on public.auditoria for select to authenticated using (public.pode(empresa_id,'admin') or (public.sou_gestor() and empresa_id is null));

-- Tira e-mail, valor digitado e número longo (telefone, CPF, cartão) antes de guardar.
create function public.sem_dados(p text) returns text language sql immutable set search_path='' as $$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(p,'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}',':id','gi'),'[^\s@"<>]+@[^\s@"<>]+','[e-mail]','g'),': "[^"]*"',': "[valor]"','g'),'\+?\d[\d ().-]{4,}\d','[número]','g') $$;
create function public.registrar_erro(p_empresa text, p_departamento text, p_tela text, p_tipo text, p_mensagem text, p_codigo text default null, p_versao text default null) returns void language plpgsql security definer set search_path='' as $$ declare eu text := public.meu_email(); begin
  if eu is null or not exists(select 1 from public.acessos where email=eu and ativo) or coalesce(trim(p_mensagem),'')='' then return; end if;
  -- Uma tela em laço não pode encher o banco.
  if (select count(*) from public.erros where autor=eu and criado_em>now()-interval '10 minutes')>=30 then return; end if;
  -- shortcut: a limpeza de 90 dias só roda quando entra um erro novo, trocar por tarefa agendada se um dia precisar de prazo exato.
  delete from public.erros where criado_em<now()-interval '90 days';
  insert into public.erros(autor,empresa_id,departamento,tela,tipo,mensagem,codigo,versao) values (eu,case when public.sou_da_empresa(p_empresa) or public.sou_gestor() then (select id from public.empresas where id=p_empresa) end,
    p_departamento,left(public.sem_dados(split_part(split_part(coalesce(p_tela,''),'?',1),'#',1)),200),p_tipo,left(public.sem_dados(p_mensagem),500),left(p_codigo,20),left(p_versao,20)); end $$;
do $$ declare f text; begin foreach f in array array['sem_dados(text)','registrar_erro(text,text,text,text,text,text,text)'] loop execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  grant execute on function public.registrar_erro(text,text,text,text,text,text,text) to authenticated;
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.erros to service_role'; end if; end $$;
