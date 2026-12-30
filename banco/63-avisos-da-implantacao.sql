-- Avisos da implantação: tarefa para a pessoa certa a cada passo, lembretes de 7 dias, histórico da ficha e treinamento na agenda. Precisa do 62.
-- Vale para teste e produção. O agendador só é ligado onde existe o pg_cron (no Supabase); sem ele, os avisos saem quando alguém marca uma etapa.

alter table public.implantacoes add column parada_em timestamptz, add column avancou_em timestamptz not null default now(), add column vistas int[] not null default '{}';
create table public.implantacao_historico (id bigint generated always as identity primary key, empresa_id text not null references public.implantacoes on delete cascade,
  tipo text not null check (tipo in ('etapa','responsavel','parada','liberacao','formulario','treinamento','aviso')), texto text not null, autor text, em timestamptz not null default now());
create index on public.implantacao_historico(empresa_id, id desc);
-- A memória dos avisos: o que já saiu, e quando. Os lembretes voltam olhando a data.
create table public.implantacao_avisos (empresa_id text not null references public.implantacoes on delete cascade, chave text not null, em timestamptz not null default now(), primary key (empresa_id, chave));
alter table public.reunioes add column implantacao_id text references public.implantacoes on delete set null;
create index on public.reunioes(implantacao_id) where implantacao_id is not null;
alter table public.implantacao_historico enable row level security;
alter table public.implantacao_avisos enable row level security;
revoke all on public.implantacao_historico, public.implantacao_avisos from public, anon, authenticated;

-- 1. Quem administra os CRMs: o cargo geral e a direção da empresa gestora. Sem ninguém, a administração geral.
create function public.implantacao_gestores() returns text[] language sql stable security definer set search_path='' as $$
  with vale as (select a.email, a.perfil, a.empresa_id from public.acessos a where a.ativo and (a.vale_ate is null or a.vale_ate>now())),
  quem as (select email from vale where perfil='gestor_crm' or (empresa_id=public.empresa_gestora() and perfil='admin'))
  select coalesce(array_agg(distinct email),'{}') from (select email from quem union all select email from vale where perfil='super' and not exists(select 1 from quem)) t $$;
create function public.implantacao_anota(p_empresa text, p_tipo text, p_texto text, p_autor text default null) returns void language sql security definer set search_path='' as
$$ insert into public.implantacao_historico(empresa_id,tipo,texto,autor) values (p_empresa,p_tipo,p_texto,coalesce(p_autor,public.meu_email())) $$;
-- Um aviso sai uma vez por chave; com p_repete, volta depois desse tempo. A mesma tarefa não nasce com a anterior aberta. p_para vazio sobe para quem administra.
create function public.implantacao_avisa(p_empresa text, p_chave text, p_para text, p_titulo text, p_prazo interval, p_repete interval default null) returns void language plpgsql security definer set search_path='' as $$
declare g text := coalesce(public.empresa_gestora(),p_empresa); quem text; begin
  if exists(select 1 from public.implantacao_avisos a where a.empresa_id=p_empresa and a.chave=p_chave and (p_repete is null or a.em>now()-p_repete)) then return; end if;
  insert into public.implantacao_avisos(empresa_id,chave) values (p_empresa,p_chave) on conflict (empresa_id,chave) do update set em=now();
  foreach quem in array case when p_para is null then public.implantacao_gestores() else array[p_para] end loop
    if not exists(select 1 from public.tarefas t where t.empresa_id=g and t.responsavel=quem and t.titulo=p_titulo and t.feita_em is null) then
      insert into public.tarefas(empresa_id,titulo,vence_em,responsavel) values (g,p_titulo,now()+p_prazo,quem);
      insert into public.implantacao_historico(empresa_id,tipo,texto,autor) values (p_empresa,'aviso','Aviso para '||quem||': '||p_titulo,'sistema'); end if;
  end loop; end $$;

-- 2. A conferência de uma ficha: anota o que o sistema conferiu sozinho e solta os avisos que chegaram a hora.
create function public.implantacao_confere(p_empresa text) returns void language plpgsql security definer set search_path='' as $$
declare i public.implantacoes; nome text; r int[]; n int; g int; f public.implantacao_formularios; nomes text[] := array['Cadastro Base','Operação','Atendimento','Integrações e Personalização']; begin
  select * into i from public.implantacoes where empresa_id=p_empresa for update;
  select e.nome into nome from public.empresas e where e.id=p_empresa and e.ativa and e.tipo='cliente';
  if i.empresa_id is null or nome is null or i.concluida_em is not null then return; end if;
  r := public.implantacao_resolvidas(p_empresa);
  -- Só as etapas que o sistema confere entram aqui: as marcadas por pessoa são anotadas na hora.
  foreach n in array array[2,3,5,9,11,12,13] loop
    if n=any(r) and not n=any(i.vistas) and not exists(select 1 from public.implantacao_etapas e where e.empresa_id=p_empresa and e.numero=n) then perform public.implantacao_anota(p_empresa,'etapa','Etapa '||n||' conferida pelo sistema','sistema');
    elsif n=any(i.vistas) and not n=any(r) then perform public.implantacao_anota(p_empresa,'etapa','Etapa '||n||' voltou a pendente','sistema'); end if;
  end loop;
  if exists(select 1 from unnest(r) x where not x=any(i.vistas)) then
    update public.implantacoes set avancou_em=now() where empresa_id=p_empresa; i.avancou_em := now();
    delete from public.implantacao_avisos where empresa_id=p_empresa and chave='sem-avanco'; end if;
  update public.implantacoes set vistas=r where empresa_id=p_empresa and vistas is distinct from r;

  if i.responsavel is null then perform public.implantacao_avisa(p_empresa,'sem-responsavel',null,'Escolher os responsáveis: '||nome,interval '1 day'); end if;
  for g in 2..4 loop
    if not exists(select 1 from generate_series(1,(g-1)*4) x where not x=any(r)) and exists(select 1 from generate_series((g-1)*4+1,least(g*4,15)) x where not x=any(r)) then
      -- No último grupo, o primeiro passo é o treinamento: um aviso só.
      perform public.implantacao_avisa(p_empresa,'grupo-'||g,i.responsavel,case when g=4 and not 15=any(r) and not exists(select 1 from public.reunioes u where u.implantacao_id=p_empresa)
        then 'Agendar o treinamento: '||nome else 'Grupo '||nomes[g]||' aberto: '||nome end,interval '2 days'); end if;
  end loop;
  if not exists(select 1 from generate_series(1,15) x where not x=any(r)) and not 16=any(r) then
    perform public.implantacao_avisa(p_empresa,'entrega',coalesce(i.responsavel_cs,i.responsavel),'Confirmar o uso com o cliente: '||nome,interval '2 days'); end if;
  select * into f from public.implantacao_formularios where empresa_id=p_empresa;
  if f.codigo is not null and f.vence_em>now() and f.vence_em<now()+interval '2 days' and (f.enviado_em is null or f.enviado_em<f.gerado_em) then
    perform public.implantacao_avisa(p_empresa,'link-'||f.codigo,i.responsavel,'O link do formulário vence em breve: '||nome,interval '1 day'); end if;
  if i.parada_motivo is not null then
    if i.parada_em<now()-interval '7 days' then perform public.implantacao_avisa(p_empresa,'parada',null,'Implantação parada há mais de 7 dias: '||nome,interval '1 day',interval '7 days'); end if;
  elsif i.avancou_em<now()-interval '7 days' then
    perform public.implantacao_avisa(p_empresa,'sem-avanco',i.responsavel,'Implantação sem avanço há mais de 7 dias: '||nome,interval '1 day',interval '7 days'); end if; end $$;
-- A passada do agendador. Uma ficha com erro não segura as outras.
create function public.implantacoes_conferir() returns void language plpgsql security definer set search_path='' as $$ declare e text; begin
  for e in select empresa_id from public.implantacoes where concluida_em is null loop
    begin perform public.implantacao_confere(e); exception when others then raise warning 'avisos da implantação, empresa %: %', e, sqlerrm; end;
  end loop; end $$;

-- 3. O histórico é escrito por gatilhos: vale para tudo o que mexe na ficha, hoje e depois.
create function public.tg_implantacao_historico() returns trigger language plpgsql security definer set search_path='' as $$ declare nome text; begin
  if tg_table_name='implantacao_etapas' then
    if tg_op='DELETE' then perform public.implantacao_anota(old.empresa_id,'etapa','Etapa '||old.numero||' reaberta') where exists(select 1 from public.implantacoes where empresa_id=old.empresa_id);
    else perform public.implantacao_anota(new.empresa_id,'etapa','Etapa '||new.numero||case new.situacao when 'feita' then ' feita' else ' marcada "não se aplica"' end||coalesce(': '||new.nota,''),new.por); end if;
    -- Marcar pode abrir o grupo seguinte: o aviso sai na hora. Um erro no aviso nunca desfaz a marcação.
    begin perform public.implantacao_confere(coalesce(new.empresa_id,old.empresa_id)); exception when others then raise warning 'avisos da implantação: %', sqlerrm; end;
    return null; end if;
  if tg_table_name='implantacao_formularios' then
    if tg_op='INSERT' or new.codigo is distinct from old.codigo then if new.codigo is not null then perform public.implantacao_anota(new.empresa_id,'formulario','Link do formulário gerado',new.gerado_por); end if; end if;
    if new.enviado_em is not null and (tg_op='INSERT' or new.enviado_em is distinct from old.enviado_em) then
      perform public.implantacao_anota(new.empresa_id,'formulario',case when new.preenchido_por is null then 'Formulário enviado pelo cliente' else 'Respostas preenchidas pela equipe' end,coalesce(new.preenchido_por,'cliente')); end if;
    return null; end if;
  -- implantacoes, antes de gravar: a data da parada acompanha o motivo.
  if tg_op='UPDATE' then
    if new.parada_motivo is distinct from old.parada_motivo then
      new.parada_em := case when new.parada_motivo is null then null else coalesce(case when old.parada_motivo is not null then old.parada_em end,now()) end;
      if new.parada_motivo is null then delete from public.implantacao_avisos where empresa_id=new.empresa_id and chave='parada';
        if new.concluida_em is null then perform public.implantacao_anota(new.empresa_id,'parada','Implantação retomada'); end if;
      elsif old.parada_motivo is null then perform public.implantacao_anota(new.empresa_id,'parada','Marcada como parada: '||new.parada_motivo); end if; end if;
    if new.liberado_ate is distinct from old.liberado_ate then perform public.implantacao_anota(new.empresa_id,'liberacao',case when new.liberado_ate>1 then 'Liberada antes da hora até o grupo '||new.liberado_ate||': '||new.liberado_motivo else 'Liberação desfeita' end); end if;
    if new.concluida_em is distinct from old.concluida_em then perform public.implantacao_anota(new.empresa_id,'etapa',case when new.concluida_em is null then 'Implantação reaberta' else 'Implantação concluída' end); end if;
    if new.responsavel is distinct from old.responsavel or new.responsavel_cs is distinct from old.responsavel_cs then
      select e.nome into nome from public.empresas e where e.id=new.empresa_id;
      if new.responsavel is distinct from old.responsavel then perform public.implantacao_anota(new.empresa_id,'responsavel','Responsável pela implantação: '||coalesce(new.responsavel,'ninguém'));
        if new.responsavel is not null then delete from public.implantacao_avisos where empresa_id=new.empresa_id and chave='cuida-'||new.responsavel;
          perform public.implantacao_avisa(new.empresa_id,'cuida-'||new.responsavel,new.responsavel,'Você cuida da implantação de '||nome,interval '1 day'); end if; end if;
      if new.responsavel_cs is distinct from old.responsavel_cs then perform public.implantacao_anota(new.empresa_id,'responsavel','Responsável pelo acompanhamento: '||coalesce(new.responsavel_cs,'ninguém'));
        if new.responsavel_cs is not null then delete from public.implantacao_avisos where empresa_id=new.empresa_id and chave='cs-'||new.responsavel_cs;
          perform public.implantacao_avisa(new.empresa_id,'cs-'||new.responsavel_cs,new.responsavel_cs,'Você cuida do acompanhamento de '||nome,interval '1 day'); end if; end if;
    end if;
  end if; return new; end $$;
create trigger historico before update on public.implantacoes for each row execute function public.tg_implantacao_historico();
create trigger historico after insert or update or delete on public.implantacao_etapas for each row execute function public.tg_implantacao_historico();
create trigger historico after insert or update on public.implantacao_formularios for each row execute function public.tg_implantacao_historico();

-- 4. Treinamento na agenda da equipe. Uma reunião aberta por cliente: agendar de novo remarca.
create function public.agendar_treinamento(p_empresa text, p_inicio timestamptz, p_minutos int, p_quem text) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.implantacoes; quem text := lower(trim(coalesce(p_quem,''))); g text := public.empresa_gestora(); r uuid; begin
  select * into i from public.implantacoes where empresa_id=p_empresa for update;
  if i.empresa_id is null or not public.cuida_da_implantacao(i) then raise exception 'Sem permissão'; end if;
  if i.concluida_em is not null then raise exception 'Esta implantação já foi concluída'; end if;
  if g is null then raise exception 'Falta a empresa que administra os CRMs'; end if;
  if p_inicio is null or p_inicio<now() then raise exception 'Escolha um dia e uma hora que ainda não passaram'; end if;
  if p_minutos is null or p_minutos not between 15 and 480 then raise exception 'A duração vai de 15 minutos a 8 horas'; end if;
  if not public.do_grupo(quem) then raise exception 'Escolha alguém da equipe do grupo'; end if;
  update public.reunioes set inicio=p_inicio, fim=p_inicio+make_interval(mins=>p_minutos), responsavel=quem where implantacao_id=p_empresa and realizada_em is null returning id into r;
  if r is null then insert into public.reunioes(empresa_id,titulo,inicio,fim,responsavel,implantacao_id)
    select g,'Treinamento: '||e.nome,p_inicio,p_inicio+make_interval(mins=>p_minutos),quem,p_empresa from public.empresas e where e.id=p_empresa returning id into r; end if;
  perform public.implantacao_anota(p_empresa,'treinamento','Treinamento agendado para '||to_char(p_inicio at time zone 'America/Sao_Paulo','DD/MM/YYYY HH24:MI')||', com '||quem);
  return r; end $$;
-- Só o sistema liga uma reunião a uma implantação. Reunião de treinamento realizada marca a etapa 15.
-- Sem "security definer" de propósito: é assim que o gatilho sabe que quem grava é a pessoa, e não uma função do sistema.
create function public.tg_reuniao_guarda() returns trigger language plpgsql set search_path='' as $$ begin
  if current_user in ('authenticated','anon') and new.implantacao_id is distinct from (case when tg_op='UPDATE' then old.implantacao_id end) then raise exception 'Sem permissão'; end if;
  return new; end $$;
create function public.tg_reuniao_de_treinamento() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.implantacao_id is not null and new.realizada_em is not null and old.realizada_em is null
    and exists(select 1 from public.implantacoes i where i.empresa_id=new.implantacao_id and i.concluida_em is null)
    and not exists(select 1 from public.implantacao_etapas e where e.empresa_id=new.implantacao_id and e.numero=15) then
    insert into public.implantacao_etapas(empresa_id,numero,situacao,nota,por) values (new.implantacao_id,15,'feita','Treinamento realizado',coalesce(public.meu_email(),new.responsavel)); end if;
  return null; end $$;
create trigger treinamento_so_pelo_sistema before insert or update on public.reunioes for each row execute function public.tg_reuniao_guarda();
create trigger treinamento_realizado after update on public.reunioes for each row execute function public.tg_reuniao_de_treinamento();

-- 5. A ficha passa a trazer o histórico, o treinamento e há quanto tempo não anda.
create or replace function public.implantacoes_painel() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'implantacoes', coalesce((select jsonb_agg(jsonb_build_object('empresa',i.empresa_id,'nome',e.nome,'responsavel',i.responsavel,'responsavel_cs',i.responsavel_cs,'iniciada_em',i.iniciada_em,
        'concluida_em',i.concluida_em,'parada_motivo',i.parada_motivo,'liberado_ate',i.liberado_ate,'liberado_motivo',i.liberado_motivo,'etapas',public.implantacao_etapas_de(i.empresa_id,true),
        'formulario',public.implantacao_formulario_de(i.empresa_id,true),'parada_em',i.parada_em,'avancou_em',i.avancou_em,
        'treinamento',(select jsonb_build_object('inicio',u.inicio,'fim',u.fim,'responsavel',u.responsavel,'realizada_em',u.realizada_em) from public.reunioes u where u.implantacao_id=i.empresa_id order by u.realizada_em is not null, u.inicio desc limit 1),
        'historico',coalesce((select jsonb_agg(jsonb_build_object('tipo',h.tipo,'texto',h.texto,'autor',h.autor,'em',h.em) order by h.id desc) from (select * from public.implantacao_historico x where x.empresa_id=i.empresa_id order by x.id desc limit 50) h),'[]')) order by e.nome,e.id)
      from public.implantacoes i join public.empresas e on e.id=i.empresa_id and e.tipo='cliente' and e.ativa where public.cuida_da_implantacao(i)),'[]'),
    'pessoas', case when public.gere_crms() then coalesce((select jsonb_agg(distinct a.email) from public.acessos a
      where a.ativo and (a.vale_ate is null or a.vale_ate>now()) and ((a.empresa_id is null and a.perfil in ('super','gestor_crm'))
        or (a.empresa_id=public.empresa_gestora() and a.perfil in ('admin','gestor_crm','cs','treinador','suporte')))),'[]') else '[]' end,
    'libera', public.sou_super() or public.sou_gestor()) $$;

-- 6. As fichas que já existem começam a contar agora: o que já estava resolvido não vira aviso atrasado.
update public.implantacoes i set vistas=public.implantacao_resolvidas(i.empresa_id), parada_em=case when i.parada_motivo is not null then now() end;
insert into public.implantacao_avisos(empresa_id,chave) select i.empresa_id,'grupo-'||g from public.implantacoes i cross join generate_series(2,4) g
  where not exists(select 1 from generate_series(1,(g-1)*4) x where not x=any(i.vistas));

-- 7. Quem chama, e o agendador de 5 em 5 minutos, onde existe.
revoke all on function public.implantacao_gestores(), public.implantacao_anota(text,text,text,text), public.implantacao_avisa(text,text,text,text,interval,interval), public.implantacao_confere(text), public.implantacoes_conferir(),
  public.tg_implantacao_historico(), public.agendar_treinamento(text,timestamptz,int,text), public.tg_reuniao_de_treinamento(), public.tg_reuniao_guarda() from public, anon, authenticated;
grant execute on function public.agendar_treinamento(text,timestamptz,int,text) to authenticated;
do $$ begin if exists(select 1 from pg_extension where extname='pg_cron') then
  execute $c$select cron.schedule('implantacoes-avisos','*/5 * * * *','select public.implantacoes_conferir()')$c$; end if; end $$;
