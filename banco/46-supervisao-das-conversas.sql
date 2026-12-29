-- Supervisão das conversas: há quanto tempo o cliente espera, o limite de espera por empresa e o quadro da direção. Precisa do 44.
-- Vale para teste e produção.
-- Desde quando o cliente espera resposta: a primeira mensagem dele depois da última resposta. Vazio quando ninguém espera.
alter table public.conversas add column esperando_desde timestamptz;
update public.conversas c set esperando_desde=(select min(m.criado_em) from public.mensagens m where m.conversa_id=c.id and m.direcao='entrada'
  and m.criado_em>coalesce((select max(s.criado_em) from public.mensagens s where s.conversa_id=c.id and s.direcao='saida'),'-infinity'))
  where c.situacao<>'encerrada';
-- Mensagem do cliente começa a espera; resposta da equipe termina. Nota interna não muda nada.
-- shortcut: resposta que falhou no envio também termina a espera; rever quando o número real estiver ligado.
create function public.tg_espera_do_cliente() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.direcao='entrada' then update public.conversas set esperando_desde=new.criado_em where id=new.conversa_id and esperando_desde is null;
  elsif new.direcao='saida' then update public.conversas set esperando_desde=null where id=new.conversa_id and esperando_desde is not null; end if;
  return null; end $$;
create trigger espera_do_cliente after insert on public.mensagens for each row execute function public.tg_espera_do_cliente();
revoke all on function public.tg_espera_do_cliente() from public, anon, authenticated;
-- Conversa encerrada não espera ninguém.
create function public.tg_encerrada_nao_espera() returns trigger language plpgsql set search_path='' as $$ begin
  if new.situacao='encerrada' then new.esperando_desde:=null; end if; return new; end $$;
create trigger encerrada_nao_espera before update on public.conversas for each row execute function public.tg_encerrada_nao_espera();
revoke all on function public.tg_encerrada_nao_espera() from public, anon, authenticated;

-- O limite de espera de cada empresa, em minutos. Sem linha, vale 15.
create table public.conversas_limites (empresa_id text primary key references public.empresas on delete cascade,
  espera_min int not null check (espera_min between 1 and 1440));
alter table public.conversas_limites enable row level security;
revoke all on public.conversas_limites from public, anon, authenticated;
grant select, insert, update on public.conversas_limites to authenticated;
-- Lê quem vê conversas; define a direção e o gestor comercial.
create policy ve on public.conversas_limites for select to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial','comercial','suporte','financeiro','cs'));
create policy cria on public.conversas_limites for insert to authenticated with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
create policy muda on public.conversas_limites for update to authenticated using (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial')) with check (public.pode_mod(empresa_id,'conversas','admin','gestor_comercial'));
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.conversas_limites to service_role'; end if; end $$;

-- O quadro: uma linha por atendente (vazio = sem atendente). Só números; nenhum nome de cliente nem texto de mensagem.
-- "Hoje" é o dia de São Paulo.
create function public.quadro_das_conversas(p_empresa text) returns table(atendente text, esperando int, acima int, em_atendimento int, encerradas_hoje int)
language plpgsql stable security definer set search_path='' as $$
declare lim interval := make_interval(mins => coalesce((select l.espera_min from public.conversas_limites l where l.empresa_id=p_empresa),15));
  hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if public.pode_mod(p_empresa,'conversas','admin','gestor_comercial') is not true then raise exception 'Sem permissão'; end if;
  return query select c.atendente,
    (count(*) filter (where c.situacao<>'encerrada' and c.esperando_desde is not null))::int,
    (count(*) filter (where c.situacao<>'encerrada' and c.esperando_desde<now()-lim))::int,
    (count(*) filter (where c.situacao='aberta' and c.atendente is not null))::int,
    (count(*) filter (where c.situacao='encerrada' and c.encerrada_em>=hoje))::int
  from public.conversas c where c.empresa_id=p_empresa and (c.situacao<>'encerrada' or c.encerrada_em>=hoje)
  group by c.atendente order by 1 nulls first; end $$;
revoke all on function public.quadro_das_conversas(text) from public, anon, authenticated;
grant execute on function public.quadro_das_conversas(text) to authenticated;
