-- Painel de tráfego: o investimento digitado por campanha, origem e mês, e a consulta dos números. Precisa do 36.
-- Vale para teste e produção. Só números: quem lê o painel não recebe nenhum dado de lead.
create table public.campanha_investimentos (campanha_id uuid not null references public.campanhas on delete cascade, canal text not null check (canal=trim(canal) and length(canal) between 1 and 40),
  mes date not null check (mes=date_trunc('month',mes)::date), valor numeric(12,2) not null check (valor>=0), alterado_por text, alterado_em timestamptz not null default now(), primary key (campanha_id, canal, mes));
alter table public.campanha_investimentos enable row level security;
revoke all on public.campanha_investimentos from public, anon, authenticated;

-- Valor zero é "sem investimento": o painel deixa as contas vazias.
create function public.salvar_investimento(p_campanha uuid, p_canal text, p_mes date, p_valor numeric) returns void language plpgsql security definer set search_path='' as $$
declare k public.campanhas; c text := trim(coalesce(p_canal,'')); begin
  select * into k from public.campanhas where id=p_campanha;
  if k.id is null or public.cuida_da_captacao(k.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  if length(c) not between 1 and 40 then raise exception 'Informe a origem'; end if;
  if p_mes is null then raise exception 'Informe o mês'; end if;
  if p_valor is null or p_valor<0 or p_valor>99999999 then raise exception 'Informe o valor investido'; end if;
  insert into public.campanha_investimentos(campanha_id,canal,mes,valor,alterado_por) values (k.id,c,date_trunc('month',p_mes)::date,round(p_valor,2),public.meu_email())
    on conflict (campanha_id,canal,mes) do update set valor=excluded.valor, alterado_por=excluded.alterado_por, alterado_em=now(); end $$;

-- Conta quem chegou no período (dias de São Paulo) e até onde cada um foi. O investimento do mês entra na proporção dos dias do período.
create function public.trafego_da(p_empresa text, p_de date, p_ate date) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  if p_de is null or p_ate is null or p_ate<p_de or p_ate-p_de>366 then raise exception 'Período inválido'; end if;
  return (with k as (select id,nome,ativa,criado_em from public.campanhas where empresa_id=p_empresa),
    e as (select v.campanha_id, v.canal, v.contato_id, g.id negocio, g.situacao, coalesce(g.valor,0) valor, f.modelo is distinct from 'prospeccao' vale,
        coalesce(nullif(trim(v.origem->>'utm_campaign'),''),'') grupo, coalesce(nullif(trim(coalesce(v.origem->>'utm_content',v.origem->>'conjunto')),''),'') anuncio
      from public.captacao_envios v join k on k.id=v.campanha_id left join public.negocios g on g.id=v.negocio_id and v.gerou_card left join public.funis f on f.id=g.funil_id
      where (v.criado_em at time zone 'America/Sao_Paulo')::date between p_de and p_ate),
    le as (select campanha_id, canal, count(distinct contato_id) leads, count(distinct negocio) filter (where situacao='aberto') abertas, count(distinct negocio) filter (where situacao='ganho' and vale) vendas,
        coalesce(sum(valor) filter (where situacao='ganho' and vale),0) valor from e group by 1,2),
    an as (select campanha_id, canal, jsonb_agg(jsonb_build_object('grupo',grupo,'anuncio',anuncio,'leads',leads,'abertas',abertas,'vendas',vendas,'valor',valor) order by leads desc, grupo, anuncio) lista
      from (select campanha_id, canal, grupo, anuncio, count(distinct contato_id) leads, count(distinct negocio) filter (where situacao='aberto') abertas, count(distinct negocio) filter (where situacao='ganho' and vale) vendas,
        coalesce(sum(valor) filter (where situacao='ganho' and vale),0) valor from e where grupo<>'' or anuncio<>'' group by 1,2,3,4) x group by 1,2),
    vi as (select s.campanha_id, s.canal, sum(s.visitas) visitas, sum(s.cliques) cliques from public.campanha_visitas s join k on k.id=s.campanha_id where s.dia between p_de and p_ate group by 1,2),
    iv as (select i.campanha_id, i.canal, round(sum(i.valor*(least(p_ate,(i.mes+interval '1 month')::date-1)-greatest(p_de,i.mes)+1)/((i.mes+interval '1 month')::date-i.mes)),2) investimento
      from public.campanha_investimentos i join k on k.id=i.campanha_id where i.valor>0 and i.mes<=p_ate and (i.mes+interval '1 month')::date>p_de group by 1,2),
    ch as (select campanha_id, canal from le union select campanha_id, canal from vi union select campanha_id, canal from iv)
    select jsonb_build_object(
      'campanhas', coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'nome',k.nome,'ativa',k.ativa) order by k.ativa desc, k.criado_em desc) from k),'[]'),
      'linhas', coalesce((select jsonb_agg(jsonb_build_object('campanha_id',ch.campanha_id,'canal',ch.canal,'visitas',coalesce(vi.visitas,0),'cliques',coalesce(vi.cliques,0),'leads',coalesce(le.leads,0),'abertas',coalesce(le.abertas,0),
          'vendas',coalesce(le.vendas,0),'valor',coalesce(le.valor,0),'investimento',coalesce(iv.investimento,0),'anuncios',coalesce(an.lista,'[]')) order by ch.canal)
        from ch left join le using (campanha_id,canal) left join vi using (campanha_id,canal) left join iv using (campanha_id,canal) left join an using (campanha_id,canal)),'[]'),
      'investimentos', coalesce((select jsonb_agg(jsonb_build_object('campanha_id',i.campanha_id,'canal',i.canal,'mes',i.mes,'valor',i.valor) order by i.mes, i.canal)
        from public.campanha_investimentos i join k on k.id=i.campanha_id where i.mes<=p_ate and (i.mes+interval '1 month')::date>p_de),'[]'))); end $$;

revoke all on function public.salvar_investimento(uuid,text,date,numeric), public.trafego_da(text,date,date) from public, anon, authenticated;
grant execute on function public.salvar_investimento(uuid,text,date,numeric), public.trafego_da(text,date,date) to authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.campanha_investimentos to service_role'; end if; end $$;
