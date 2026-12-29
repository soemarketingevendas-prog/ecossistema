-- Implantação do CRM em 16 etapas: uma ficha por empresa cliente, com responsáveis, travas e parada. Precisa do 60.
-- Vale para teste e produção. As tabelas não abrem direto: tudo passa pelas funções, que decidem quem lê e quem marca.
-- Etapas 2, 3, 5, 9, 11, 12 e 13 são conferidas pelo sistema. Grupo de uma etapa: (número-1)/4+1.

create table public.implantacoes (empresa_id text primary key references public.empresas on delete cascade,
  responsavel text, responsavel_cs text, iniciada_em timestamptz not null default now(), concluida_em timestamptz,
  parada_motivo text check (parada_motivo is null or length(trim(parada_motivo)) between 3 and 300),
  liberado_ate smallint not null default 1 check (liberado_ate between 1 and 4), liberado_motivo text, liberado_por text);
-- Sem linha, a etapa está pendente. Etapa conferida pelo sistema só ganha linha para "não se aplica".
create table public.implantacao_etapas (empresa_id text not null references public.implantacoes on delete cascade, numero smallint not null check (numero between 1 and 16),
  situacao text not null check (situacao in ('feita','nao_se_aplica')), nota text check (nota is null or length(nota)<=500), por text not null, em timestamptz not null default now(),
  primary key (empresa_id, numero), check (situacao='nao_se_aplica' or numero not in (2,3,5,9,11,12,13)));
alter table public.implantacoes enable row level security;
alter table public.implantacao_etapas enable row level security;
revoke all on public.implantacoes, public.implantacao_etapas from public, anon, authenticated;

-- 1. Toda empresa cliente nasce com a ficha. As que já existem ganham a delas, contando da criação.
create function public.tg_abre_implantacao() returns trigger language plpgsql security definer set search_path='' as $$ begin
  insert into public.implantacoes(empresa_id) values (new.id) on conflict do nothing; return null; end $$;
create trigger abre_implantacao after insert on public.empresas for each row when (new.tipo='cliente') execute function public.tg_abre_implantacao();
insert into public.implantacoes(empresa_id,iniciada_em) select id,criado_em from public.empresas where tipo='cliente' on conflict do nothing;

-- 2. O que o sistema confere sozinho, olhando o dado de verdade. Se o WhatsApp cair, a etapa 9 volta a pendente.
create function public.implantacao_sozinhas(p_empresa text) returns int[] language sql stable security definer set search_path='' as $$
  select array_remove(array[
    case when exists(select 1 from public.licencas l where l.empresa_id=p_empresa) and exists(select 1 from public.empresa_modulos m where m.empresa_id=p_empresa and m.ativo) then 2 end,
    case when exists(select 1 from public.acessos a where a.empresa_id=p_empresa and a.perfil='admin' and a.ativo and (a.vale_ate is null or a.vale_ate>now())) then 3 end,
    case when exists(select 1 from public.funis f where f.empresa_id=p_empresa and f.ativo and exists(select 1 from public.funil_etapas x where x.funil_id=f.id)) then 5 end,
    case when exists(select 1 from public.canais c where c.empresa_id=p_empresa and c.tipo like 'whatsapp%' and c.situacao='ligado') then 9 end,
    case when exists(select 1 from public.automacoes a where a.empresa_id=p_empresa and a.ativa) then 11 end,
    case when exists(select 1 from public.agentes_ia a where a.empresa_id=p_empresa and a.ligado) then 12 end,
    case when exists(select 1 from public.campanhas c where c.empresa_id=p_empresa and c.ativa) then 13 end], null) $$;
-- Resolvida = feita (por pessoa ou pelo sistema) ou marcada "não se aplica".
create function public.implantacao_resolvidas(p_empresa text) returns int[] language sql stable security definer set search_path='' as $$
  select public.implantacao_sozinhas(p_empresa) || coalesce((select array_agg(e.numero::int) from public.implantacao_etapas e where e.empresa_id=p_empresa),'{}') $$;
-- As 16 etapas de uma ficha. Sem p_interno, só a situação: é o que a direção do cliente lê.
create function public.implantacao_etapas_de(p_empresa text, p_interno boolean) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_agg(jsonb_build_object('n',n,'sozinha',n in (2,3,5,9,11,12,13),
      'situacao',case when e.situacao='nao_se_aplica' then 'nao_se_aplica' when n in (2,3,5,9,11,12,13) then case when n=any(s.feitas) then 'feita' else 'pendente' end else coalesce(e.situacao,'pendente') end)
    || case when p_interno then jsonb_build_object('nota',e.nota,'por',e.por,'em',e.em) else '{}' end order by n)
  from generate_series(1,16) n cross join (select public.implantacao_sozinhas(p_empresa) feitas) s left join public.implantacao_etapas e on e.empresa_id=p_empresa and e.numero=n $$;
create function public.cuida_da_implantacao(i public.implantacoes) returns boolean language sql stable security definer set search_path='' as
$$ select public.gere_crms() or coalesce(public.meu_email() in (i.responsavel,i.responsavel_cs),false) $$;

-- 3. O painel: quem administra os CRMs vê todas; os outros, só as que cuidam. Quem não cuida de nenhuma recebe a lista vazia.
create function public.implantacoes_painel() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'implantacoes', coalesce((select jsonb_agg(jsonb_build_object('empresa',i.empresa_id,'nome',e.nome,'responsavel',i.responsavel,'responsavel_cs',i.responsavel_cs,'iniciada_em',i.iniciada_em,
        'concluida_em',i.concluida_em,'parada_motivo',i.parada_motivo,'liberado_ate',i.liberado_ate,'liberado_motivo',i.liberado_motivo,'etapas',public.implantacao_etapas_de(i.empresa_id,true)) order by e.nome,e.id)
      from public.implantacoes i join public.empresas e on e.id=i.empresa_id and e.tipo='cliente' and e.ativa where public.cuida_da_implantacao(i)),'[]'),
    -- Quem a tela oferece como responsável: o Diretor do grupo, o Implantador e, da empresa que administra os CRMs, quem tem a tela de implantação.
    'pessoas', case when public.gere_crms() then coalesce((select jsonb_agg(distinct a.email) from public.acessos a
      where a.ativo and (a.vale_ate is null or a.vale_ate>now()) and ((a.empresa_id is null and a.perfil in ('super','gestor_crm'))
        or (a.empresa_id=public.empresa_gestora() and a.perfil in ('admin','gestor_crm','cs','treinador','suporte')))),'[]') else '[]' end,
    'libera', public.sou_super() or public.sou_gestor()) $$;
-- A direção do cliente lê a própria ficha: o que foi feito e o que falta. Sem observação, responsável nem motivo.
create function public.minha_implantacao(p_empresa text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode(p_empresa,'admin') is not true then raise exception 'Sem permissão'; end if;
  return (select jsonb_build_object('concluida_em',i.concluida_em,'etapas',public.implantacao_etapas_de(i.empresa_id,false)) from public.implantacoes i where i.empresa_id=p_empresa); end $$;

-- 4. Marcar uma etapa: 'feita', 'nao_se_aplica' ou 'pendente' (desfaz).
create function public.marcar_etapa(p_empresa text, p_numero int, p_situacao text, p_nota text default null) returns void language plpgsql security definer set search_path='' as $$
declare i public.implantacoes; r int[]; g text; begin
  select * into i from public.implantacoes where empresa_id=p_empresa for update;
  if i.empresa_id is null or not public.cuida_da_implantacao(i) then raise exception 'Sem permissão'; end if;
  if p_numero is null or p_numero not between 1 and 16 or p_situacao is null or p_situacao not in ('feita','nao_se_aplica','pendente') then raise exception 'Etapa inválida'; end if;
  if p_situacao='pendente' then delete from public.implantacao_etapas where empresa_id=p_empresa and numero=p_numero;
  else
    if p_situacao='feita' and p_numero in (2,3,5,9,11,12,13) then raise exception 'Esta etapa o sistema confere sozinho'; end if;
    if p_numero=16 and p_situacao='nao_se_aplica' then raise exception 'A entrega não pode ser dispensada'; end if;
    r := public.implantacao_resolvidas(p_empresa);
    if (p_numero-1)/4+1>i.liberado_ate and exists(select 1 from generate_series(1,(p_numero-1)/4*4) n where not n=any(r)) then raise exception 'Termine o grupo anterior antes desta etapa'; end if;
    if p_numero=16 and exists(select 1 from generate_series(1,15) n where not n=any(r)) then raise exception 'A entrega só abre com as outras etapas resolvidas'; end if;
    insert into public.implantacao_etapas as e (empresa_id,numero,situacao,nota,por) values (p_empresa,p_numero,p_situacao,nullif(trim(p_nota),''),public.meu_email())
      on conflict (empresa_id,numero) do update set situacao=excluded.situacao, nota=excluded.nota, por=excluded.por, em=now();
  end if;
  if p_numero=16 then
    update public.implantacoes set concluida_em=case when p_situacao='feita' then now() end, parada_motivo=case when p_situacao='feita' then null else parada_motivo end where empresa_id=p_empresa;
    -- Implantação entregue: o acompanhamento passa para o CS.
    if p_situacao='feita' and i.concluida_em is null and i.responsavel_cs is not null then g := coalesce(public.empresa_gestora(),p_empresa);
      insert into public.tarefas(empresa_id,titulo,vence_em,responsavel) select g,'Acompanhar o cliente: '||e.nome,now()+interval '7 days',i.responsavel_cs from public.empresas e where e.id=p_empresa; end if;
  end if; end $$;

-- 5. Responsáveis (só quem administra os CRMs troca) e parada (quem cuida marca). Só muda o que vier em p.
create function public.salvar_implantacao(p_empresa text, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare i public.implantacoes; a text := lower(nullif(trim(p->>'responsavel'),'')); b text := lower(nullif(trim(p->>'responsavel_cs'),'')); begin
  select * into i from public.implantacoes where empresa_id=p_empresa for update;
  if i.empresa_id is null or not public.cuida_da_implantacao(i) then raise exception 'Sem permissão'; end if;
  if p ? 'responsavel' or p ? 'responsavel_cs' then
    if not public.gere_crms() then raise exception 'Sem permissão'; end if;
    if (p ? 'responsavel' and a is not null and not public.do_grupo(a)) or (p ? 'responsavel_cs' and b is not null and not public.do_grupo(b)) then raise exception 'Escolha alguém da equipe do grupo'; end if;
    update public.implantacoes set responsavel=case when p ? 'responsavel' then a else responsavel end, responsavel_cs=case when p ? 'responsavel_cs' then b else responsavel_cs end where empresa_id=p_empresa;
  end if;
  if p ? 'parada_motivo' then
    if nullif(trim(p->>'parada_motivo'),'') is not null and length(trim(p->>'parada_motivo'))<3 then raise exception 'Escreva o motivo da parada'; end if;
    update public.implantacoes set parada_motivo=nullif(trim(p->>'parada_motivo'),'') where empresa_id=p_empresa; end if; end $$;

-- 6. Liberar um grupo antes da hora: só o Diretor do grupo e o Implantador, com motivo. Grupo 1 desfaz a liberação.
create function public.liberar_grupo(p_empresa text, p_grupo int, p_motivo text) returns void language plpgsql security definer set search_path='' as $$ begin
  if not (public.sou_super() or public.sou_gestor()) then raise exception 'Sem permissão'; end if;
  if p_grupo is null or p_grupo not between 1 and 4 then raise exception 'Grupo inválido'; end if;
  if p_grupo>1 and length(coalesce(trim(p_motivo),''))<3 then raise exception 'Escreva o motivo da liberação'; end if;
  update public.implantacoes set liberado_ate=p_grupo, liberado_motivo=case when p_grupo>1 then trim(p_motivo) end, liberado_por=case when p_grupo>1 then public.meu_email() end where empresa_id=p_empresa;
  if not found then raise exception 'Implantação não encontrada'; end if; end $$;

-- 7. Quem chama.
revoke all on function public.tg_abre_implantacao(), public.implantacao_sozinhas(text), public.implantacao_resolvidas(text), public.implantacao_etapas_de(text,boolean), public.cuida_da_implantacao(public.implantacoes),
  public.implantacoes_painel(), public.minha_implantacao(text), public.marcar_etapa(text,int,text,text), public.salvar_implantacao(text,jsonb), public.liberar_grupo(text,int,text) from public, anon, authenticated;
grant execute on function public.implantacoes_painel(), public.minha_implantacao(text), public.marcar_etapa(text,int,text,text), public.salvar_implantacao(text,jsonb), public.liberar_grupo(text,int,text) to authenticated;
