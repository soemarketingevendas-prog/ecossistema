-- 74. Google Agenda (0.43.0): cada pessoa liga a própria conta Google; a reunião guarda o evento criado lá.
-- A chave de cada conta fica no cofre. Ninguém lê google_contas pelo navegador: só o serviço google-agenda, que prova quem é (p_servidor).
-- Desenho: docs/superpowers/specs/2026-12-31-agenda-com-google-design.md (parte 2). Precisa do 70.
alter table public.reunioes add column google_evento text check (length(google_evento)<=200);

create table public.google_contas (email text primary key, google_email text not null, cofre_id uuid not null, servidor text not null, ligada_em timestamptz not null default now());
alter table public.google_contas enable row level security;
revoke all on public.google_contas from public, anon, authenticated;

-- A conta Google que a pessoa ligou, ou null.
create function public.minha_conta_google() returns text language sql stable security definer set search_path='' as $$
  select c.google_email from public.google_contas c where c.email=public.meu_email() $$;

create function public.google_ligar(p_token text, p_google_email text, p_servidor text) returns void language plpgsql security definer set search_path='' as $$
declare eu text := public.meu_email(); v uuid; begin
  if eu is null or length(coalesce(p_token,'')) not between 20 and 2000 or coalesce(p_servidor,'') !~ '^[0-9a-f]{64}$' or coalesce(p_google_email,'') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_google_email)>200
    then raise exception 'Não foi possível ligar o Google Agenda'; end if;
  select cofre_id into v from public.google_contas where email=eu;
  if v is null then insert into public.google_contas(email,google_email,cofre_id,servidor) values (eu,lower(p_google_email),vault.create_secret(p_token,'google_'||eu),p_servidor);
  else perform vault.update_secret(v,p_token); update public.google_contas set google_email=lower(p_google_email), servidor=p_servidor, ligada_em=now() where email=eu; end if; end $$;

create function public.google_desligar() returns void language plpgsql security definer set search_path='' as $$
declare v uuid; begin
  delete from public.google_contas where email=public.meu_email() returning cofre_id into v;
  if v is not null then delete from vault.secrets where id=v; end if; end $$;

-- A chave da própria pessoa, ou a de um colega da mesma empresa (para enviar a reunião dele e ver se está livre). Sem a prova do serviço não devolve nada.
create function public.google_chave(p_servidor text, p_email text default null, p_empresa text default null) returns text language sql stable security definer set search_path='' as $$
  select s.decrypted_secret from public.google_contas c join vault.decrypted_secrets s on s.id=c.cofre_id
  where c.servidor=p_servidor and public.meu_email() is not null and c.email=coalesce(p_email,public.meu_email())
    and (p_email is null or p_email=public.meu_email() or (public.e_da_equipe_da(p_empresa,public.meu_email()) and public.e_da_equipe_da(p_empresa,p_email))) $$;

-- A reunião como o serviço precisa. Sem "security definer": só vem para quem já vê a reunião.
create function public.google_reuniao(p_reuniao uuid) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',r.id,'empresa',r.empresa_id,'titulo',r.titulo,'inicio',r.inicio,'fim',r.fim,'responsavel',r.responsavel,'local',r.local,'observacao',r.observacao,
    'cancelada',r.cancelada_em is not null,'evento',r.google_evento,
    'convidados',coalesce((select jsonb_agg(p.email order by p.email) from public.reuniao_participantes p where p.reuniao_id=r.id),'[]'::jsonb))
  from public.reunioes r where r.id=p_reuniao $$;

-- O serviço anota o evento criado no Google do responsável. O link do Meet só entra se "Link ou local" estiver vazio.
create function public.google_evento_gravar(p_reuniao uuid, p_evento text, p_link text, p_servidor text) returns void language sql security definer set search_path='' as $$
  update public.reunioes r set google_evento=p_evento,
    local=case when coalesce(btrim(r.local),'')='' and p_link ~ '^https://meet\.google\.com/[a-z0-9-]+$' then p_link else r.local end
  where r.id=p_reuniao and public.meu_email() is not null and exists(select 1 from public.google_contas c where c.email=r.responsavel and c.servidor=p_servidor) $$;

revoke all on function public.minha_conta_google(), public.google_ligar(text,text,text), public.google_desligar(), public.google_chave(text,text,text), public.google_reuniao(uuid),
  public.google_evento_gravar(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.minha_conta_google(), public.google_ligar(text,text,text), public.google_desligar(), public.google_chave(text,text,text), public.google_reuniao(uuid),
  public.google_evento_gravar(uuid,text,text,text) to authenticated;
