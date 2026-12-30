-- Importar contatos de uma planilha. Precisa do 30 e do 63. Vale para teste e produção.
-- A mesma função confere (p_gravar=false) e grava (true), para a conferência nunca dizer uma coisa e a gravação fazer outra.
-- Quem já existe não muda. Nenhuma mensagem sai: as automações só olham formulário e conversa.

-- p_linhas: até 500 de cada vez, com nome, telefone, email, cidade, bairro, origem, observacao e etapa. Devolve uma resposta por linha, na mesma ordem.
create function public.importar_contatos(p_empresa text, p_linhas jsonb, p_funil uuid default null, p_responsavel text default null, p_gravar boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare x record; r jsonb := '[]'; dono text := lower(nullif(trim(p_responsavel),'')); entrada uuid; et uuid; nom text; fone text; chave text; mail text; erro text; igual uuid; novo uuid; card uuid; begin
  if public.pode_mod(p_empresa,'crm','admin','gestor_comercial') is not true then raise exception 'Sem permissão'; end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) not between 1 and 500 then raise exception 'Envie de 1 a 500 linhas por vez'; end if;
  if dono is not null and not public.pode_atender(p_empresa,dono) then raise exception 'Esta pessoa não atende nesta empresa'; end if;
  if p_funil is not null then
    if not exists(select 1 from public.funis where id=p_funil and empresa_id=p_empresa and ativo) then raise exception 'Funil não encontrado'; end if;
    entrada := public.etapa_de_entrada(p_funil,null); if entrada is null then raise exception 'Este funil não tem etapa aberta'; end if; end if;
  -- Duas importações na mesma empresa entram uma depois da outra.
  if p_gravar then perform pg_advisory_xact_lock(hashtextextended('importar'||p_empresa,0)); end if;

  for x in select l.v from jsonb_array_elements(p_linhas) with ordinality l(v,o) order by l.o loop
    erro := null; igual := null; novo := null; et := entrada;
    nom := regexp_replace(trim(coalesce(x.v->>'nome','')),'\s+',' ','g'); fone := nullif(trim(x.v->>'telefone'),''); chave := public.chave_telefone(fone); mail := lower(nullif(trim(x.v->>'email'),''));
    if nom='' then erro := 'Sem nome';
    elsif fone is null and mail is null then erro := 'Sem telefone e sem e-mail';
    elsif fone is not null and (length(fone)>30 or chave is null or (case when fone like '+%' and chave not like '55%' then length(chave) between 8 and 15 else chave ~ '^55\d{10,11}$' end) is not true) then erro := 'Telefone inválido: confira o DDD e os números';
    elsif mail is not null and (length(mail)>160 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then erro := 'E-mail inválido';
    elsif length(nom)>120 or length(x.v->>'cidade')>80 or length(x.v->>'bairro')>80 or length(x.v->>'origem')>120 or length(x.v->>'observacao')>2000 then erro := 'Texto longo demais em uma das colunas';
    elsif p_funil is not null and coalesce(trim(x.v->>'etapa'),'')<>'' then
      select t.id into et from public.funil_etapas t where t.funil_id=p_funil and t.tipo='aberta' and not t.automatica and not t.exige_data and public.normalizar(t.nome)=public.normalizar(x.v->>'etapa') order by t.ordem limit 1;
      if et is null then erro := 'Etapa não encontrada no funil: '||left(trim(x.v->>'etapa'),60); end if; end if;
    if erro is not null then r := r||jsonb_build_object('situacao','erro','motivo',erro); continue; end if;

    -- O mesmo e-mail com telefones diferentes pode ser a mesma família: entra, com o aviso de repetido.
    if exists(select 1 from public.contatos c where c.empresa_id=p_empresa and c.telefone_chave=chave)
      or exists(select 1 from public.contatos c where c.empresa_id=p_empresa and c.email=mail and (chave is null or c.telefone_chave is null)) then
      r := r||jsonb_build_object('situacao','existe'); continue; end if;
    if p_gravar then
      select c.id into igual from public.contatos c where c.empresa_id=p_empresa and c.email=mail order by c.criado_em limit 1;
      insert into public.contatos(empresa_id,nome,telefone,email,cidade,bairro,origem,observacao,responsavel,repetido_de)
        values (p_empresa,nom,fone,mail,nullif(trim(x.v->>'cidade'),''),nullif(trim(x.v->>'bairro'),''),coalesce(nullif(trim(x.v->>'origem'),''),'Não informada'),nullif(trim(x.v->>'observacao'),''),dono,igual)
        on conflict (empresa_id,telefone_chave) do nothing returning id into novo;
      -- Alguém cadastrou este telefone enquanto a importação rodava.
      if novo is null then r := r||jsonb_build_object('situacao','existe'); continue; end if;
      if p_funil is not null then
        insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,responsavel) values (p_empresa,novo,p_funil,et,nom,dono) returning id into card;
        insert into public.negocio_historico(negocio_id,tipo,texto,autor) values (card,'nota','Veio de uma planilha importada',public.meu_email()); end if; end if;
    r := r||jsonb_build_object('situacao','novo'); end loop;
  return r; end $$;
revoke all on function public.importar_contatos(text,jsonb,uuid,text,boolean) from public, anon;
grant execute on function public.importar_contatos(text,jsonb,uuid,text,boolean) to authenticated;
