-- Corrige quem recebe os avisos de consumo do 59: quem administra os CRMs tem um cargo geral, sem empresa. Precisa do 59.
-- Vale para teste e produção.
create or replace function public.somar_consumo(p_empresa text, p_recurso text, p_quantidade bigint) returns void language plpgsql security definer set search_path='' as $$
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
    -- Quem recebe: a direção da empresa e quem administra os CRMs (o cargo geral e a direção da empresa gestora). Sem ninguém, a administração geral.
    insert into public.tarefas(empresa_id,titulo,vence_em,responsavel)
      with vale as (select a.email, a.perfil, a.empresa_id from public.acessos a where a.ativo and (a.vale_ate is null or a.vale_ate>now())),
      quem as (select p_empresa empresa, email from vale where empresa_id=p_empresa and perfil='admin'
        union select coalesce(g,p_empresa), email from vale where perfil='gestor_crm' or (empresa_id=g and g<>p_empresa and perfil='admin'))
      select empresa, titulo, now(), email from quem
      union all select coalesce(g,p_empresa), titulo, now(), email from vale where perfil='super' and not exists(select 1 from quem);
  exception when others then raise warning 'aviso de consumo, empresa %: %', p_empresa, sqlerrm; end; end $$;
