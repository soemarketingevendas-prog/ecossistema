-- 69. Quadro de atividades (0.40.0): a tarefa ganha situação (A fazer, Fazendo, Feito), descrição, participantes e comentários.
-- Quem vê e mexe hoje continua igual. Soma-se o participante: vê, comenta e move, mas não muda o resto.
-- Desenho: docs/superpowers/specs/2026-12-30-quadro-de-atividades-design.md

-- 1. A situação anda junto com feita_em: quem marca "feita" pela lista e quem move pelo quadro gravam a mesma coisa.
alter table public.tarefas add column situacao text not null default 'a_fazer' check (situacao in ('a_fazer','fazendo','feita')),
  add column descricao text check (descricao is null or length(descricao)<=2000), add column criada_por text;
update public.tarefas set situacao='feita' where feita_em is not null;

create table public.tarefa_participantes (tarefa_id uuid not null references public.tarefas on delete cascade, empresa_id text not null references public.empresas on delete cascade, email text not null,
  incluido_por text, em timestamptz not null default now(), primary key (tarefa_id, email));
create index tarefa_participantes_de on public.tarefa_participantes (email);
create table public.tarefa_comentarios (id bigint generated always as identity primary key, tarefa_id uuid not null references public.tarefas on delete cascade, empresa_id text not null references public.empresas on delete cascade,
  autor text not null, texto text not null check (length(btrim(texto)) between 1 and 2000), em timestamptz not null default now());
create index tarefa_comentarios_da on public.tarefa_comentarios (tarefa_id, id);

-- 2. Quem é da equipe da empresa (o mesmo critério de pode_cuidar, sem olhar quem pergunta) e quem participa da tarefa.
create function public.e_da_equipe_da(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=p_email and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.empresa_id is null and a.perfil in ('super','gestor_crm') and e.tipo='propria')
      or (a.empresa_id=p_empresa and a.perfil not in ('instrutor','aluno','consultor','estrategista') and (a.perfil<>'personalizado' or cardinality(public.perfis_liberados(a.cargo_id,a.departamentos,false))>0)))) $$;
create function public.participa(p_tarefa uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.tarefa_participantes p where p.tarefa_id=p_tarefa and p.email=public.meu_email() and public.e_da_equipe_da(p.empresa_id,p.email)) $$;

create function public.tg_tarefa_quadro() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if tg_op='INSERT' then
    new.criada_por := public.meu_email();
    if new.feita_em is not null then new.situacao := 'feita'; elsif new.situacao='feita' then new.feita_em := now(); end if;
    return new;
  end if;
  new.criada_por := old.criada_por;
  if new.situacao is distinct from old.situacao then new.feita_em := case when new.situacao='feita' then coalesce(old.feita_em,now()) end;
  elsif new.feita_em is distinct from old.feita_em then new.situacao := case when new.feita_em is null then 'a_fazer' else 'feita' end; end if;
  -- Quem só foi incluído muda a situação e mais nada.
  if (to_jsonb(new)-'situacao'-'feita_em') is distinct from (to_jsonb(old)-'situacao'-'feita_em') and public.participa(old.id) and old.responsavel is distinct from public.meu_email()
    and old.criada_por is distinct from public.meu_email() and not public.pode(old.empresa_id,'admin','gestor_comercial') and not public.supervisiona(old.empresa_id,old.responsavel) then
    raise exception 'Quem foi incluído na atividade só muda a situação'; end if;
  return new; end $$;
create trigger tarefa_quadro before insert or update on public.tarefas for each row execute function public.tg_tarefa_quadro();

-- 3. O participante vê e move. As regras antigas das tarefas ficam como estão.
create policy participante_ve on public.tarefas for select to authenticated using (public.modulo_ligado(empresa_id,'crm') and public.participa(id));
create policy participante_move on public.tarefas for update to authenticated using (public.modulo_ligado(empresa_id,'crm') and public.participa(id)) with check (public.modulo_ligado(empresa_id,'crm') and public.participa(id));

-- 4. Participantes e comentários: lê quem vê a tarefa. Comenta quem vê. Incluir e tirar, só pela função.
alter table public.tarefa_participantes enable row level security;
alter table public.tarefa_comentarios enable row level security;
revoke all on public.tarefa_participantes, public.tarefa_comentarios from public, anon, authenticated;
grant select on public.tarefa_participantes to authenticated;
grant select, insert on public.tarefa_comentarios to authenticated;
create policy ve on public.tarefa_participantes for select to authenticated using (exists(select 1 from public.tarefas t where t.id=tarefa_id));
create policy ve on public.tarefa_comentarios for select to authenticated using (exists(select 1 from public.tarefas t where t.id=tarefa_id));
create policy comenta on public.tarefa_comentarios for insert to authenticated with check (autor=public.meu_email() and exists(select 1 from public.tarefas t where t.id=tarefa_id and t.empresa_id=tarefa_comentarios.empresa_id));

create function public.participar_da_tarefa(p_tarefa uuid, p_email text, p_entra boolean) returns void language plpgsql security definer set search_path='' as $$
declare t public.tarefas; eu text := public.meu_email(); quem text := lower(btrim(coalesce(p_email,''))); begin
  select * into t from public.tarefas where id=p_tarefa;
  if t.id is null or eu is null or not (t.responsavel=eu or t.criada_por=eu or public.pode(t.empresa_id,'admin','gestor_comercial') or public.supervisiona(t.empresa_id,t.responsavel)
    or (not p_entra and quem=eu)) then raise exception 'Sem permissão'; end if;
  if not p_entra then delete from public.tarefa_participantes where tarefa_id=p_tarefa and email=quem; return; end if;
  if quem=t.responsavel then raise exception 'Esta pessoa já é a responsável'; end if;
  if not public.e_da_equipe_da(t.empresa_id,quem) then raise exception 'Esta pessoa não é da equipe desta empresa'; end if;
  insert into public.tarefa_participantes(tarefa_id,empresa_id,email,incluido_por) values (p_tarefa,t.empresa_id,quem,eu) on conflict do nothing; end $$;

-- A lista para escolher quem incluir: só para quem é da equipe da empresa.
create function public.equipe_da_tarefa(p_empresa text) returns jsonb language sql stable security definer set search_path='' as $$
  select case when public.e_da_equipe_da(p_empresa,public.meu_email()) then coalesce((select jsonb_agg(x.email order by x.email) from (select distinct a.email from public.acessos a
    where a.ativo and (a.empresa_id is null or a.empresa_id=p_empresa) and public.e_da_equipe_da(p_empresa,a.email)) x),'[]') else '[]' end $$;

revoke all on function public.e_da_equipe_da(text,text), public.participa(uuid), public.tg_tarefa_quadro(), public.participar_da_tarefa(uuid,text,boolean), public.equipe_da_tarefa(text) from public, anon, authenticated;
grant execute on function public.participa(uuid), public.participar_da_tarefa(uuid,text,boolean), public.equipe_da_tarefa(text) to authenticated;
