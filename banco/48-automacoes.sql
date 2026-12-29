-- Automações, parte 1: quando o lead chega por uma campanha, a mensagem de boas-vindas entra na fila do WhatsApp. Precisa do 46.
-- Vale para teste e produção. Quem envia é o serviço do WhatsApp, chamado pelo agendador (arquivo 49).
create table public.automacoes (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  tipo text not null default 'boas_vindas' check (tipo in ('boas_vindas')), nome text not null check (nome=trim(nome) and length(nome) between 2 and 60),
  texto text not null check (length(trim(texto)) between 1 and 1000),
  -- Vazio = todas as campanhas da empresa.
  campanhas uuid[] check (campanhas is null or cardinality(campanhas)>0), ativa boolean not null default false, criado_em timestamptz not null default now(), unique (empresa_id, nome));
alter table public.automacoes enable row level security;
revoke all on public.automacoes from public, anon, authenticated;
grant select, insert, update, delete on public.automacoes to authenticated;
-- Só a direção e o gestor comercial veem e mexem.
create policy ve on public.automacoes for select to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy cria on public.automacoes for insert to authenticated with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy muda on public.automacoes for update to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial')) with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy tira on public.automacoes for delete to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));

-- O que cada regra fez. Com mensagem = entrou na fila; com motivo = não enviou e por quê. Ninguém lê direto: só por historico_das_automacoes.
create table public.automacao_execucoes (id uuid primary key default gen_random_uuid(), automacao_id uuid not null references public.automacoes on delete cascade, empresa_id text not null,
  contato_id uuid not null, contato text not null, mensagem_id uuid references public.mensagens on delete set null, motivo text, criado_em timestamptz not null default now(),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade);
create index on public.automacao_execucoes(empresa_id, criado_em desc); create index on public.automacao_execucoes(contato_id, criado_em); create index on public.automacao_execucoes(mensagem_id);
alter table public.automacao_execucoes enable row level security;
revoke all on public.automacao_execucoes from public, anon, authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.automacoes, public.automacao_execucoes to service_role'; end if; end $$;

-- Chegou um lead: a regra ligada da campanha (ou a de todas as campanhas) deixa a mensagem na fila, em nome do vendedor que recebeu o lead.
-- Qualquer falha aqui fica só no aviso do banco: o lead nunca se perde por causa da automação.
create function public.tg_boas_vindas() returns trigger language plpgsql security definer set search_path='' as $$
declare a public.automacoes; k uuid; v uuid; m uuid; por_que text; dono text; begin
  begin
    select * into a from public.automacoes x where x.empresa_id=new.empresa_id and x.tipo='boas_vindas' and x.ativa and (x.campanhas is null or new.campanha_id=any(x.campanhas))
      order by (x.campanhas is null), x.criado_em limit 1;
    if a.id is null then return null; end if;
    if new.aceite='Iniciou a conversa pelo WhatsApp' then por_que := 'O lead começou a conversa pelo WhatsApp';
    elsif public.modulo_ligado(new.empresa_id,'conversas') is not true then por_que := 'A empresa não usa conversas';
    elsif exists(select 1 from public.conversas c where c.contato_id=new.contato_id and c.situacao<>'encerrada') then por_que := 'O contato já tem conversa aberta';
    elsif exists(select 1 from public.automacao_execucoes x where x.contato_id=new.contato_id and x.mensagem_id is not null and x.criado_em>now()-interval '24 hours') then por_que := 'Já recebeu boas-vindas nas últimas 24 horas';
    else
      select c.id into k from public.canais c where c.empresa_id=new.empresa_id and c.tipo='whatsapp_qr' and c.situacao='ligado' and c.usa_mensagens order by c.criado_em, c.id limit 1;
      if k is null then por_que := case when exists(select 1 from public.canais c where c.empresa_id=new.empresa_id and c.tipo='whatsapp_oficial' and c.situacao='ligado')
        then 'O WhatsApp oficial só aceita mensagem-modelo para quem ainda não escreveu' else 'A empresa não tem WhatsApp ligado' end; end if;
    end if;
    if por_que is null then
      dono := case when new.responsavel is not null and public.equipe_ativa(new.empresa_id,new.responsavel) then new.responsavel end;
      insert into public.conversas(empresa_id,canal_id,contato_id,atendente,situacao) values (new.empresa_id,k,new.contato_id,dono,case when dono is null then 'pendente' else 'aberta' end) returning id into v;
      insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao,autor) values (v,'saida','texto',replace(a.texto,'{nome}',split_part(trim(new.nome),' ',1)),'na_fila',dono) returning id into m;
    end if;
    insert into public.automacao_execucoes(automacao_id,empresa_id,contato_id,contato,mensagem_id,motivo) values (a.id,new.empresa_id,new.contato_id,new.nome,m,por_que);
  exception when others then raise warning 'boas-vindas do envio %: %', new.id, sqlerrm; end;
  return null; end $$;
create trigger boas_vindas after insert on public.captacao_envios for each row execute function public.tg_boas_vindas();
revoke all on function public.tg_boas_vindas() from public, anon, authenticated;

-- O histórico da tela: as 100 últimas da empresa, com a situação da mensagem.
create function public.historico_das_automacoes(p_empresa text) returns table(id uuid, automacao_id uuid, criado_em timestamptz, contato text, resultado text, motivo text)
language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode_mod(p_empresa,'conversas','admin','gestor_comercial') is not true then raise exception 'Sem permissão'; end if;
  return query select x.id, x.automacao_id, x.criado_em, x.contato,
    case when x.motivo is not null then 'nao_enviou' when m.id is null then 'apagada' else m.situacao end, coalesce(x.motivo, m.erro)
  from public.automacao_execucoes x left join public.mensagens m on m.id=x.mensagem_id where x.empresa_id=p_empresa order by x.criado_em desc, x.id limit 100; end $$;
revoke all on function public.historico_das_automacoes(text) from public, anon, authenticated;
grant execute on function public.historico_das_automacoes(text) to authenticated;

-- A fila do serviço: mensagens automáticas esperando envio, no máximo 20 por vez. Depois de um dia, desiste. Só a conta técnica do WhatsApp chama.
create function public.automacoes_fila() returns setof uuid language plpgsql stable security definer set search_path='' as $$ begin
  if public.sou_servidor('whatsapp') is not true then raise exception 'Sem permissão'; end if;
  return query select m.id from public.mensagens m where m.direcao='saida' and m.situacao='na_fila' and m.reservada_em is null and m.id_externo is null and m.criado_em>now()-interval '1 day'
    and exists(select 1 from public.automacao_execucoes x where x.mensagem_id=m.id) order by m.criado_em, m.id limit 20; end $$;
revoke all on function public.automacoes_fila() from public, anon, authenticated;
grant execute on function public.automacoes_fila() to authenticated;
