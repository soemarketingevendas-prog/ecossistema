-- Automações, parte 2: quando ninguém responde. O lead sem primeiro contato passa para o próximo do rodízio; o cliente que espera além do limite vira tarefa e aviso. Precisa do 48.
-- Vale para teste e produção. Quem roda é o agendador (arquivo 52), a cada minuto. Os avisos são tarefas na tela Atividades e uma nota no card.

-- Uma linha por empresa: o horário de atendimento e as duas regras. Sem linha, nada roda. dias: 0 = domingo ... 6 = sábado, no horário de São Paulo.
create table public.automacoes_tempo (empresa_id text primary key references public.empresas on delete cascade,
  dias smallint[] not null default '{1,2,3,4,5}' check (cardinality(dias)>0 and dias <@ array[0,1,2,3,4,5,6]::smallint[]),
  abre time not null default '08:00', fecha time not null default '18:00', check (abre<fecha),
  sem_contato boolean not null default false, sem_contato_min int not null default 15 check (sem_contato_min between 1 and 1440), sem_contato_desde timestamptz,
  sem_resposta boolean not null default false, sem_resposta_desde timestamptz);
-- A regra só olha o que aconteceu depois de ser ligada: ligar não mexe nos leads e nas conversas antigas.
create function public.tg_automacoes_tempo() returns trigger language plpgsql set search_path='' as $$ begin
  new.sem_contato_desde := case when not new.sem_contato then null when tg_op='UPDATE' and old.sem_contato then old.sem_contato_desde else now() end;
  new.sem_resposta_desde := case when not new.sem_resposta then null when tg_op='UPDATE' and old.sem_resposta then old.sem_resposta_desde else now() end;
  return new; end $$;
create trigger ligada_desde before insert or update on public.automacoes_tempo for each row execute function public.tg_automacoes_tempo();
revoke all on function public.tg_automacoes_tempo() from public, anon, authenticated;
alter table public.automacoes_tempo enable row level security;
revoke all on public.automacoes_tempo from public, anon, authenticated;
grant select, insert, update on public.automacoes_tempo to authenticated;
-- Só a direção e o gestor comercial veem e mexem, como nas regras do 48.
create policy ve on public.automacoes_tempo for select to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy cria on public.automacoes_tempo for insert to authenticated with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy muda on public.automacoes_tempo for update to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial')) with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));

-- O que cada regra fez. Ninguém lê direto: só por historico_do_tempo. Os dois índices garantem "uma vez por lead" e "uma vez por espera".
create table public.automacao_tempo_execucoes (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  regra text not null check (regra in ('sem_contato','sem_resposta')), contato text not null, negocio_id uuid references public.negocios on delete cascade,
  conversa_id uuid references public.conversas on delete cascade, esperando_desde timestamptz, de text, para text, motivo text, criado_em timestamptz not null default now());
create unique index on public.automacao_tempo_execucoes(negocio_id) where regra='sem_contato';
create unique index on public.automacao_tempo_execucoes(conversa_id, esperando_desde) where regra='sem_resposta';
create index on public.automacao_tempo_execucoes(empresa_id, criado_em desc);
alter table public.automacao_tempo_execucoes enable row level security;
revoke all on public.automacao_tempo_execucoes from public, anon, authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.automacoes_tempo, public.automacao_tempo_execucoes to service_role'; end if; end $$;

-- Quantos minutos do horário de atendimento cabem entre dois momentos. Madrugada e dia sem atendimento não contam.
create function public.minutos_uteis(p_dias smallint[], p_abre time, p_fecha time, p_de timestamptz, p_ate timestamptz) returns numeric language sql stable set search_path='' as $$
  select coalesce(sum(extract(epoch from least(p_ate,x.fim)-greatest(p_de,x.ini))/60),0) from (
    select (d::date+p_abre) at time zone 'America/Sao_Paulo' ini, (d::date+p_fecha) at time zone 'America/Sao_Paulo' fim
    from generate_series((p_de at time zone 'America/Sao_Paulo')::date::timestamp, (p_ate at time zone 'America/Sao_Paulo')::date::timestamp, interval '1 day') d
    where extract(dow from d)::smallint=any(p_dias)) x where least(p_ate,x.fim)>greatest(p_de,x.ini) $$;
revoke all on function public.minutos_uteis(smallint[],time,time,timestamptz,timestamptz) from public, anon, authenticated;

-- A passada de cada minuto. Só age dentro do horário de atendimento da empresa. Devolve quantas vezes agiu.
-- A falha de um lead ou de uma conversa fica no aviso do banco e não segura os outros.
create function public.automacoes_do_tempo() returns integer language plpgsql security definer set search_path='' as $$
declare t public.automacoes_tempo; aqui timestamp := now() at time zone 'America/Sao_Paulo'; r record; novo text; x uuid; lim int; feitos integer := 0; begin
  for t in select * from public.automacoes_tempo z where (z.sem_contato or z.sem_resposta) and public.modulo_ligado(z.empresa_id,'conversas') loop
    continue when not (extract(dow from aqui)::smallint=any(t.dias) and aqui::time>=t.abre and aqui::time<t.fecha);

    -- Lead novo sem primeiro contato: o card ainda está com quem recebeu e ninguém escreveu, ligou, anotou, moveu o card nem concluiu tarefa.
    if t.sem_contato then for r in
      select e.campanha_id, e.negocio_id, e.contato_id, e.nome, n.responsavel dono from public.captacao_envios e join public.negocios n on n.id=e.negocio_id
      where e.empresa_id=t.empresa_id and e.gerou_card and e.criado_em>t.sem_contato_desde and e.criado_em>now()-interval '7 days'
        and n.situacao='aberto' and n.responsavel is not null and n.responsavel=lower(e.responsavel)
        and not exists(select 1 from public.automacao_tempo_execucoes h where h.negocio_id=n.id and h.regra='sem_contato')
        and public.minutos_uteis(t.dias,t.abre,t.fecha,e.criado_em,now())>=t.sem_contato_min
        and not exists(select 1 from public.mensagens m join public.conversas c on c.id=m.conversa_id where c.contato_id=e.contato_id and m.direcao='saida' and m.autor is not null and m.criado_em>e.criado_em
          and not exists(select 1 from public.automacao_execucoes a where a.mensagem_id=m.id))
        and not exists(select 1 from public.ligacoes l where l.contato_id=e.contato_id and l.direcao='saida' and l.inicio>e.criado_em)
        and not exists(select 1 from public.negocio_historico h where h.negocio_id=n.id and h.criado_em>e.criado_em)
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
revoke all on function public.automacoes_do_tempo() from public, anon, authenticated;

-- O histórico da tela: as 100 últimas da empresa.
create function public.historico_do_tempo(p_empresa text) returns table(id uuid, regra text, criado_em timestamptz, contato text, de text, para text, motivo text)
language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode_mod(p_empresa,'conversas','admin','gestor_comercial') is not true then raise exception 'Sem permissão'; end if;
  return query select h.id, h.regra, h.criado_em, h.contato, h.de, h.para, h.motivo from public.automacao_tempo_execucoes h where h.empresa_id=p_empresa order by h.criado_em desc, h.id limit 100; end $$;
revoke all on function public.historico_do_tempo(text) from public, anon, authenticated;
grant execute on function public.historico_do_tempo(text) to authenticated;
