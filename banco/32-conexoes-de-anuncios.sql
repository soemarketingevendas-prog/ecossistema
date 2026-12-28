-- Conexões de anúncios: o lead do formulário da Meta, do Google ou de outra plataforma entra na hora, pelo mesmo caminho do formulário do site.
-- Rode depois do 30. Vale para teste e produção. Sem login, além das duas do 30, só atendem receber_lead() e entrada_meta(), e as duas pedem um segredo.

create table public.captacao_entradas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade, campanha_id uuid not null references public.campanhas on delete cascade,
  plataforma text not null check (plataforma in ('google','meta','outra')), nome text not null check (nome=trim(nome) and length(nome) between 2 and 120),
  chave text not null default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''), pagina text, formulario text, servidor text,
  ativa boolean not null default true, teste_em timestamptz, ultimo_em timestamptz, recebidos integer not null default 0, erro text, erro_em timestamptz, criado_por text, criado_em timestamptz not null default now(),
  check ((plataforma='meta')=(pagina is not null and formulario is not null)));
create unique index on public.captacao_entradas(pagina, formulario) where plataforma='meta';
create index on public.captacao_entradas(campanha_id);
-- A chave da página da Meta fica no cofre.
create table public.captacao_entrada_chaves (entrada_id uuid primary key references public.captacao_entradas on delete cascade, cofre_id uuid not null);
-- responsavel: quem ficou com o lead na chegada. É por ele que a tela decide quem recebe o aviso.
alter table public.captacao_envios add column entrada_id uuid references public.captacao_entradas on delete set null, add column externo text, add column responsavel text;
create unique index on public.captacao_envios(entrada_id, externo) where externo is not null;
alter publication supabase_realtime add table public.captacao_envios;

-- "Só eu", "só_eu" e "SO EU " precisam casar: a Meta manda as opções nesse formato.
create function public.so_letras(t text) returns text language sql immutable set search_path='' as $$ select trim(both '_' from regexp_replace(lower(coalesce(t,'')),'[^[:alnum:]]+','_','g')) $$;

-- O miolo do enviar_formulario() do 30, agora comum ao formulário e às plataformas. Devolve o envio; nulo se for repetição.
create function public.entrar_lead(k public.campanhas, nom text, fone text, mail text, cid text, novas jsonb, lidas jsonb, canal text, o jsonb, p_aceite text, p_politica text, p_ofertas text, p_entrada uuid default null, p_externo text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare chave text := public.chave_telefone(fone); c public.contatos; n public.negocios; dono text; f uuid; et uuid; preco numeric; igual uuid; gerou boolean := false; resumo text; r uuid; begin
  -- A mesma trava de salvar_contato: dois envios juntos entram um depois do outro.
  perform pg_advisory_xact_lock(hashtextextended(k.empresa_id||chave,0));
  if p_externo is not null and exists(select 1 from public.captacao_envios z where z.entrada_id=p_entrada and z.externo=p_externo) then return null; end if;
  if exists(select 1 from public.captacao_envios z where z.campanha_id=k.id and z.telefone_chave=chave and z.criado_em>now()-interval '10 minutes' and z.nome=nom and z.respostas=lidas and (z.email,z.cidade) is not distinct from (mail,cid) and (z.ofertas is not null)=(p_ofertas is not null)) then return null; end if;
  select * into c from public.contatos where empresa_id=k.empresa_id and telefone_chave=chave for update;
  -- Fica com quem já cuida da pessoa. Quem saiu da empresa não segura o lead.
  select x.email into dono from (values (1,c.responsavel),(2,k.responsavel)) x(ordem,email) where x.email is not null and case x.ordem when 1 then exists(select 1 from public.acessos a where a.email=x.email and a.ativo and (a.empresa_id is null or a.empresa_id=k.empresa_id)) else public.pode_atender(k.empresa_id,x.email) end order by x.ordem limit 1;
  if c.id is null then
    if mail is not null then select z.id into igual from public.contatos z where z.empresa_id=k.empresa_id and z.email=mail order by z.criado_em limit 1; end if;
    insert into public.contatos(empresa_id,nome,telefone,email,cidade,origem,responsavel,repetido_de) values (k.empresa_id,nom,fone,mail,cid,canal,dono,igual) returning * into c;
  else
    update public.contatos set email=coalesce(email,mail), cidade=coalesce(nullif(trim(cidade),''),cid), origem=coalesce(nullif(nullif(trim(origem),''),'Não informada'),canal), responsavel=dono where id=c.id returning * into c; end if;
  insert into public.contato_etiquetas(empresa_id,contato_id,etiqueta_id) select k.empresa_id,c.id,t.id from public.etiquetas t where t.empresa_id=k.empresa_id and t.id=any(k.etiquetas) on conflict do nothing;

  select z.id into f from public.funis z where z.empresa_id=k.empresa_id and z.ativo order by (z.id=k.funil_id) is true desc, z.ordem, z.nome limit 1;
  et := public.etapa_de_entrada(f,k.etapa_id);
  select string_agg(E'\n'||(x->>'pergunta')||': '||(x->>'resposta'),'') into resumo from jsonb_array_elements(lidas||case when mail is null then '[]' else jsonb_build_array(jsonb_build_object('pergunta','E-mail','resposta',mail)) end||case when cid is null then '[]' else jsonb_build_array(jsonb_build_object('pergunta','Cidade','resposta',cid)) end) x;
  select * into n from public.negocios where contato_id=c.id and funil_id=f and situacao='aberto' order by criado_em desc limit 1 for update;
  if n.id is not null then
    if exists(select 1 from public.acessos a where a.email=n.responsavel and a.ativo and (a.empresa_id is null or a.empresa_id=k.empresa_id)) then dono := n.responsavel; end if;
    -- O que a equipe escreveu vale mais. Sai a resposta de campo já apagado, que o banco recusaria.
    update public.negocios set responsavel=dono, campos=novas||coalesce((select jsonb_object_agg(t.key,t.value) from jsonb_each(n.campos) t where t.value not in ('null','""') and exists(select 1 from public.campos d where d.empresa_id=k.empresa_id and d.alvo='negocio' and d.chave=t.key)),'{}') where id=n.id;
    insert into public.negocio_historico(negocio_id,tipo,texto) values (n.id,'nota','Enviou de novo o formulário '||k.nome||coalesce(resumo,''));
  elsif et is not null then
    select z.preco into preco from public.produtos z where z.id=k.produto_id and z.empresa_id=k.empresa_id and z.ativo;
    insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,valor,responsavel,campos) values (k.empresa_id,c.id,f,et,c.nome,coalesce(preco,0),dono,novas) returning * into n;
    if preco is not null then insert into public.negocio_produtos(empresa_id,negocio_id,produto_id,preco) values (k.empresa_id,n.id,k.produto_id,preco); end if;
    insert into public.negocio_historico(negocio_id,tipo,texto) values (n.id,'nota','Chegou pelo formulário '||k.nome||coalesce(resumo,''));
    gerou := true; end if;
  if dono is not null and not exists(select 1 from public.tarefas t where t.contato_id=c.id and t.negocio_id is not distinct from n.id and t.responsavel=dono and t.feita_em is null and t.titulo like 'Atender: %') then
    insert into public.tarefas(empresa_id,contato_id,negocio_id,titulo,vence_em,responsavel) values (k.empresa_id,c.id,n.id,'Atender: '||c.nome,now()+interval '1 hour',dono); end if;
  insert into public.captacao_envios(empresa_id,campanha_id,campanha,contato_id,negocio_id,gerou_card,nome,telefone,telefone_chave,email,cidade,respostas,canal,origem,aceite,politica,ofertas,entrada_id,externo,responsavel)
    values (k.empresa_id,k.id,k.nome,c.id,n.id,gerou,nom,fone,chave,mail,cid,lidas,canal,o,p_aceite,p_politica,p_ofertas,p_entrada,p_externo,dono) returning id into r;
  return r; end $$;

-- Igual ao 30 até conferir as respostas; a entrada no funil passou para entrar_lead().
create or replace function public.enviar_formulario(p_codigo text, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare k public.campanhas; l public.captacao_lgpd; x record; h jsonb := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}');
  ip text; nom text; fone text; chave text; mail text; cid text; v text; novas jsonb := '{}'; lidas jsonb := '[]'; o jsonb := '{}'; canal text; begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>20000 then raise exception 'Não foi possível enviar. Confira as respostas'; end if;
  if coalesce(p->>'extra','')<>'' then return; end if;
  select * into k from public.campanha_aberta(p_codigo); if k.id is null then raise exception 'Este formulário não está mais disponível'; end if;
  select * into l from public.captacao_lgpd where empresa_id=k.empresa_id; if l.empresa_id is null then raise exception 'Este formulário não está mais disponível'; end if;

  -- cf-connecting-ip é escrito pela rede do Supabase: quem envia não consegue trocar.
  ip := coalesce(nullif(h->>'cf-connecting-ip',''),nullif(trim(split_part(h->>'x-forwarded-for',',',1)),''));
  if ip is not null then ip := encode(sha256(convert_to(ip||(select valor from public.captacao_segredo),'UTF8')),'hex'); end if;
  delete from public.captacao_limites where em<now()-interval '1 day';
  if (ip is not null and (select count(*) from public.captacao_limites z where z.quem=ip and z.em>now()-interval '10 minutes')>=10)
    or (select count(*) from public.captacao_limites z where z.campanha_id=k.id and z.em>now()-interval '1 hour')>=300 then raise exception 'Recebemos muitos envios em pouco tempo. Tente de novo mais tarde'; end if;

  nom := regexp_replace(trim(coalesce(p->>'nome','')),'\s+',' ','g'); if length(nom) not between 2 and 120 then raise exception 'Informe o seu nome'; end if;
  fone := trim(coalesce(p->>'telefone','')); chave := public.chave_telefone(fone);
  if length(fone)>30 or chave is null or not (case when fone like '+%' and chave not like '55%' then length(chave) between 8 and 15 else chave ~ '^55\d{10,11}$' end) then raise exception 'Confira o WhatsApp, com o DDD'; end if;
  for x in select q.v->>'campo' campo, (q.v->>'obrigatoria')::boolean obrigatoria, d.chave, d.nome, d.tipo, d.opcoes from jsonb_array_elements(k.perguntas) with ordinality q(v,o)
      left join public.campos d on d.id::text=q.v->>'campo' and d.empresa_id=k.empresa_id where d.id is not null or q.v->>'campo' in ('email','cidade') order by q.o loop
    v := nullif(trim(case when x.campo in ('email','cidade') then p->>x.campo when jsonb_typeof(p->'respostas')='object' then p->'respostas'->>x.campo end),'');
    x.nome := case x.campo when 'email' then 'E-mail' when 'cidade' then 'Cidade' else x.nome end;
    if v is null then if x.obrigatoria then raise exception 'Responda: %',x.nome; end if; continue; end if;
    if x.campo='email' then mail := lower(v); if length(v)>160 or v !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Confira o e-mail'; end if; continue; end if;
    if x.campo='cidade' then cid := v; if length(v)>80 then raise exception 'Confira a cidade'; end if; continue; end if;
    if not (case x.tipo when 'numero' then v ~ '^-?[\d.]{1,20}(,\d{1,6})?$' when 'data' then v ~ '^[12]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' when 'sim_nao' then v in ('sim','nao') when 'lista' then v=any(x.opcoes) else length(v)<=500 end) is true then raise exception 'Confira a resposta: %',x.nome; end if;
    novas := novas||jsonb_build_object(x.chave,v);
    lidas := lidas||jsonb_build_object('pergunta',x.nome,'resposta',case x.tipo when 'sim_nao' then case v when 'sim' then 'Sim' else 'Não' end when 'data' then substr(v,9,2)||'/'||substr(v,6,2)||'/'||substr(v,1,4) else v end);
  end loop;
  if (p->'aceite') is distinct from 'true'::jsonb then raise exception 'Marque a autorização para continuar'; end if;
  if p->>'versao' is distinct from public.versao_lgpd(l) then raise exception 'O texto da autorização mudou. Leia e marque de novo' using errcode='RT409'; end if;

  if jsonb_typeof(p->'origem')='object' then
    select coalesce(jsonb_object_agg(t.key,left(case when t.key in ('referencia','pagina') then split_part(split_part(t.value,'?',1),'#',1) else t.value end,300)),'{}') into o from jsonb_each_text(p->'origem') t
      where t.key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','gbraid','wbraid','ttclid','referencia','pagina') and trim(t.value)<>''; end if;
  if h ? 'user-agent' then o := o||jsonb_build_object('aparelho',case when h->>'user-agent' ~* 'mobi|android|iphone' then 'celular' else 'computador' end); end if;
  canal := case when o ? 'fbclid' or o->>'utm_source' ~* '^(fb|ig|meta|facebook|instagram)' then 'Meta' when o ?| array['gclid','gbraid','wbraid'] or o->>'utm_source' ~* '^(google|adwords|youtube)' then 'Google'
    when o ? 'ttclid' or o->>'utm_source' ~* '^tiktok' then 'TikTok' else 'Site' end;
  if public.entrar_lead(k,nom,fone,mail,cid,novas,lidas,canal,o,l.texto,l.politica,case when (p->'ofertas') is not distinct from 'true'::jsonb then l.ofertas end) is null then return; end if;
  insert into public.captacao_limites(quem,campanha_id) values (ip,k.id); end $$;

-- p: teste, externo (o número do lead na plataforma), nome, telefone, email, cidade, respostas [{pergunta, resposta}], origem.
-- Quem chama é o serviço dos avisos, e a chave da entrada é a senha. Devolve negado, teste, ok, repetido ou erro; o erro fica na entrada, para a gestão ver.
create function public.receber_lead(p_entrada uuid, p_chave text, p jsonb) returns text language plpgsql security definer set search_path='' as $$
declare e public.captacao_entradas; k public.campanhas; l public.captacao_lgpd; x record; nom text; fone text; chave text; mail text; cid text; v text; novas jsonb := '{}'; lidas jsonb := '[]'; o jsonb := '{}'; canal text; falha text; begin
  select * into e from public.captacao_entradas where id=p_entrada for update;
  if e.id is null or p_chave is null or e.chave<>p_chave then return 'negado'; end if;
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>20000 then falha := 'Chegou um aviso que não deu para ler';
  elsif (p->'teste') is not distinct from 'true'::jsonb then update public.captacao_entradas set teste_em=now() where id=e.id; return 'teste';
  elsif not e.ativa then falha := 'Chegou um lead com a entrada desligada. Ele não entrou: confira na plataforma';
  else
    select a.* into k from public.campanhas z, lateral public.campanha_aberta(z.codigo) a where z.id=e.campanha_id;
    select * into l from public.captacao_lgpd where empresa_id=e.empresa_id;
    fone := left(trim(coalesce(p->>'telefone','')),30); chave := public.chave_telefone(fone);
    if k.id is null or l.empresa_id is null then falha := 'Chegou um lead com a campanha desligada. Ele não entrou: confira na plataforma';
    elsif chave is null or not (case when fone like '+%' and chave not like '55%' then length(chave) between 8 and 15 else chave ~ '^55\d{10,11}$' end) then falha := 'Chegou um lead sem WhatsApp válido. Ele não entrou: confira na plataforma'; end if;
  end if;
  if falha is not null then update public.captacao_entradas set erro=falha, erro_em=now() where id=e.id; return 'erro'; end if;

  nom := left(regexp_replace(trim(coalesce(p->>'nome','')),'\s+',' ','g'),120); if length(nom)<2 then nom := 'Sem nome'; end if;
  mail := lower(nullif(trim(p->>'email'),'')); if length(mail)>160 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then mail := null; end if;
  cid := nullif(left(trim(p->>'cidade'),80),'');
  -- A resposta entra no campo da ficha que tiver o nome da pergunta e couber no tipo dele. Toda resposta vai para a nota da oportunidade.
  for x in select left(trim(q.v->>'pergunta'),120) pergunta, left(trim(q.v->>'resposta'),500) resposta, d.chave, d.tipo, d.opcoes
      from jsonb_array_elements(case when jsonb_typeof(p->'respostas')='array' then p->'respostas' else '[]'::jsonb end) with ordinality q(v,ordem)
      left join lateral (select d.chave, d.tipo, d.opcoes from public.campos d where d.empresa_id=k.empresa_id and d.alvo='negocio' and public.so_letras(q.v->>'pergunta') in (public.so_letras(d.nome),d.chave) order by d.ordem limit 1) d on true
      where q.ordem<=30 order by q.ordem loop
    if coalesce(x.pergunta,'')='' or coalesce(x.resposta,'')='' then continue; end if;
    lidas := lidas||jsonb_build_object('pergunta',x.pergunta,'resposta',x.resposta);
    v := case x.tipo when 'sim_nao' then case when public.so_letras(x.resposta) in ('sim','yes','true') then 'sim' when public.so_letras(x.resposta) in ('não','nao','no','false') then 'nao' end
      when 'lista' then (select op from unnest(x.opcoes) op where public.so_letras(op)=public.so_letras(x.resposta) limit 1)
      when 'numero' then case when x.resposta ~ '^-?[\d.]{1,20}(,\d{1,6})?$' then x.resposta end
      when 'data' then case when x.resposta ~ '^[12]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' then x.resposta end else x.resposta end;
    if x.chave is not null and v is not null then novas := novas||jsonb_build_object(x.chave,v); end if;
  end loop;
  if jsonb_typeof(p->'origem')='object' then
    select coalesce(jsonb_object_agg(t.key,left(t.value,300)),'{}') into o from jsonb_each_text(p->'origem') t where t.key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','gclid','conjunto','formulario') and trim(t.value)<>''; end if;
  canal := case e.plataforma when 'meta' then 'Meta' when 'google' then 'Google' else e.nome end;
  if public.entrar_lead(k,nom,fone,mail,cid,novas,lidas,canal,o,'Autorizado no formulário de anúncio: '||canal,l.politica,null,e.id,nullif(left(trim(p->>'externo'),200),'')) is null then return 'repetido'; end if;
  update public.captacao_entradas set ultimo_em=now(), recebidos=recebidos+1 where id=e.id; return 'ok'; end $$;

-- p_servidor: a prova que o serviço dos avisos deixou ao ligar a entrada. Sem ela, ninguém lê a chave da página.
create function public.entrada_meta(p_pagina text, p_formulario text, p_servidor text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',e.id,'chave',e.chave,'token',s.decrypted_secret) from public.captacao_entradas e join public.captacao_entrada_chaves c on c.entrada_id=e.id join vault.decrypted_secrets s on s.id=c.cofre_id
  where e.plataforma='meta' and e.pagina=p_pagina and e.formulario=p_formulario and e.servidor is not null and e.servidor=p_servidor $$;

create function public.salvar_entrada(p_campanha uuid, p_plataforma text, p_nome text default null) returns uuid language plpgsql security definer set search_path='' as $$ declare k public.campanhas; r uuid; begin
  select * into k from public.campanhas where id=p_campanha;
  if k.id is null or public.cuida_da_captacao(k.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  if p_plataforma is null or p_plataforma not in ('google','outra') then raise exception 'Escolha a plataforma'; end if;
  if p_plataforma='outra' and length(coalesce(trim(p_nome),''))<2 then raise exception 'Informe o nome da plataforma'; end if;
  insert into public.captacao_entradas(empresa_id,campanha_id,plataforma,nome,criado_por) values (k.empresa_id,k.id,p_plataforma,case p_plataforma when 'google' then 'Google Ads' else trim(p_nome) end,public.meu_email()) returning id into r;
  return r; end $$;
-- Quem chama é o serviço dos avisos, com o login da pessoa, depois de a Meta confirmar a página.
create function public.ligar_meta(p_campanha uuid, p_pagina text, p_formulario text, p_nome text, p_token text, p_servidor text) returns uuid language plpgsql security definer set search_path='' as $$
declare k public.campanhas; e public.captacao_entradas; v uuid; begin
  select * into k from public.campanhas where id=p_campanha;
  if k.id is null or public.cuida_da_captacao(k.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  if coalesce(p_pagina,'') !~ '^\d{5,25}$' or coalesce(p_formulario,'') !~ '^\d{5,25}$' or length(coalesce(p_token,'')) not between 20 and 1000 or coalesce(p_servidor,'') !~ '^[0-9a-f]{64}$' or length(coalesce(trim(p_nome),''))<2 then raise exception 'Não foi possível ligar este formulário da Meta'; end if;
  select * into e from public.captacao_entradas where plataforma='meta' and pagina=p_pagina and formulario=p_formulario for update;
  if e.id is not null and e.empresa_id<>k.empresa_id then raise exception 'Este formulário da Meta já está ligado em outra empresa'; end if;
  if e.id is null then insert into public.captacao_entradas(empresa_id,campanha_id,plataforma,nome,pagina,formulario,servidor,criado_por) values (k.empresa_id,k.id,'meta',left(trim(p_nome),120),p_pagina,p_formulario,p_servidor,public.meu_email()) returning * into e;
  else update public.captacao_entradas set campanha_id=k.id, nome=left(trim(p_nome),120), servidor=p_servidor, ativa=true where id=e.id; end if;
  select cofre_id into v from public.captacao_entrada_chaves where entrada_id=e.id;
  if v is null then insert into public.captacao_entrada_chaves values (e.id,vault.create_secret(p_token,'captacao_'||e.id)); else perform vault.update_secret(v,p_token); end if;
  return e.id; end $$;
create function public.ligar_entrada(p_id uuid, p_ligar boolean) returns void language plpgsql security definer set search_path='' as $$ declare e public.captacao_entradas; begin
  select * into e from public.captacao_entradas where id=p_id;
  if e.id is null or public.cuida_da_captacao(e.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  update public.captacao_entradas set ativa=coalesce(p_ligar,false) where id=e.id; end $$;
create function public.apagar_entrada(p_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare e public.captacao_entradas; v uuid; begin
  select * into e from public.captacao_entradas where id=p_id;
  if e.id is null or public.cuida_da_captacao(e.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  select cofre_id into v from public.captacao_entrada_chaves where entrada_id=e.id;
  delete from public.captacao_entradas where id=e.id;
  if v is not null then delete from vault.secrets where id=v; end if; end $$;

-- Igual ao 30, com as entradas de cada campanha. A chave da entrada só deixa enviar lead para a própria campanha.
create or replace function public.captacao_da(p_empresa text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'campanhas', coalesce((select jsonb_agg(to_jsonb(k)-'empresa_id'||jsonb_build_object(
        'leads',(select count(distinct v.contato_id) from public.captacao_envios v where v.campanha_id=k.id),
        'vendas',(select count(distinct n.id) from public.captacao_envios v join public.negocios n on n.id=v.negocio_id join public.funis f on f.id=n.funil_id where v.campanha_id=k.id and v.gerou_card and n.situacao='ganho' and f.modelo is distinct from 'prospeccao'),
        'entradas',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'plataforma',e.plataforma,'nome',e.nome,'chave',case when e.plataforma<>'meta' then e.chave end,'ativa',e.ativa,'teste_em',e.teste_em,'ultimo_em',e.ultimo_em,'recebidos',e.recebidos,'erro',e.erro,'erro_em',e.erro_em) order by e.criado_em) from public.captacao_entradas e where e.campanha_id=k.id),'[]')) order by k.ativa desc, k.criado_em desc) from public.campanhas k where k.empresa_id=p_empresa),'[]'),
    'lgpd', (select jsonb_build_object('texto',l.texto,'politica',l.politica,'ofertas',l.ofertas) from public.captacao_lgpd l where l.empresa_id=p_empresa),
    'marca', (select e.marca_id from public.empresas e where e.id=p_empresa),
    'funis', coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'nome',f.nome,'etapas',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.ordem),'[]') from public.funil_etapas t where t.funil_id=f.id and t.tipo='aberta' and not t.automatica and not t.exige_data)) order by f.ordem,f.nome) from public.funis f where f.empresa_id=p_empresa and f.ativo),'[]'),
    'produtos', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome) order by p.nome) from public.produtos p where p.empresa_id=p_empresa and p.ativo),'[]'),
    'etiquetas', coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.nome) from public.etiquetas t where t.empresa_id=p_empresa),'[]'),
    'campos', coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,'opcoes',c.opcoes) order by c.ordem,c.nome) from public.campos c where c.empresa_id=p_empresa and c.alvo='negocio'),'[]'),
    'pessoas', coalesce((select jsonb_agg(distinct a.email) from public.acessos a where a.empresa_id=p_empresa and public.pode_atender(p_empresa,a.email)),'[]')); end $$;

do $$ declare t text; f text; begin
  foreach t in array array['captacao_entradas','captacao_entrada_chaves'] loop
    execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public, anon, authenticated',t); end loop;
  foreach f in array array['so_letras(text)','entrar_lead(public.campanhas,text,text,text,text,jsonb,jsonb,text,jsonb,text,text,text,uuid,text)','receber_lead(uuid,text,jsonb)','entrada_meta(text,text,text)','salvar_entrada(uuid,text,text)','ligar_meta(uuid,text,text,text,text,text)','ligar_entrada(uuid,boolean)','apagar_entrada(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  foreach f in array array['receber_lead(uuid,text,jsonb)','entrada_meta(text,text,text)','salvar_entrada(uuid,text,text)','ligar_meta(uuid,text,text,text,text,text)','ligar_entrada(uuid,boolean)','apagar_entrada(uuid)'] loop execute format('grant execute on function public.%s to authenticated',f); end loop;
  grant execute on function public.receber_lead(uuid,text,jsonb), public.entrada_meta(text,text,text) to anon;
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.captacao_entradas to service_role'; end if; end $$;
