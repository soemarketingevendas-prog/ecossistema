-- O agente de IA não responde quem pediu para sair: passa a conversa para uma pessoa, sem escrever nada ao cliente. Precisa do 54 e do 56.
-- Vale para teste e produção. São as duas funções do 54 com uma regra a mais em cada uma.

create or replace function public.agente_contexto(p_mensagem uuid) returns jsonb language plpgsql security definer set search_path='' as $$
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
  if public.descadastrado(v.contato_id,'whatsapp') then perform public.agente_passar(v.id,'O cliente pediu para não receber mensagens'); return null; end if;
  select count(*) into feitas from public.mensagens x where x.conversa_id=v.id and x.ia;
  if m.tipo<>'texto' then return public.agente_despedir(v.id,'O cliente enviou áudio, imagem ou arquivo'); end if;
  if feitas>=a.max_conversa then return public.agente_despedir(v.id,'Chegou ao limite de mensagens por conversa'); end if;
  if (select count(*) from public.mensagens x join public.conversas c on c.id=x.conversa_id where c.empresa_id=v.empresa_id and x.ia
      and x.criado_em>=date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')>=a.max_dia then return public.agente_despedir(v.id,'Chegou ao limite de mensagens do dia'); end if;
  return jsonb_build_object('conversa',v.id,'ate',m.id,'agente',a.nome,'empresa',(select e.nome from public.empresas e where e.id=v.empresa_id),'saber',a.saber,'primeira',feitas=0,
    'perguntas',(select coalesce(jsonb_agg(jsonb_build_object('n',q.o,'pergunta',q.p->>'pergunta','resposta',v.ia_respostas->>(q.o::text)) order by q.o),'[]') from jsonb_array_elements(a.perguntas) with ordinality q(p,o)),
    'historico',(select coalesce(jsonb_agg(jsonb_build_object('de',case h.direcao when 'entrada' then 'cliente' else 'equipe' end,'texto',h.texto) order by h.criado_em,h.id),'[]')
      from (select x.direcao, x.texto, x.criado_em, x.id from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') order by x.criado_em desc, x.id desc limit 30) h)); end $$;

create or replace function public.agente_responder(p_conversa uuid, p_ate uuid, p_texto text, p_respostas jsonb default null, p_passar text default null, p_resumo text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v public.conversas; a public.agentes_ia; m public.mensagens; t text := nullif(trim(p_texto),''); nova uuid;
  por text := case p_passar when 'terminou' then 'Terminou as perguntas' when 'pediu_pessoa' then 'O cliente pediu para falar com uma pessoa' when 'nao_sabe' then 'A IA não soube responder' when 'falhou' then 'A IA não conseguiu responder' end; begin
  select * into v from public.conversas where id=p_conversa for update;
  if v.ia is distinct from 'atendendo' or v.situacao='encerrada' then return null; end if;
  select * into m from public.mensagens x where x.id=p_ate and x.conversa_id=v.id and x.direcao='entrada';
  -- O cliente escreveu de novo, ou alguém já respondeu: esta resposta ficou velha.
  if m.id is null or exists(select 1 from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') and (x.criado_em,x.id)>(m.criado_em,m.id)) then return null; end if;
  -- Pediu para sair por outro caminho enquanto o provedor respondia.
  if public.descadastrado(v.contato_id,'whatsapp') then perform public.agente_passar(v.id,'O cliente pediu para não receber mensagens'); return null; end if;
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
