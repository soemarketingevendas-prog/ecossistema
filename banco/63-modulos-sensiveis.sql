-- Módulos sensíveis só com o Diretor do grupo e o Implantador nas empresas do grupo, e o mesmo CRM em todas elas. Precisa do 57.
-- Vale para teste e produção. CRM de cliente continua igual: lá quem configura é a direção do cliente.

-- 1. Conexões e desenho dos funis (funis, etapas e checklist). configura() não muda: campos, produtos, etiquetas e responsáveis da venda seguem com a direção.
create function public.cuida_do_sensivel(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select case when exists(select 1 from public.empresas where id=p_empresa and tipo='propria') then public.sou_gestor() else public.configura(p_empresa) end $$;
revoke all on function public.cuida_do_sensivel(text) from public, anon;
grant execute on function public.cuida_do_sensivel(text) to authenticated;
do $$ declare p record; begin
  for p in select tablename t, policyname n, 'using ('||regexp_replace(qual,'(public\.)?configura\(','public.cuida_do_sensivel(','g')||')' q, 'with check ('||regexp_replace(with_check,'(public\.)?configura\(','public.cuida_do_sensivel(','g')||')' w
    from pg_policies where schemaname='public' and tablename in ('funis','funil_etapas','funil_checklist','canais','integracoes') and coalesce(qual,'')||coalesce(with_check,'') like '%configura(%' loop
    execute format('alter policy %I on public.%I %s %s', p.n, p.t, coalesce(p.q,''), coalesce(p.w,'')); end loop; end $$;

-- 2. Automações e agente de IA.
create function public.cuida_das_automacoes(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.modulo_ligado(p_empresa,'conversas') and case when exists(select 1 from public.empresas where id=p_empresa and tipo='propria') then public.sou_gestor() else public.pode(p_empresa,'admin','gestor_comercial') end $$;
revoke all on function public.cuida_das_automacoes(text) from public, anon;
grant execute on function public.cuida_das_automacoes(text) to authenticated;
do $$ declare p record; begin
  for p in select tablename t, policyname n, cmd from pg_policies where schemaname='public' and tablename in ('automacoes','automacoes_tempo','agentes_ia') loop
    execute format('alter policy %I on public.%I %s %s', p.n, p.t, case when p.cmd<>'INSERT' then 'using (public.cuida_das_automacoes(empresa_id))' else '' end, case when p.cmd in ('INSERT','UPDATE') then 'with check (public.cuida_das_automacoes(empresa_id))' else '' end); end loop; end $$;

-- 3. O resto do corpo destas funções não muda: troca só o trecho, e para se ele não estiver lá.
create function pg_temp.trocar(p_funcao regprocedure, p_de text, p_para text) returns void language plpgsql as $$ declare d text := pg_get_functiondef(p_funcao); begin
  if position(p_de in d)=0 then raise exception 'Trecho não encontrado em %', p_funcao; end if; execute replace(d,p_de,p_para); end $$;
select pg_temp.trocar(f,'public.pode_mod(p_empresa,''conversas'',''admin'',''gestor_comercial'')','public.cuida_das_automacoes(p_empresa)')
  from unnest(array['public.historico_das_automacoes(text)','public.historico_do_tempo(text)']::regprocedure[]) f;
select pg_temp.trocar('public.criar_funil(text,text,text)','public.configura(p_empresa)','public.cuida_do_sensivel(p_empresa)');
select pg_temp.trocar('public.guardar_chave(uuid,text)','(public.pode(i.empresa_id,''admin'') or public.sou_gestor())','(public.cuida_do_sensivel(i.empresa_id) and (public.pode(i.empresa_id,''admin'') or public.sou_gestor()))');
-- Captação e Tráfego também na Via Direta.
select pg_temp.trocar('public.cuida_da_captacao(text)',' and not public.modulo_ligado(p_empresa,''aulas'')','');
select pg_temp.trocar('public.salvar_lgpd(text,text,text,text)',' or public.modulo_ligado(p_empresa,''aulas'')','');
-- Empresa nova do grupo já nasce com as conversas.
select pg_temp.trocar('public.criar_empresa_do_grupo(text,text)','modulo_id=''crm''','modulo_id in (''crm'',''conversas'')');
drop function pg_temp.trocar(regprocedure,text,text);

-- 4. Lead que vira card onde há aulas ganha a ficha de aluno, vazia: sem ela não dá para registrar a licença nem marcar aula.
create function public.tg_ficha_do_aluno() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if public.modulo_ligado(new.empresa_id,'aulas') then insert into public.alunos(contato_id,empresa_id) values (new.contato_id,new.empresa_id) on conflict (contato_id) do nothing; end if; return null; end $$;
create trigger ficha_do_aluno after insert on public.negocios for each row execute function public.tg_ficha_do_aluno();
revoke all on function public.tg_ficha_do_aluno() from public, anon, authenticated;

-- 5. Conversas ligadas em todas as empresas do grupo.
update public.empresa_modulos m set ativo=true from public.empresas e where e.id=m.empresa_id and e.tipo='propria' and m.modulo_id='conversas' and not m.ativo;
