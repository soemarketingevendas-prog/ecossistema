-- 70. Agenda com participantes (0.41.0): a reunião ganha participantes (colegas e convidados de fora), a marca de "visto" e o cancelamento.
-- Quem vê e mexe hoje continua igual. Soma-se o participante: vê a reunião e pode sair; não edita.
-- Desenho: docs/superpowers/specs/2026-12-31-agenda-com-google-design.md (parte 1). Precisa do 69 (e_da_equipe_da).

alter table public.reunioes add column cancelada_em timestamptz, add column cancelada_por text;

create table public.reuniao_participantes (reuniao_id uuid not null references public.reunioes on delete cascade, empresa_id text not null references public.empresas on delete cascade,
  email text not null check (email=lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email)<=200), de_fora boolean not null default false,
  incluido_por text, em timestamptz not null default now(), visto_em timestamptz, primary key (reuniao_id, email));
create index reuniao_participantes_de on public.reuniao_participantes (email);

-- Convidado de fora não entra no sistema: só o colega da equipe passa aqui.
create function public.participa_da_reuniao(p_reuniao uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.reuniao_participantes p where p.reuniao_id=p_reuniao and p.email=public.meu_email() and not p.de_fora and public.e_da_equipe_da(p.empresa_id,p.email)) $$;

-- Cancelar é de quem já pode editar a reunião. O banco anota quem e quando.
create function public.tg_reuniao_cancela() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if tg_op='INSERT' then new.cancelada_em := null; new.cancelada_por := null; return new; end if;
  if (new.cancelada_em is null) = (old.cancelada_em is null) then new.cancelada_em := old.cancelada_em; new.cancelada_por := old.cancelada_por;
  elsif new.cancelada_em is null then new.cancelada_por := null;
  else new.cancelada_em := now(); new.cancelada_por := public.meu_email(); end if;
  return new; end $$;
create trigger reuniao_cancela before insert or update on public.reunioes for each row execute function public.tg_reuniao_cancela();

create policy participante_ve on public.reunioes for select to authenticated using (public.modulo_ligado(empresa_id,'crm') and public.participa_da_reuniao(id));

alter table public.reuniao_participantes enable row level security;
revoke all on public.reuniao_participantes from public, anon, authenticated;
grant select on public.reuniao_participantes to authenticated;
create policy ve on public.reuniao_participantes for select to authenticated using (exists(select 1 from public.reunioes r where r.id=reuniao_id));

-- A lista inteira de uma vez. Quem já estava mantém o "visto". Quem não é da equipe entra como convidado de fora.
create function public.definir_participantes(p_reuniao uuid, p_emails text[]) returns void language plpgsql security definer set search_path='' as $$
declare r public.reunioes; eu text := public.meu_email(); lista text[]; begin
  select * into r from public.reunioes where id=p_reuniao;
  if r.id is null or eu is null or not (r.responsavel=eu or public.pode(r.empresa_id,'admin','gestor_comercial') or public.supervisiona(r.empresa_id,r.responsavel)) then raise exception 'Sem permissão'; end if;
  select coalesce(array_agg(distinct x),'{}') into lista from (select lower(btrim(e)) x from unnest(coalesce(p_emails,'{}')) e) s where x<>'' and x<>r.responsavel;
  if cardinality(lista)>50 then raise exception 'No máximo 50 participantes por reunião'; end if;
  if exists(select 1 from unnest(lista) x where x !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'Confira os e-mails dos convidados'; end if;
  delete from public.reuniao_participantes where reuniao_id=p_reuniao and not email=any(lista);
  insert into public.reuniao_participantes(reuniao_id,empresa_id,email,de_fora,incluido_por)
    select p_reuniao, r.empresa_id, x, not public.e_da_equipe_da(r.empresa_id,x), eu from unnest(lista) x on conflict do nothing; end $$;

create function public.sair_da_reuniao(p_reuniao uuid) returns void language sql security definer set search_path='' as $$
  delete from public.reuniao_participantes where reuniao_id=p_reuniao and email=public.meu_email() $$;
create function public.ver_reuniao(p_reuniao uuid) returns void language sql security definer set search_path='' as $$
  update public.reuniao_participantes set visto_em=now() where reuniao_id=p_reuniao and email=public.meu_email() and visto_em is null $$;

revoke all on function public.participa_da_reuniao(uuid), public.tg_reuniao_cancela(), public.definir_participantes(uuid,text[]), public.sair_da_reuniao(uuid), public.ver_reuniao(uuid) from public, anon, authenticated;
grant execute on function public.participa_da_reuniao(uuid), public.definir_participantes(uuid,text[]), public.sair_da_reuniao(uuid), public.ver_reuniao(uuid) to authenticated;
