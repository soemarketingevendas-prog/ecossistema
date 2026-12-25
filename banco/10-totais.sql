-- Totais para tráfego e estrategista: contam sem mostrar nome, telefone, e-mail nem responsável.
-- Para desfazer: drop function public.totais_da_empresa(text, timestamptz, timestamptz);
create function public.totais_da_empresa(p_empresa text, p_de timestamptz, p_ate timestamptz)
returns table(grupo text, nome text, total bigint, valor numeric) language plpgsql stable security definer set search_path='' as $$
declare tudo boolean := public.pode_mod(p_empresa,'crm','estrategista'); begin
  if (tudo or public.pode_mod(p_empresa,'crm','trafego')) is not true then raise exception 'Sem permissão'; end if;
  if p_de is null or p_ate is null or p_ate<=p_de then raise exception 'Informe o período'; end if;
  return query with l as (
    select n.id, n.situacao, n.criado_em, n.proximo_contato, coalesce(nullif(trim(c.origem),''),'Sem origem') origem, e.nome etapa, e.ordem,
      greatest(n.criado_em, n.etapa_desde, (select max(h.criado_em) from public.negocio_historico h where h.negocio_id=n.id)) ultimo
    from public.negocios n join public.contatos c on c.id=n.contato_id join public.funil_etapas e on e.id=n.etapa_id where n.empresa_id=p_empresa
  ), v as (
    select p.negocio_id, p.preco_total preco, p.pago_em em from public.pacotes p where p.empresa_id=p_empresa and p.status='pago' and public.modulo_ligado(p_empresa,'aulas')
    union all select n.id, n.valor, n.fechado_em from public.negocios n where n.empresa_id=p_empresa and n.situacao='ganho' and not public.modulo_ligado(p_empresa,'aulas')
  ), novos as (select * from l where l.criado_em>=p_de and l.criado_em<p_ate), r as (
    select 'leads' g, '' n, count(*) t, null::numeric s from novos
    union all select 'origem', novos.origem, count(*), null from novos group by novos.origem
    union all select 'etapa', novos.etapa, count(*), min(novos.ordem) from novos group by novos.etapa
    union all select 'compraram', '', count(*), null from novos where exists(select 1 from v where v.negocio_id=novos.id)
    union all select 'vendas', '', count(*), coalesce(sum(v.preco),0) from v where v.em>=p_de and v.em<p_ate
    union all select 'parados', '', count(*), null from l where l.situacao='aberto' and l.ultimo<=now()-interval '5 days' and (l.proximo_contato is null or l.proximo_contato<=now())
    union all select 'reunioes', '', count(*), null from public.reunioes u where u.empresa_id=p_empresa and u.inicio>=p_de and u.inicio<p_ate
  ) select r.g, r.n, r.t, r.s from r where tudo or r.g in ('leads','origem'); end $$;
revoke all on function public.totais_da_empresa(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.totais_da_empresa(text, timestamptz, timestamptz) to authenticated;
