-- Limites de consumo: o plano traz o limite de mensagens e de IA, o sistema conta o que cada empresa usa no mês, avisa e para o que é automático. Precisa do 57.
-- Vale para teste e produção. Pessoas nunca são barradas: só as boas-vindas automáticas e o agente de IA param.

-- 1. O limite padrão fica no plano. Vazio = sem limite. A cota da empresa (56), quando existe, vale no lugar.
alter table public.planos add column max_mensagens bigint check (max_mensagens>0), add column max_tokens_ia bigint check (max_tokens_ia>0);
create function public.limite_de(p_empresa text, p_recurso text) returns bigint language sql stable security definer set search_path='' as $$
  select coalesce((select c.limite from public.cotas c where c.empresa_id=p_empresa and c.recurso=p_recurso),
    (select case p_recurso when 'mensagens' then k.max_mensagens when 'tokens_ia' then k.max_tokens_ia end from public.licencas l join public.planos k on k.id=l.plano_id where l.empresa_id=p_empresa)) $$;
create function public.usado_no_mes(p_empresa text, p_recurso text) returns bigint language sql stable security definer set search_path='' as $$
  select coalesce((select u.usado from public.consumos u where u.empresa_id=p_empresa and u.recurso=p_recurso and u.mes=date_trunc('month',public.hoje_sp())::date),0) $$;
create function public.limite_acabou(p_empresa text, p_recurso text) returns boolean language sql stable security definer set search_path='' as
$$ select coalesce(public.usado_no_mes(p_empresa,p_recurso)>=public.limite_de(p_empresa,p_recurso),false) $$;

-- 2. Soma sempre, mesmo além do limite: é o registro do que saiu. Ao cruzar 80% e ao acabar, avisa a direção da empresa e quem administra os CRMs.
create function public.somar_consumo(p_empresa text, p_recurso text, p_quantidade bigint) returns void language plpgsql security definer set search_path='' as $$
declare depois bigint; antes bigint; teto bigint; g text; titulo text; begin
  if p_empresa is null or p_quantidade is null or p_quantidade<=0 then return; end if;
  insert into public.consumos as u (empresa_id,recurso,mes,usado) values (p_empresa,p_recurso,date_trunc('month',public.hoje_sp())::date,p_quantidade)
    on conflict (empresa_id,recurso,mes) do update set usado=u.usado+excluded.usado returning usado into depois;
  antes := depois-p_quantidade; teto := public.limite_de(p_empresa,p_recurso);
  if teto is null or teto=0 then return; end if;
  if antes<teto and depois>=teto then titulo := ' chegou ao limite de '||case p_recurso when 'tokens_ia' then 'uso de IA do plano neste mês. O agente de IA fica parado' else 'mensagens do plano neste mês. As boas-vindas automáticas e o agente de IA ficam parados' end||' até o mês que vem';
  elsif antes*5<teto*4 and depois*5>=teto*4 then titulo := ' já usou 80% do limite de '||case p_recurso when 'tokens_ia' then 'uso de IA' else 'mensagens' end||' do plano neste mês';
  else return; end if;
  -- O aviso nunca desfaz a contagem.
  begin
    select 'Aviso: '||e.nome||titulo into titulo from public.empresas e where e.id=p_empresa; g := public.empresa_gestora();
    insert into public.tarefas(empresa_id,titulo,vence_em,responsavel)
      select distinct p_empresa,titulo,now(),a.email from public.acessos a where a.empresa_id=p_empresa and a.perfil='admin' and a.ativo and (a.vale_ate is null or a.vale_ate>now());
    if g is not null and g<>p_empresa then insert into public.tarefas(empresa_id,titulo,vence_em,responsavel)
      select distinct g,titulo,now(),a.email from public.acessos a where a.empresa_id=g and a.perfil in ('admin','gestor_crm') and a.ativo and (a.vale_ate is null or a.vale_ate>now()); end if;
  exception when others then raise warning 'aviso de consumo, empresa %: %', p_empresa, sqlerrm; end; end $$;

-- 3. Cada mensagem que sai pelo sistema conta uma vez: quando deixa a fila. A enviada pelo aparelho, fora do sistema, não conta.
create function public.tg_conta_mensagem() returns trigger language plpgsql security definer set search_path='' as $$ begin
  begin perform public.somar_consumo((select c.empresa_id from public.conversas c where c.id=new.conversa_id),'mensagens',1);
  exception when others then raise warning 'consumo da mensagem %: %', new.id, sqlerrm; end;
  return null; end $$;
create trigger conta_mensagem after update of situacao on public.mensagens for each row
  when (old.situacao='na_fila' and new.situacao in ('enviada','entregue','lida') and new.direcao='saida') execute function public.tg_conta_mensagem();

-- 4. Sem limite, a mensagem automática não sai. O motivo fica no histórico da automação, como no descadastro (56).
create function public.tg_respeita_limite() returns trigger language plpgsql security definer set search_path='' as $$ declare v uuid; begin
  if new.mensagem_id is null or not public.limite_acabou(new.empresa_id,'mensagens') then return new; end if;
  delete from public.mensagens where id=new.mensagem_id returning conversa_id into v;
  delete from public.conversas c where c.id=v and c.criado_em=now() and not exists(select 1 from public.mensagens m where m.conversa_id=c.id);
  new.mensagem_id := null; new.motivo := 'O limite de mensagens do plano acabou neste mês'; return new; end $$;
create trigger respeita_limite before insert on public.automacao_execucoes for each row when (new.mensagem_id is not null) execute function public.tg_respeita_limite();

-- 5. O agente de IA: a função do 57 com uma regra a mais, e a porta passa a somar o uso que o provedor informa.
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
  -- O limite do plano acabou: a IA sai. Se ainda não falou com o cliente, sai sem escrever nada.
  if public.limite_acabou(v.empresa_id,'tokens_ia') or public.limite_acabou(v.empresa_id,'mensagens') then
    if feitas=0 then perform public.agente_passar(v.id,'Limite do plano'); return null; end if;
    return public.agente_despedir(v.id,'Limite do plano'); end if;
  if m.tipo<>'texto' then return public.agente_despedir(v.id,'O cliente enviou áudio, imagem ou arquivo'); end if;
  if feitas>=a.max_conversa then return public.agente_despedir(v.id,'Chegou ao limite de mensagens por conversa'); end if;
  if (select count(*) from public.mensagens x join public.conversas c on c.id=x.conversa_id where c.empresa_id=v.empresa_id and x.ia
      and x.criado_em>=date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')>=a.max_dia then return public.agente_despedir(v.id,'Chegou ao limite de mensagens do dia'); end if;
  return jsonb_build_object('conversa',v.id,'ate',m.id,'agente',a.nome,'empresa',(select e.nome from public.empresas e where e.id=v.empresa_id),'saber',a.saber,'primeira',feitas=0,
    'perguntas',(select coalesce(jsonb_agg(jsonb_build_object('n',q.o,'pergunta',q.p->>'pergunta','resposta',v.ia_respostas->>(q.o::text)) order by q.o),'[]') from jsonb_array_elements(a.perguntas) with ordinality q(p,o)),
    'historico',(select coalesce(jsonb_agg(jsonb_build_object('de',case h.direcao when 'entrada' then 'cliente' else 'equipe' end,'texto',h.texto) order by h.criado_em,h.id),'[]')
      from (select x.direcao, x.texto, x.criado_em, x.id from public.mensagens x where x.conversa_id=v.id and x.direcao in ('entrada','saida') order by x.criado_em desc, x.id desc limit 30) h)); end $$;
create or replace function public.servidor_agente(p_acao text, p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$ begin
  if public.sou_servidor('whatsapp') is not true then raise exception 'Sem permissão'; end if;
  case p_acao
    when 'contexto' then return public.agente_contexto((p->>'p_mensagem')::uuid);
    when 'responder' then
      -- O uso conta mesmo que a resposta chegue tarde: o provedor já cobrou.
      if p->>'p_tokens' ~ '^[0-9]{1,9}$' then perform public.somar_consumo((select c.empresa_id from public.conversas c where c.id=(p->>'p_conversa')::uuid),'tokens_ia',(p->>'p_tokens')::bigint); end if;
      return public.agente_responder((p->>'p_conversa')::uuid,(p->>'p_ate')::uuid,p->>'p_texto',p->'p_respostas',p->>'p_passar',p->>'p_resumo');
    when 'pendentes' then return (select coalesce(jsonb_agg(x),'[]') from public.agente_pendentes() x);
    else raise exception 'Ação desconhecida'; end case; end $$;

-- 6. As funções do 56 passam a olhar também o limite do plano.
create or replace function public.cotas_da(p_empresa text) returns table(recurso text, limite bigint, usado bigint) language plpgsql stable security definer set search_path='' as $$ begin
  if (public.gere_crms() or public.pode(p_empresa,'admin')) is not true then raise exception 'Sem permissão'; end if;
  return query select r.nome, public.limite_de(p_empresa,r.nome), public.usado_no_mes(p_empresa,r.nome) from unnest(array['mensagens','disparos','tokens_ia']) with ordinality r(nome,ordem) order by r.ordem; end $$;
create or replace function public.consumir_cota(p_empresa text, p_recurso text, p_quantidade bigint) returns boolean language plpgsql security definer set search_path='' as $$ declare teto bigint; begin
  if p_quantidade is null or p_quantidade<=0 then raise exception 'Quantidade inválida'; end if;
  teto := public.limite_de(p_empresa,p_recurso);
  if p_quantidade>teto then return false; end if;
  insert into public.consumos as u (empresa_id,recurso,mes,usado) values (p_empresa,p_recurso,date_trunc('month',public.hoje_sp())::date,p_quantidade)
    on conflict (empresa_id,recurso,mes) do update set usado=u.usado+excluded.usado where teto is null or u.usado+excluded.usado<=teto;
  return found; end $$;

-- 7. O painel de clientes: consumo do mês, limite que vale e a exceção de cada empresa. Sem preço.
create function public.consumo_dos_crms() returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.gere_crms() is not true then raise exception 'Sem permissão'; end if;
  return coalesce((select jsonb_object_agg(e.id, (select jsonb_object_agg(r, jsonb_build_object('usado',public.usado_no_mes(e.id,r),'limite',public.limite_de(e.id,r),
      'cota',(select c.limite from public.cotas c where c.empresa_id=e.id and c.recurso=r))) from unnest(array['mensagens','tokens_ia']) r))
    from public.empresas e where e.tipo<>'padrao'),'{}'); end $$;
create or replace function public.salvar_plano(p jsonb) returns void language plpgsql security definer set search_path='' as $$ declare ms text[] := array(select jsonb_array_elements_text(p->'modulos')); begin
  if not public.ve_valores() then raise exception 'Sem permissão'; end if; perform public.conferir_modulos(ms,'');
  if p->>'id' is null then insert into public.planos(nome,mensalidade,setup,max_usuarios,max_canais,max_mensagens,max_tokens_ia,modulos,ativo,alterado_por)
    values (trim(p->>'nome'),(p->>'mensalidade')::numeric,(p->>'setup')::numeric,(p->>'max_usuarios')::int,(p->>'max_canais')::int,(p->>'max_mensagens')::bigint,(p->>'max_tokens_ia')::bigint,ms,coalesce((p->>'ativo')::boolean,true),public.meu_email());
  else update public.planos set nome=trim(p->>'nome'),mensalidade=(p->>'mensalidade')::numeric,setup=(p->>'setup')::numeric,max_usuarios=(p->>'max_usuarios')::int,max_canais=(p->>'max_canais')::int,
      max_mensagens=(p->>'max_mensagens')::bigint,max_tokens_ia=(p->>'max_tokens_ia')::bigint,modulos=ms,
      ativo=coalesce((p->>'ativo')::boolean,true),alterado_por=public.meu_email(),alterado_em=now() where id=(p->>'id')::uuid; if not found then raise exception 'Plano não encontrado'; end if; end if; end $$;

-- 8. Quem chama.
revoke all on function public.limite_de(text,text), public.usado_no_mes(text,text), public.limite_acabou(text,text), public.somar_consumo(text,text,bigint), public.tg_conta_mensagem(), public.tg_respeita_limite(),
  public.consumo_dos_crms() from public, anon, authenticated;
grant execute on function public.consumo_dos_crms() to authenticated;
