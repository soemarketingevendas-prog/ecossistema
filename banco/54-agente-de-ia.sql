-- Automações, parte 3: o agente de IA responde o lead no WhatsApp, faz as perguntas de qualificação e passa a conversa para uma pessoa. Precisa do 51.
-- Vale para teste e produção. Quem fala com o provedor de IA é o serviço do WhatsApp (supabase/functions/whatsapp); o banco decide quando a IA entra, o que ela pode gravar e quando ela para.

-- 1. O agente da empresa. Um por empresa; nasce desligado. canais vazio = todos os WhatsApp da empresa.
-- perguntas: [{pergunta, campo}]. campo é opcional: o id de um campo de texto do card, que recebe a resposta.
create table public.agentes_ia (empresa_id text primary key references public.empresas on delete cascade,
  nome text not null check (nome=trim(nome) and length(nome) between 2 and 60), saber text not null default '' check (length(saber)<=6000),
  perguntas jsonb not null default '[]' check (jsonb_typeof(perguntas)='array' and jsonb_array_length(perguntas)<=8), canais uuid[] check (canais is null or cardinality(canais)>0),
  max_conversa int not null default 10 check (max_conversa between 1 and 30), max_dia int not null default 200 check (max_dia between 1 and 5000),
  ligado boolean not null default false, check (not ligado or length(trim(saber))>=20));
create function public.tg_agente_ia() returns trigger language plpgsql set search_path='' as $$ begin
  if exists(select 1 from jsonb_array_elements(new.perguntas) q where jsonb_typeof(q)<>'object' or length(trim(coalesce(q->>'pergunta','')))not between 3 and 200
      or (q->>'campo' is not null and not exists(select 1 from public.campos c where c.id::text=q->>'campo' and c.empresa_id=new.empresa_id and c.alvo='negocio' and c.tipo='texto')))
    then raise exception 'Confira as perguntas do agente'; end if;
  if new.canais is not null and exists(select 1 from unnest(new.canais) k where not exists(select 1 from public.canais c where c.id=k and c.empresa_id=new.empresa_id)) then raise exception 'Canal de outra empresa'; end if;
  return new; end $$;
create trigger confere before insert or update on public.agentes_ia for each row execute function public.tg_agente_ia();
revoke all on function public.tg_agente_ia() from public, anon, authenticated;
alter table public.agentes_ia enable row level security;
revoke all on public.agentes_ia from public, anon, authenticated;
grant select, insert, update on public.agentes_ia to authenticated;
-- Só a direção e o gestor comercial veem e mexem, como nas outras automações.
create policy ve on public.agentes_ia for select to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy cria on public.agentes_ia for insert to authenticated with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy muda on public.agentes_ia for update to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial')) with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.agentes_ia to service_role'; end if; end $$;

-- 2. A marca "IA" na mensagem e o estado da conversa com o agente: atendendo, ou passou (com o motivo e a hora). Vazio = a IA nunca entrou.
alter table public.mensagens add column ia boolean not null default false;
create index on public.mensagens(criado_em) where ia;
create index on public.mensagens(criado_em) where direcao='entrada';
alter table public.conversas add column ia text check (ia in ('atendendo','passou')), add column ia_motivo text, add column ia_em timestamptz, add column ia_respostas jsonb not null default '{}';
create index on public.conversas(contato_id) where ia is not null;
-- Sem "security definer" de propósito, como no 05: é assim que current_user mostra que quem grava é a tela. Ninguém marca a própria mensagem como IA.
create function public.tg_mensagem_sem_ia() returns trigger language plpgsql set search_path='' as $$ begin if current_user='authenticated' then new.ia := false; end if; return new; end $$;
create trigger sem_ia before insert on public.mensagens for each row execute function public.tg_mensagem_sem_ia();
-- Pessoa escreveu pela tela: a IA para na hora e não volta nessa conversa.
-- shortcut: resposta dada direto no aplicativo do WhatsApp não para a IA (o aviso dela chega sem autor, igual ao eco das nossas mensagens); rever com o número real ligado.
create function public.tg_pessoa_escreveu() returns trigger language plpgsql security definer set search_path='' as $$ begin
  update public.conversas set ia='passou', ia_motivo='Uma pessoa da equipe assumiu a conversa', ia_em=now() where id=new.conversa_id and ia='atendendo'; return null; end $$;
create trigger pessoa_escreveu after insert on public.mensagens for each row when (new.direcao='saida' and not new.ia and new.autor is not null) execute function public.tg_pessoa_escreveu();
-- Pessoa assumiu, transferiu ou encerrou: a IA também para. O serviço e o agendador não contam como pessoa.
create function public.tg_pessoa_assumiu() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.situacao='encerrada' or (auth.uid() is not null and public.sou_servidor('whatsapp') is not true and (new.atendente is distinct from old.atendente or new.setor_id is distinct from old.setor_id)) then
    new.ia := 'passou'; new.ia_motivo := 'Uma pessoa da equipe assumiu a conversa'; new.ia_em := now(); end if;
  return new; end $$;
create trigger pessoa_assumiu before update on public.conversas for each row when (old.ia='atendendo' and new.ia='atendendo') execute function public.tg_pessoa_assumiu();
revoke all on function public.tg_mensagem_sem_ia(), public.tg_pessoa_escreveu(), public.tg_pessoa_assumiu() from public, anon, authenticated;

-- 3. A IA passa a conversa: vai para o dono do lead (ou para a fila sem atendente), com nota na conversa e no card, respostas nos campos e a tarefa "Atender".
create function public.agente_passar(p_conversa uuid, p_motivo text, p_resumo text default null) returns void language plpgsql security definer set search_path='' as $$
declare v public.conversas; a public.agentes_ia; n public.negocios; nome text; dono text; nota text; begin
  select * into v from public.conversas where id=p_conversa for update;
  if v.ia is distinct from 'atendendo' then return; end if;
  select * into a from public.agentes_ia where empresa_id=v.empresa_id;
  select k.nome into nome from public.contatos k where k.id=v.contato_id;
  select * into n from public.negocios x where x.contato_id=v.contato_id and x.situacao='aberto' order by x.criado_em desc limit 1;
  select d.e into dono from unnest(array[v.atendente,n.responsavel]) with ordinality d(e,o) where d.e is not null and public.equipe_ativa(v.empresa_id,d.e) order by d.o limit 1;
  nota := 'A IA passou a conversa. Motivo: '||p_motivo||'.'||coalesce(E'\nResumo: '||nullif(trim(p_resumo),''),'')
    ||coalesce(E'\nRespostas:'||(select string_agg(E'\n- '||(q.p->>'pergunta')||' '||(v.ia_respostas->>(q.o::text)),'' order by q.o) from jsonb_array_elements(a.perguntas) with ordinality q(p,o) where v.ia_respostas ? (q.o::text)),'');
  -- Quem espera agora é o cliente, por uma pessoa: a espera da Supervisão começa aqui, a não ser que ele tenha sumido.
  update public.conversas set ia='passou', ia_motivo=p_motivo, ia_em=now(), atendente=dono, situacao=case when dono is null then 'pendente' else 'aberta' end,
    esperando_desde=case when p_motivo='O cliente parou de responder' then esperando_desde else coalesce(esperando_desde,now()) end where id=v.id;
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao) values (v.id,'interna','texto',left(nota,4000),'interna');
  if n.id is not null then
    insert into public.negocio_historico(negocio_id,tipo,texto) values (n.id,'nota',left(nota,4000));
    update public.negocios x set campos=x.campos||coalesce((select jsonb_object_agg(d.chave, v.ia_respostas->(q.o::text)) from jsonb_array_elements(a.perguntas) with ordinality q(p,o)
      join public.campos d on d.id::text=q.p->>'campo' and d.empresa_id=v.empresa_id and d.alvo='negocio' where v.ia_respostas ? (q.o::text)),'{}') where x.id=n.id;
  end if;
  if dono is not null and not exists(select 1 from public.tarefas f where f.contato_id=v.contato_id and f.responsavel=dono and f.feita_em is null and f.titulo like 'Atender: %') then
    insert into public.tarefas(empresa_id,contato_id,negocio_id,titulo,vence_em,responsavel) values (v.empresa_id,v.contato_id,n.id,'Atender: '||nome,now()+interval '1 hour',dono); end if;
end $$;

-- A despedida fixa, quando a IA passa sem ter o que dizer (áudio, limite, falha).
create function public.agente_despedir(p_conversa uuid, p_motivo text) returns jsonb language plpgsql security definer set search_path='' as $$ declare nova uuid; begin
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao,ia) values (p_conversa,'saida','texto','Vou passar a sua conversa para uma pessoa da nossa equipe, que continua o atendimento por aqui.','na_fila',true) returning id into nova;
  perform public.agente_passar(p_conversa,p_motivo);
  return jsonb_build_object('enviar',nova); end $$;

-- 4. Chegou mensagem do cliente: a IA deve responder? Devolve vazio (não), {enviar} (despedida pronta na fila) ou o que o serviço manda ao provedor.
-- Ao provedor vão só o texto da empresa, as perguntas e a conversa. Nome, telefone, e-mail e dados do card não vão.
create function public.agente_contexto(p_mensagem uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.mensagens; v public.conversas; a public.agentes_ia; feitas int; begin
  select * into m from public.mensagens where id=p_mensagem;
  if m.id is null or m.direcao<>'entrada' then return null; end if;
  select * into v from public.conversas where id=m.conversa_id for update;
  if v.situacao='encerrada' or v.ia='passou' then return null; end if;
  select * into a from public.agentes_ia x where x.empresa_id=v.empresa_id and x.ligado and (x.canais is null or v.canal_id=any(x.canais));
  if a.empresa_id is null or public.modulo_ligado(v.empresa_id,'conversas') is not true then return null; end if;
  -- Só a última mensagem do cliente, e só se ninguém respondeu depois dela.
  if exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') and (x.criado_em,x.id)>(m.criado_em,m.id)) then return null; end if;
  if v.ia is null then
    -- A IA só entra em conversa em que nenhuma pessoa escreveu. A boas-vindas automática não conta como pessoa.
    if exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.direcao='saida' and not x.ia and not exists(select 1 from public.automacao_execucoes z where z.mensagem_id=x.id)) then return null; end if;
    update public.conversas set ia='atendendo', ia_em=now() where id=v.id;
  end if;
  select count(*) into feitas from public.mensagens x where x.conversa_id=v.id and x.ia;
  if m.tipo<>'texto' then return public.agente_despedir(v.id,'O cliente enviou áudio, imagem ou arquivo'); end if;
  if feitas>=a.max_conversa then return public.agente_despedir(v.id,'Chegou ao limite de mensagens por conversa'); end if;
  if (select count(*) from public.mensagens x join public.conversas c on c.id=x.conversa_id where c.empresa_id=v.empresa_id and x.ia
      and x.criado_em>=date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')>=a.max_dia then return public.agente_despedir(v.id,'Chegou ao limite de mensagens do dia'); end if;
  return jsonb_build_object('conversa',v.id,'ate',m.id,'agente',a.nome,'empresa',(select e.nome from public.empresas e where e.id=v.empresa_id),'saber',a.saber,'primeira',feitas=0,
    'perguntas',(select coalesce(jsonb_agg(jsonb_build_object('n',q.o,'pergunta',q.p->>'pergunta','resposta',v.ia_respostas->>(q.o::text)) order by q.o),'[]') from jsonb_array_elements(a.perguntas) with ordinality q(p,o)),
    'historico',(select coalesce(jsonb_agg(jsonb_build_object('de',case h.direcao when 'entrada' then 'cliente' else 'equipe' end,'texto',h.texto) order by h.criado_em,h.id),'[]')
      from (select x.direcao, x.texto, x.criado_em, x.id from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') order by x.criado_em desc, x.id desc limit 30) h)); end $$;

-- 5. A resposta do provedor. O banco confere tudo de novo: a IA só grava a própria mensagem, respostas das perguntas que existem e a passagem.
-- p_passar: terminou, pediu_pessoa, nao_sabe ou falhou. Texto vazio ou grande demais vira a despedida fixa.
create function public.agente_responder(p_conversa uuid, p_ate uuid, p_texto text, p_respostas jsonb default null, p_passar text default null, p_resumo text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.conversas; a public.agentes_ia; m public.mensagens; t text := nullif(trim(p_texto),''); nova uuid;
  por text := case p_passar when 'terminou' then 'Terminou as perguntas' when 'pediu_pessoa' then 'O cliente pediu para falar com uma pessoa' when 'nao_sabe' then 'A IA não soube responder' when 'falhou' then 'A IA não conseguiu responder' end; begin
  select * into v from public.conversas where id=p_conversa for update;
  if v.ia is distinct from 'atendendo' or v.situacao='encerrada' then return null; end if;
  select * into m from public.mensagens x where x.id=p_ate and x.conversa_id=v.id and x.direcao='entrada';
  -- O cliente escreveu de novo, ou alguém já respondeu: esta resposta ficou velha.
  if m.id is null or exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') and (x.criado_em,x.id)>(m.criado_em,m.id)) then return null; end if;
  select * into a from public.agentes_ia where empresa_id=v.empresa_id;
  if t is null or length(t)>1500 then t := 'Vou passar a sua conversa para uma pessoa da nossa equipe, que continua o atendimento por aqui.'; por := coalesce(por,'A IA não conseguiu responder'); end if;
  if jsonb_typeof(p_respostas)='object' then
    update public.conversas set ia_respostas=ia_respostas||coalesce((select jsonb_object_agg(r.key, left(trim(r.value #>> '{}'),300)) from jsonb_each(p_respostas) r
      where r.key ~ '^[1-8]$' and r.key::int<=jsonb_array_length(a.perguntas) and jsonb_typeof(r.value)='string' and trim(r.value #>> '{}')<>''),'{}') where id=v.id; end if;
  -- O cliente sempre sabe que fala com uma IA: a apresentação é do banco, não do provedor.
  if not exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.ia) then t := 'Olá! Você está falando com '||a.nome||', um atendimento virtual.'||E'\n\n'||t; end if;
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao,ia) values (v.id,'saida','texto',t,'na_fila',true) returning id into nova;
  if por is not null then perform public.agente_passar(v.id,por,left(p_resumo,600)); end if;
  return jsonb_build_object('enviar',nova); end $$;

-- 6. A reserva de cada minuto: passa adiante a conversa parada há 30 minutos e devolve as mensagens que ficaram sem resposta da IA.
create function public.agente_pendentes() returns setof uuid language plpgsql security definer set search_path='' as $$ declare r record; begin
  for r in select c.id, (select x.direcao from public.mensagens x where x.conversa_id=c.id and x.direcao in ('entrada','saida') order by x.criado_em desc, x.id desc limit 1) ultima
    from public.conversas c where c.ia='atendendo' and c.situacao<>'encerrada' and c.ia_em<now()-interval '30 minutes'
      and not exists(select 1 from public.mensagens x where x.conversa_id=c.id and x.direcao in ('entrada','saida') and x.criado_em>now()-interval '30 minutes') loop
    perform public.agente_passar(r.id, case when r.ultima='entrada' then 'A IA não respondeu a tempo' else 'O cliente parou de responder' end);
  end loop;
  return query select m.id from public.mensagens m join public.conversas v on v.id=m.conversa_id
      join public.agentes_ia a on a.empresa_id=v.empresa_id and a.ligado and (a.canais is null or v.canal_id=any(a.canais))
    where m.direcao='entrada' and m.criado_em between now()-interval '30 minutes' and now()-interval '45 seconds' and v.situacao<>'encerrada' and v.ia is distinct from 'passou'
      and not exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') and (x.criado_em,x.id)>(m.criado_em,m.id))
      and (v.ia='atendendo' or not exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.direcao='saida' and not x.ia and not exists(select 1 from public.automacao_execucoes z where z.mensagem_id=x.id)))
    order by m.criado_em, m.id limit 10; end $$;

-- 7. A porta do serviço para o agente. Só a conta técnica do WhatsApp entra.
create function public.servidor_agente(p_acao text, p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$ begin
  if public.sou_servidor('whatsapp') is not true then raise exception 'Sem permissão'; end if;
  case p_acao
    when 'contexto' then return public.agente_contexto((p->>'p_mensagem')::uuid);
    when 'responder' then return public.agente_responder((p->>'p_conversa')::uuid,(p->>'p_ate')::uuid,p->>'p_texto',p->'p_respostas',p->>'p_passar',p->>'p_resumo');
    when 'pendentes' then return (select coalesce(jsonb_agg(x),'[]') from public.agente_pendentes() x);
    else raise exception 'Ação desconhecida'; end case; end $$;
revoke all on function public.agente_passar(uuid,text,text), public.agente_despedir(uuid,text), public.agente_contexto(uuid), public.agente_responder(uuid,uuid,text,jsonb,text,text),
  public.agente_pendentes(), public.servidor_agente(text,jsonb) from public, anon, authenticated;
grant execute on function public.servidor_agente(text,jsonb) to authenticated;

-- 8. A fila do serviço passa a levar também as mensagens da IA que não saíram na hora.
create or replace function public.automacoes_fila() returns setof uuid language plpgsql stable security definer set search_path='' as $$ begin
  if public.sou_servidor('whatsapp') is not true then raise exception 'Sem permissão'; end if;
  return query select m.id from public.mensagens m where m.direcao='saida' and m.situacao='na_fila' and m.reservada_em is null and m.id_externo is null and m.criado_em>now()-interval '1 day'
    and (m.ia or exists(select 1 from public.automacao_execucoes x where x.mensagem_id=m.id)) order by m.criado_em, m.id limit 20; end $$;

-- 9. "Lead sem primeiro contato" (arquivo 51) espera a IA: a mesma passada, que não conta a nota da IA como primeiro contato.
create or replace function public.automacoes_do_tempo() returns integer language plpgsql security definer set search_path='' as $$
declare t public.automacoes_tempo; aqui timestamp := now() at time zone 'America/Sao_Paulo'; r record; novo text; x uuid; lim int; feitos integer := 0; begin
  for t in select * from public.automacoes_tempo z where (z.sem_contato or z.sem_resposta) and public.modulo_ligado(z.empresa_id,'conversas') loop
    continue when not (extract(dow from aqui)::smallint=any(t.dias) and aqui::time>=t.abre and aqui::time<t.fecha);

    -- Lead novo sem primeiro contato: o card ainda está com quem recebeu e ninguém escreveu, ligou, anotou, moveu o card nem concluiu tarefa.
    if t.sem_contato then for r in
      select e.campanha_id, e.negocio_id, e.contato_id, e.nome, n.responsavel dono from public.captacao_envios e join public.negocios n on n.id=e.negocio_id
      where e.empresa_id=t.empresa_id and e.gerou_card and e.criado_em>t.sem_contato_desde and e.criado_em>now()-interval '7 days'
        and n.situacao='aberto' and n.responsavel is not null and n.responsavel=lower(e.responsavel)
        and not exists(select 1 from public.automacao_tempo_execucoes h where h.negocio_id=n.id and h.regra='sem_contato')
        -- Enquanto a IA atende, o lead não sai de ninguém; depois, o tempo conta de quando ela passou a conversa.
        and not exists(select 1 from public.conversas c where c.contato_id=e.contato_id and c.ia='atendendo')
        and public.minutos_uteis(t.dias,t.abre,t.fecha,greatest(e.criado_em,coalesce((select max(c.ia_em) from public.conversas c where c.contato_id=e.contato_id and c.ia='passou'),e.criado_em)),now())>=t.sem_contato_min
        and not exists(select 1 from public.mensagens m join public.conversas c on c.id=m.conversa_id where c.contato_id=e.contato_id and m.direcao='saida' and m.autor is not null and m.criado_em>e.criado_em
          and not exists(select 1 from public.automacao_execucoes a where a.mensagem_id=m.id))
        and not exists(select 1 from public.ligacoes l where l.contato_id=e.contato_id and l.direcao='saida' and l.inicio>e.criado_em)
        and not exists(select 1 from public.negocio_historico h where h.negocio_id=n.id and h.criado_em>e.criado_em and h.texto not like 'A IA passou a conversa.%')
        and not exists(select 1 from public.tarefas f where f.contato_id=e.contato_id and f.feita_em>e.criado_em)
      order by e.criado_em
    loop begin
      -- A mesma trava do rodízio: não disputa a vez com um lead que chega agora.
      perform pg_advisory_xact_lock(hashtextextended('fila'||r.campanha_id::text,0));
      select q.email into novo from public.campanha_fila q where q.campanha_id=r.campanha_id and not q.pausada and q.email<>r.dono and public.pode_atender(t.empresa_id,q.email) order by q.recebeu_em nulls first, q.ordem limit 1;
      insert into public.automacao_tempo_execucoes(empresa_id,regra,contato,negocio_id,de,para,motivo) values (t.empresa_id,'sem_contato',r.nome,r.negocio_id,r.dono,novo,case when novo is null then 'Não há outro vendedor na fila da campanha' end)
        on conflict do nothing returning id into x;
      continue when x is null;
      feitos := feitos+1;
      continue when novo is null;
      update public.negocios set responsavel=novo where id=r.negocio_id;
      update public.contatos set responsavel=novo where id=r.contato_id and responsavel=r.dono;
      update public.campanha_fila set recebeu_em=clock_timestamp(), recebidos=recebidos+1 where campanha_id=r.campanha_id and email=novo;
      update public.conversas set atendente=novo where contato_id=r.contato_id and situacao<>'encerrada' and atendente=r.dono;
      insert into public.negocio_historico(negocio_id,tipo,texto) values (r.negocio_id,'nota','Passou de '||r.dono||' para '||novo||': sem primeiro contato em '||t.sem_contato_min||' minutos do horário de atendimento');
      update public.tarefas set responsavel=novo, vence_em=now()+interval '1 hour' where negocio_id=r.negocio_id and responsavel=r.dono and feita_em is null and parte_id is null and titulo like 'Atender: %';
      if not found then insert into public.tarefas(empresa_id,contato_id,negocio_id,titulo,vence_em,responsavel) values (t.empresa_id,r.contato_id,r.negocio_id,'Atender: '||r.nome,now()+interval '1 hour',novo); end if;
      -- O aviso de quem perdeu não leva o contato nem o card: eles já não são dessa pessoa.
      if public.pode_atender(t.empresa_id,r.dono) then insert into public.tarefas(empresa_id,titulo,vence_em,responsavel) values (t.empresa_id,'Aviso: o lead '||r.nome||' passou para '||novo||' por falta de primeiro contato',now(),r.dono); end if;
    exception when others then raise warning 'lead sem contato, card %: %', r.negocio_id, sqlerrm; end; end loop; end if;

    -- Cliente esperando acima do limite da Supervisão: tarefa para o atendente e aviso para cada gestor comercial. Uma vez por espera.
    if t.sem_resposta then
      lim := coalesce((select l.espera_min from public.conversas_limites l where l.empresa_id=t.empresa_id),15);
      for r in
        select c.id, c.contato_id, c.esperando_desde, k.nome, case when public.pode_atender(t.empresa_id,c.atendente) then c.atendente end atendente
        from public.conversas c join public.contatos k on k.id=c.contato_id
        where c.empresa_id=t.empresa_id and c.situacao<>'encerrada' and c.esperando_desde>t.sem_resposta_desde and c.esperando_desde>now()-interval '7 days'
          and public.minutos_uteis(t.dias,t.abre,t.fecha,c.esperando_desde,now())>lim
          and not exists(select 1 from public.automacao_tempo_execucoes h where h.conversa_id=c.id and h.esperando_desde=c.esperando_desde and h.regra='sem_resposta')
        order by c.esperando_desde
      loop begin
        insert into public.automacao_tempo_execucoes(empresa_id,regra,contato,conversa_id,esperando_desde,para,motivo) values (t.empresa_id,'sem_resposta',r.nome,r.id,r.esperando_desde,r.atendente,
          case when not exists(select 1 from public.acessos a where a.empresa_id=t.empresa_id and a.perfil='gestor_comercial' and a.ativo and (a.vale_ate is null or a.vale_ate>now())) then 'Sem gestor comercial para avisar' end)
          on conflict do nothing returning id into x;
        continue when x is null;
        feitos := feitos+1;
        if r.atendente is not null then insert into public.tarefas(empresa_id,contato_id,titulo,vence_em,responsavel) values (t.empresa_id,r.contato_id,'Responder: '||r.nome,now(),r.atendente); end if;
        insert into public.tarefas(empresa_id,contato_id,titulo,vence_em,responsavel)
          select distinct t.empresa_id,r.contato_id,'Cliente esperando resposta: '||r.nome||coalesce(' (com '||r.atendente||')',' (sem atendente)'),now(),a.email from public.acessos a
          where a.empresa_id=t.empresa_id and a.perfil='gestor_comercial' and a.ativo and (a.vale_ate is null or a.vale_ate>now()) and a.email is distinct from r.atendente;
      exception when others then raise warning 'cliente esperando, conversa %: %', r.id, sqlerrm; end; end loop; end if;
  end loop;
  return feitos; end $$;
