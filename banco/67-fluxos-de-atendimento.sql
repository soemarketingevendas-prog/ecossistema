-- Fluxos de atendimento: a automação diz quando, o fluxo diz o que acontece na conversa. Precisa do 63.
-- Vale para teste e produção. Nada começa sozinho: só com uma automação ligada que aponte para o fluxo.

-- 1. O fluxo. passos: [{id, tipo, texto, opcoes:[{texto,vai}], etiqueta, etapa, vai}]. O primeiro da lista é o começo; "vai" vazio = passa para uma pessoa.
create table public.fluxos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  nome text not null check (nome=trim(nome) and length(nome) between 2 and 60), passos jsonb not null, criado_em timestamptz not null default now(), unique (empresa_id, nome), unique (id, empresa_id));
alter table public.fluxos enable row level security;
revoke all on public.fluxos from public, anon, authenticated;
grant select, insert, update, delete on public.fluxos to authenticated;
create policy ve on public.fluxos for select to authenticated using (public.cuida_das_automacoes(empresa_id));
create policy cria on public.fluxos for insert to authenticated with check (public.cuida_das_automacoes(empresa_id));
create policy muda on public.fluxos for update to authenticated using (public.cuida_das_automacoes(empresa_id)) with check (public.cuida_das_automacoes(empresa_id));
create policy tira on public.fluxos for delete to authenticated using (public.cuida_das_automacoes(empresa_id));

create function public.fluxo_passo(p_passos jsonb, p_id text) returns jsonb language sql immutable set search_path='' as
$$ select p from jsonb_array_elements(p_passos) p where p->>'id'=p_id limit 1 $$;

-- As mesmas regras de faltaNoFluxo(), em src/modulos/crm/regras/fluxos.ts.
create function public.tg_fluxo() returns trigger language plpgsql security definer set search_path='' as $$ declare p jsonb; o jsonb; c jsonb; total int; n int; begin
  if tg_op='UPDATE' and new.empresa_id<>old.empresa_id then raise exception 'O fluxo não troca de empresa'; end if;
  if jsonb_typeof(new.passos) is distinct from 'array' or octet_length(new.passos::text)>60000 then raise exception 'Confira os passos do fluxo'; end if;
  total := jsonb_array_length(new.passos);
  if total not between 1 and 30 then raise exception 'O fluxo precisa de 1 a 30 passos'; end if;
  if (select count(distinct x->>'id') from jsonb_array_elements(new.passos) x where x->>'id' ~ '^[A-Za-z0-9-]{1,40}$')<>total then raise exception 'Confira os passos do fluxo'; end if;
  for p in select x from jsonb_array_elements(new.passos) x loop
    if (p->>'tipo' in ('mensagem','pergunta','etiqueta','etapa','ia','pessoa')) is not true then raise exception 'Passo desconhecido no fluxo'; end if;
    if p->>'tipo' in ('mensagem','pergunta') and length(trim(coalesce(p->>'texto',''))) not between 1 and 1000 then raise exception 'Escreva o texto de todas as mensagens, com até 1000 letras'; end if;
    if p->>'vai' is not null and public.fluxo_passo(new.passos,p->>'vai') is null then raise exception 'Um caminho do fluxo leva a um passo que não existe'; end if;
    if p->>'tipo'='pergunta' then
      if jsonb_typeof(p->'opcoes') is distinct from 'array' or jsonb_array_length(p->'opcoes') not between 2 and 9 then raise exception 'Cada pergunta precisa de 2 a 9 opções'; end if;
      for o in select x from jsonb_array_elements(p->'opcoes') x loop
        if length(trim(coalesce(o->>'texto',''))) not between 1 and 60 then raise exception 'Escreva todas as opções, com até 60 letras'; end if;
        if o->>'vai' is not null and public.fluxo_passo(new.passos,o->>'vai') is null then raise exception 'Um caminho do fluxo leva a um passo que não existe'; end if; end loop;
      if (select count(distinct lower(trim(x->>'texto'))) from jsonb_array_elements(p->'opcoes') x)<jsonb_array_length(p->'opcoes') then raise exception 'Há opções repetidas na mesma pergunta'; end if;
    end if;
    if p->>'tipo'='etiqueta' and not exists(select 1 from public.etiquetas t where t.id::text=p->>'etiqueta' and t.empresa_id=new.empresa_id) then raise exception 'Escolha a etiqueta do passo'; end if;
    if p->>'tipo'='etapa' and not exists(select 1 from public.funil_etapas e join public.funis f on f.id=e.funil_id where e.id::text=p->>'etapa' and f.empresa_id=new.empresa_id and e.tipo='aberta' and not e.automatica and not e.exige_data)
      then raise exception 'Escolha uma etapa aberta do funil'; end if;
    -- Segue o caminho até alguém precisar responder. Sem pergunta no meio, uma volta mandaria mensagens sem parar.
    c := p; n := 0;
    while c->>'tipo' not in ('pergunta','pessoa') and c->>'vai' is not null loop
      n := n+1; if n>total then raise exception 'O fluxo dá voltas sem perguntar nada ao cliente'; end if;
      c := public.fluxo_passo(new.passos,c->>'vai');
      if p->>'tipo'='ia' and c->>'tipo' not in ('etiqueta','etapa','pessoa') then raise exception 'Depois da IA só cabem etiqueta, etapa ou pessoa'; end if; end loop;
  end loop;
  return new; end $$;
create trigger confere before insert or update on public.fluxos for each row execute function public.tg_fluxo();

-- 2. A automação ganha um segundo gatilho e pode começar um fluxo no lugar de enviar um texto.
alter table public.automacoes drop constraint automacoes_tipo_check, alter column texto drop not null, add column fluxo_id uuid,
  add constraint automacoes_tipo_check check (tipo in ('boas_vindas','primeira_mensagem')),
  add constraint texto_ou_fluxo check ((texto is null)<>(fluxo_id is null)), add constraint conversa_pede_fluxo check (tipo='boas_vindas' or fluxo_id is not null),
  add foreign key (fluxo_id, empresa_id) references public.fluxos(id, empresa_id);
create index on public.automacoes(fluxo_id);

-- 3. Em que passo cada conversa está. A linha some quando o fluxo acaba. Ninguém lê direto.
create table public.fluxo_conversas (conversa_id uuid primary key references public.conversas on delete cascade, fluxo_id uuid not null references public.fluxos on delete cascade,
  automacao_id uuid not null references public.automacoes on delete cascade, passo text, tentativas int not null default 0, escolhas text not null default '', desde timestamptz not null default now());
create index on public.fluxo_conversas(fluxo_id); create index on public.fluxo_conversas(automacao_id);
alter table public.fluxo_conversas enable row level security;
revoke all on public.fluxo_conversas from public, anon, authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.fluxos, public.fluxo_conversas to service_role'; end if; end $$;

-- 4. Uma mensagem do fluxo entra na fila pelo histórico das automações: é lá que valem o descadastro (56) e o limite do plano (59). Falso = não saiu, e a conversa já foi para uma pessoa.
create function public.fluxo_dizer(p_conversa uuid, p_texto text) returns boolean language plpgsql security definer set search_path='' as $$
declare v public.conversas; k public.contatos; a uuid; m uuid; por text; begin
  select * into v from public.conversas where id=p_conversa; select * into k from public.contatos where id=v.contato_id;
  select automacao_id into a from public.fluxo_conversas where conversa_id=v.id;
  -- clock_timestamp: duas mensagens do mesmo passo saem na ordem em que foram escritas.
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao,criado_em) values (v.id,'saida','texto',replace(p_texto,'{nome}',split_part(trim(k.nome),' ',1)),'na_fila',clock_timestamp()) returning id into m;
  insert into public.automacao_execucoes(automacao_id,empresa_id,contato_id,contato,mensagem_id) values (a,v.empresa_id,k.id,k.nome,m) returning mensagem_id, motivo into m, por;
  if m is null then perform public.agente_passar(v.id,por); return false; end if;
  return true; end $$;

create function public.fluxo_opcoes(p_passo jsonb) returns text language sql immutable set search_path='' as
$$ select string_agg(E'\n'||o||' - '||trim(x->>'texto'),'' order by o) from jsonb_array_elements(p_passo->'opcoes') with ordinality t(x,o) $$;

-- 5. Anda do passo pedido até alguém precisar responder. p_calado: depois da IA, quando só cabem etiqueta e etapa.
create function public.fluxo_andar(p_conversa uuid, p_passo text, p_calado boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare v public.conversas; s public.fluxo_conversas; f public.fluxos; p jsonb; begin
  select * into v from public.conversas where id=p_conversa; select * into s from public.fluxo_conversas where conversa_id=v.id; select * into f from public.fluxos where id=s.fluxo_id;
  if f.id is null then return; end if;
  p := public.fluxo_passo(f.passos,p_passo);
  for i in 1..40 loop
    exit when p is null or p->>'tipo'='pessoa' or (p_calado and p->>'tipo' not in ('etiqueta','etapa'));
    case p->>'tipo'
      when 'mensagem' then if not public.fluxo_dizer(v.id,p->>'texto') then return; end if;
      when 'pergunta' then
        update public.fluxo_conversas set passo=p->>'id', tentativas=0 where conversa_id=v.id;
        perform public.fluxo_dizer(v.id,(p->>'texto')||E'\n'||public.fluxo_opcoes(p)); return;
      when 'ia' then
        if not exists(select 1 from public.agentes_ia a where a.empresa_id=v.empresa_id and a.ligado and (a.canais is null or v.canal_id=any(a.canais))) then
          perform public.agente_passar(v.id,'O agente de IA está desligado',nullif(s.escolhas,'')); return; end if;
        update public.fluxo_conversas set passo=p->>'id' where conversa_id=v.id; return;
      else
        -- Etiqueta ou etapa apagada depois de desenhar o fluxo, ou card que não aceita a mudança: o atendimento segue.
        begin
          if p->>'tipo'='etiqueta' then
            insert into public.contato_etiquetas(empresa_id,contato_id,etiqueta_id) values (v.empresa_id,v.contato_id,(p->>'etiqueta')::uuid) on conflict do nothing;
          else
            update public.negocios set etapa_id=(p->>'etapa')::uuid where id=(select n.id from public.negocios n join public.funil_etapas e on e.funil_id=n.funil_id and e.id=(p->>'etapa')::uuid
              join public.funil_etapas a on a.id=n.etapa_id and not a.automatica where n.contato_id=v.contato_id and n.situacao='aberto' order by n.criado_em desc limit 1);
          end if;
        exception when others then raise warning 'fluxo %, passo %: %', f.id, p->>'id', sqlerrm; end;
    end case;
    p := public.fluxo_passo(f.passos,p->>'vai');
  end loop;
  if not p_calado then perform public.agente_passar(v.id,'Fluxo "'||f.nome||'"',nullif(s.escolhas,'')); end if;
end $$;

create function public.fluxo_comecar(p_automacao uuid, p_conversa uuid) returns void language plpgsql security definer set search_path='' as $$ declare f public.fluxos; begin
  select x.* into f from public.fluxos x join public.automacoes a on a.fluxo_id=x.id where a.id=p_automacao;
  update public.conversas set ia='atendendo', ia_em=now() where id=p_conversa;
  insert into public.fluxo_conversas(conversa_id,fluxo_id,automacao_id) values (p_conversa,f.id,p_automacao);
  perform public.fluxo_andar(p_conversa,f.passos->0->>'id'); end $$;

-- 6. Chegou mensagem do cliente: responde a pergunta aberta ou começa o fluxo de quem abriu a conversa agora.
-- O nome começa com "segue" para rodar depois do lead da conversa (42) e do "SAIR" (56). Uma falha aqui nunca perde a mensagem recebida.
create function public.tg_segue_o_fluxo() returns trigger language plpgsql security definer set search_path='' as $$
declare v public.conversas; s public.fluxo_conversas; p jsonb; o jsonb; t text; a uuid; begin
  begin
    select * into v from public.conversas where id=new.conversa_id for update;
    select * into s from public.fluxo_conversas where conversa_id=v.id;
    if s.conversa_id is not null then
      select public.fluxo_passo(f.passos,s.passo) into p from public.fluxos f where f.id=s.fluxo_id;
      if p->>'tipo'='ia' then return null; end if;
      if public.descadastrado(v.contato_id,'whatsapp') then perform public.agente_passar(v.id,'O cliente pediu para não receber mensagens'); return null; end if;
      t := lower(regexp_replace(trim(coalesce(new.texto,'')),'^[\s("*]+|[\s.!)"*]+$','','g'));
      select x into o from jsonb_array_elements(p->'opcoes') with ordinality q(x,n) where new.tipo='texto' and (t=n::text or t=lower(trim(x->>'texto'))) order by (t=n::text) desc limit 1;
      if o is not null then
        update public.fluxo_conversas set escolhas=escolhas||E'\n- '||trim(o->>'texto') where conversa_id=v.id;
        perform public.fluxo_andar(v.id,o->>'vai'); return null; end if;
      -- "Oi", "bom dia", "tudo bem?" em seguida: a pergunta ainda nem saiu, então isto não é resposta a ela.
      if p->>'tipo'='pergunta' and exists(select 1 from public.mensagens m where m.conversa_id=v.id and m.direcao='saida' and m.situacao='na_fila') then return null; end if;
      if p->>'tipo'='pergunta' and s.tentativas=0 then
        update public.fluxo_conversas set tentativas=1 where conversa_id=v.id;
        perform public.fluxo_dizer(v.id,'Não entendi. Responda só com o número da opção:'||E'\n'||public.fluxo_opcoes(p));
      else perform public.agente_passar(v.id,'O cliente não escolheu uma opção',nullif(s.escolhas,'')); end if;
    elsif v.ia is null and v.situacao<>'encerrada' and new.criado_em>now()-interval '30 minutes' and public.modulo_ligado(v.empresa_id,'conversas')
      and not exists(select 1 from public.mensagens m where m.conversa_id=v.id and m.id<>new.id) and not public.descadastrado(v.contato_id,'whatsapp') then
      select x.id into a from public.automacoes x where x.empresa_id=v.empresa_id and x.tipo='primeira_mensagem' and x.ativa
        and (x.campanhas is null or exists(select 1 from public.captacao_envios e where e.conversa_id=v.id and e.campanha_id=any(x.campanhas))) order by (x.campanhas is null), x.criado_em limit 1;
      if a is not null then perform public.fluxo_comecar(a,v.id); end if;
    end if;
  exception when others then raise warning 'fluxo da mensagem %: %', new.id, sqlerrm; end;
  return null; end $$;
create trigger segue_o_fluxo after insert on public.mensagens for each row when (new.direcao='entrada') execute function public.tg_segue_o_fluxo();

-- 7. A conversa foi para uma pessoa, por qualquer motivo: o fluxo acaba. Se foi a IA que terminou as perguntas, faz antes as etiquetas e a etapa que vêm depois dela.
create function public.tg_fluxo_acaba() returns trigger language plpgsql security definer set search_path='' as $$ declare p jsonb; begin
  if new.ia_motivo='Terminou as perguntas' then
    select public.fluxo_passo(f.passos,s.passo) into p from public.fluxo_conversas s join public.fluxos f on f.id=s.fluxo_id where s.conversa_id=new.id;
    if p->>'tipo'='ia' then perform public.fluxo_andar(new.id,p->>'vai',true); end if; end if;
  delete from public.fluxo_conversas where conversa_id=new.id; return null; end $$;
create trigger fluxo_acaba after update on public.conversas for each row when (old.ia='atendendo' and new.ia='passou') execute function public.tg_fluxo_acaba();

-- 8. O que já existia passa a conhecer o fluxo. Troca só o trecho, e para se ele não estiver lá.
create function pg_temp.trocar(p_funcao regprocedure, p_de text, p_para text) returns void language plpgsql as $$ declare d text := pg_get_functiondef(p_funcao); begin
  if position(p_de in d)=0 then raise exception 'Trecho não encontrado em %', p_funcao; end if; execute replace(d,p_de,p_para); end $$;
-- Chegou o lead: começa o fluxo no lugar do texto. Entre uma regra de fluxo e uma de texto para a mesma campanha, vale a de fluxo.
select pg_temp.trocar('public.tg_boas_vindas()','insert into public.mensagens(','if a.fluxo_id is not null then perform public.fluxo_comecar(a.id,v); return null; end if;
      insert into public.mensagens(');
select pg_temp.trocar('public.tg_boas_vindas()','order by (x.campanhas is null), x.criado_em','order by (x.campanhas is null), (x.fluxo_id is null), x.criado_em');
-- Nem a nota da passagem nem a etapa mudada pelo fluxo contam como primeiro contato de uma pessoa.
select pg_temp.trocar('public.agente_passar(uuid,text,text)','A IA passou a conversa. Motivo: ','O atendimento automático passou a conversa. Motivo: ');
select pg_temp.trocar('public.automacoes_do_tempo()','h.texto not like ''A IA passou a conversa.%''','h.texto not like ''A IA passou a conversa.%'' and h.texto not like ''O atendimento automático passou a conversa.%'' and (h.tipo<>''etapa'' or h.autor is not null)');
-- Chegou mensagem: as do fluxo saem na hora, e a IA só fala quando o fluxo passa a vez a ela.
select pg_temp.trocar('public.servidor_agente(text,jsonb)','when ''contexto'' then return','when ''contexto'' then
      if exists(select 1 from public.fluxo_da_mensagem((p->>''p_mensagem'')::uuid)) then return (select x from public.fluxo_da_mensagem((p->>''p_mensagem'')::uuid) x); end if;
      return');
drop function pg_temp.trocar(regprocedure,text,text);
-- Nenhuma linha = o fluxo não tem nada com esta mensagem. {enviar: []} = o fluxo cuida dela e não há o que enviar.
create function public.fluxo_da_mensagem(p_mensagem uuid) returns setof jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('enviar',q.ids) from public.mensagens m
    cross join lateral (select coalesce(jsonb_agg(x.id order by x.criado_em,x.id),'[]') ids from public.mensagens x where x.conversa_id=m.conversa_id and x.direcao='saida' and x.situacao='na_fila' and x.reservada_em is null and not x.ia
      and exists(select 1 from public.automacao_execucoes e where e.mensagem_id=x.id)) q
    where m.id=p_mensagem and m.direcao='entrada' and (q.ids<>'[]' or exists(select 1 from public.fluxo_conversas s join public.fluxos f on f.id=s.fluxo_id where s.conversa_id=m.conversa_id and public.fluxo_passo(f.passos,s.passo)->>'tipo' is distinct from 'ia')) $$;

revoke all on function public.fluxo_passo(jsonb,text), public.tg_fluxo(), public.fluxo_dizer(uuid,text), public.fluxo_opcoes(jsonb), public.fluxo_andar(uuid,text,boolean), public.fluxo_comecar(uuid,uuid),
  public.tg_segue_o_fluxo(), public.tg_fluxo_acaba(), public.fluxo_da_mensagem(uuid) from public, anon, authenticated;
