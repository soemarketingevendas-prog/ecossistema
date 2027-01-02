-- 72. Cada função vê só o que é dela (decisão do Neto, 01/01/2027). Precisa do 71. Vale para teste e produção.

-- 1. Financeiro das empresas do grupo: sem conversas e sem leads. Lê o que já virou venda, para cobrar.
-- Quem junta o financeiro com vendas, atendimento, sucesso do cliente ou direção continua como está. O financeiro do CRM de cliente não muda.
create function public.so_financeiro(p_empresa text) returns boolean language sql stable security definer set search_path='' as $$
  select public.pode(p_empresa,'financeiro') and not public.pode(p_empresa,'admin','gestor_comercial','comercial','suporte','cs') and exists(select 1 from public.empresas where id=p_empresa and tipo='propria') $$;
-- Inclui o pacote que ainda espera pagamento: é ele que o financeiro confirma.
create function public.tem_venda(p_empresa text, p_contato uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.negocios n where n.empresa_id=p_empresa and n.contato_id=p_contato and n.situacao='ganho') or exists(select 1 from public.pacotes p where p.empresa_id=p_empresa and p.contato_id=p_contato) $$;
revoke all on function public.so_financeiro(text), public.tem_venda(text,uuid) from public, anon;
grant execute on function public.so_financeiro(text), public.tem_venda(text,uuid) to authenticated;
create policy funcao_ve on public.conversas as restrictive for select to authenticated using (not public.so_financeiro(empresa_id));
create policy funcao_ve on public.negocios as restrictive for select to authenticated using (situacao='ganho' or not public.so_financeiro(empresa_id));
create policy funcao_ve on public.contatos as restrictive for select to authenticated using (not public.so_financeiro(empresa_id) or public.tem_venda(empresa_id,id));

-- 2. Departamento Design: clientes, agenda e atividades, sem captação nem painel de tráfego.
-- O resto do corpo das funções não muda: troca só o trecho, e para se ele não estiver lá.
create function pg_temp.trocar(p_funcao regprocedure, p_de text, p_para text) returns void language plpgsql as $$ declare d text := pg_get_functiondef(p_funcao); begin
  if position(p_de in d)=0 then raise exception 'Trecho não encontrado em %', p_funcao; end if; execute replace(d,p_de,p_para); end $$;
select pg_temp.trocar('public.departamentos_validos(jsonb)','''marketing'',','''marketing'',''design'',');
select pg_temp.trocar('public.cargos_dos(text[])','(''marketing'',''social_media''),','(''marketing'',''social_media''),(''design'',''social_media''),');
drop function pg_temp.trocar(regprocedure,text,text);
update public.cargos set area='design', departamentos='{"design":"mexer"}' where nome='Designer gráfico' and area='marketing' and departamentos='{"marketing":"mexer"}';
