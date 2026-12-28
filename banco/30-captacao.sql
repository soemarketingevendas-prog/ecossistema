-- Captação: campanhas, formulário público que vira card, autorização de contato e junção de contatos repetidos.
-- Rode depois do 28. Vale para teste e produção. Só formulario() e enviar_formulario() atendem quem não tem login.

create table public.captacao_lgpd (empresa_id text primary key references public.empresas on delete cascade,
  texto text not null check (texto=trim(texto) and length(texto) between 20 and 1000), politica text not null check (politica ~ '^https://[^\s<>"'']+\.[^\s<>"'']+$' and length(politica)<=300),
  ofertas text not null check (ofertas=trim(ofertas) and length(ofertas) between 10 and 300), alterado_por text, alterado_em timestamptz not null default now());
-- Funil, etapa e produto podem ser apagados depois: o envio procura outro lugar em vez de perder o lead.
create table public.campanhas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  codigo text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,12), nome text not null check (nome=trim(nome) and length(nome) between 2 and 80), oferta text not null check (oferta=trim(oferta) and length(oferta) between 2 and 120),
  funil_id uuid references public.funis on delete set null, etapa_id uuid references public.funil_etapas on delete set null, produto_id uuid references public.produtos on delete set null,
  responsavel text, etiquetas uuid[] not null default '{}', perguntas jsonb not null default '[]', agradecimento text not null check (length(agradecimento) between 2 and 300), whatsapp text check (whatsapp ~ '^\d{10,15}$'),
  ativa boolean not null default false, criado_por text, criado_em timestamptz not null default now(), unique (empresa_id, nome));
create table public.captacao_envios (id uuid primary key default gen_random_uuid(), empresa_id text not null, campanha_id uuid not null references public.campanhas on delete cascade, campanha text not null,
  contato_id uuid not null, negocio_id uuid references public.negocios on delete set null, gerou_card boolean not null, nome text not null, telefone text not null, telefone_chave text not null, email text, cidade text,
  respostas jsonb not null default '[]', canal text not null, origem jsonb not null default '{}', aceite text not null, politica text not null, ofertas text, criado_em timestamptz not null default now(),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade);
create index on public.captacao_envios(contato_id, criado_em); create index on public.captacao_envios(campanha_id, criado_em); create index on public.captacao_envios(negocio_id);
-- O endereço de quem envia só fica embaralhado, com um segredo que ninguém lê, e sai depois de um dia.
create table public.captacao_limites (quem text, campanha_id uuid not null references public.campanhas on delete cascade, em timestamptz not null default now());
create index on public.captacao_limites(quem, em); create index on public.captacao_limites(campanha_id, em);
create table public.captacao_segredo (unico boolean primary key default true check (unico), valor text not null default gen_random_uuid()::text||gen_random_uuid()::text);
insert into public.captacao_segredo default values;
alter table public.contatos add column repetido_de uuid references public.contatos on delete set null;
create index on public.contatos(repetido_de) where repetido_de is not null; create index on public.contatos(empresa_id, email);

create function public.cuida_da_captacao(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.pode_mod(p_empresa,'crm','admin','gestor_comercial','trafego') and not public.modulo_ligado(p_empresa,'aulas') $$;
-- Quem recebe lead: precisa enxergar o contato para atender.
create function public.pode_atender(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.acessos a where a.empresa_id=p_empresa and a.email=p_email and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and (a.perfil in ('admin','socio','gestor_comercial','comercial','suporte') or public.perfis_liberados(a.cargo_id,a.departamentos,false) && array['comercial','suporte']::public.perfil[])) $$;
create function public.etapa_de_entrada(p_funil uuid, p_etapa uuid) returns uuid language sql stable security definer set search_path='' as $$
  select id from public.funil_etapas where funil_id=p_funil and tipo='aberta' and not automatica and not exige_data order by (id=p_etapa) is true desc, ordem limit 1 $$;
create function public.versao_lgpd(l public.captacao_lgpd) returns text language sql immutable set search_path='' as $$ select md5(l.texto||'|'||l.politica||'|'||l.ofertas) $$;

-- Tudo o que a tela Captação usa, sem nenhum dado de lead: o gestor de tráfego recebe só contagens.
create function public.captacao_da(p_empresa text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'campanhas', coalesce((select jsonb_agg(to_jsonb(k)-'empresa_id'||jsonb_build_object(
        'leads',(select count(distinct v.contato_id) from public.captacao_envios v where v.campanha_id=k.id),
        'vendas',(select count(distinct n.id) from public.captacao_envios v join public.negocios n on n.id=v.negocio_id join public.funis f on f.id=n.funil_id where v.campanha_id=k.id and v.gerou_card and n.situacao='ganho' and f.modelo is distinct from 'prospeccao')) order by k.ativa desc, k.criado_em desc) from public.campanhas k where k.empresa_id=p_empresa),'[]'),
    'lgpd', (select jsonb_build_object('texto',l.texto,'politica',l.politica,'ofertas',l.ofertas) from public.captacao_lgpd l where l.empresa_id=p_empresa),
    'marca', (select e.marca_id from public.empresas e where e.id=p_empresa),
    'funis', coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'nome',f.nome,'etapas',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.ordem),'[]') from public.funil_etapas t where t.funil_id=f.id and t.tipo='aberta' and not t.automatica and not t.exige_data)) order by f.ordem,f.nome) from public.funis f where f.empresa_id=p_empresa and f.ativo),'[]'),
    'produtos', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome) order by p.nome) from public.produtos p where p.empresa_id=p_empresa and p.ativo),'[]'),
    'etiquetas', coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.nome) from public.etiquetas t where t.empresa_id=p_empresa),'[]'),
    'campos', coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,'opcoes',c.opcoes) order by c.ordem,c.nome) from public.campos c where c.empresa_id=p_empresa and c.alvo='negocio'),'[]'),
    'pessoas', coalesce((select jsonb_agg(distinct a.email) from public.acessos a where a.empresa_id=p_empresa and public.pode_atender(p_empresa,a.email)),'[]')); end $$;

-- p: id (só ao mudar), nome, oferta, funil, etapa, produto, responsavel, etiquetas, perguntas [{campo, obrigatoria}], agradecimento, whatsapp. campo é "email", "cidade" ou o id de um campo da ficha.
create function public.salvar_campanha(p_empresa text, p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare r uuid; f uuid := (p->>'funil')::uuid; et uuid := (p->>'etapa')::uuid; pr uuid := (p->>'produto')::uuid; quem text := lower(nullif(trim(p->>'responsavel'),'')); tags uuid[]; ps jsonb; begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  if length(coalesce(trim(p->>'nome'),''))<2 then raise exception 'Informe o nome da campanha'; end if;
  if length(coalesce(trim(p->>'oferta'),''))<2 then raise exception 'Informe a oferta'; end if;
  if not exists(select 1 from public.funis where id=f and empresa_id=p_empresa and ativo) then raise exception 'Escolha o funil'; end if;
  if et is null or public.etapa_de_entrada(f,et) is distinct from et then raise exception 'Escolha uma etapa aberta do funil'; end if;
  if pr is not null and not exists(select 1 from public.produtos where id=pr and empresa_id=p_empresa) then raise exception 'Produto não encontrado'; end if;
  if quem is not null and not public.pode_atender(p_empresa,quem) then raise exception 'Esta pessoa não atende nesta empresa'; end if;
  select coalesce(array_agg(t.id),'{}') into tags from public.etiquetas t where t.empresa_id=p_empresa and t.id::text in (select jsonb_array_elements_text(coalesce(p->'etiquetas','[]')));
  select coalesce(jsonb_agg(jsonb_build_object('campo',q.v->>'campo','obrigatoria',coalesce((q.v->>'obrigatoria')::boolean,false)) order by q.o),'[]') into ps from jsonb_array_elements(coalesce(p->'perguntas','[]')) with ordinality q(v,o);
  if jsonb_array_length(ps)>20 then raise exception 'Use no máximo 20 perguntas'; end if;
  if exists(select 1 from jsonb_array_elements(ps) q where q->>'campo' is null or (q->>'campo' not in ('email','cidade') and not exists(select 1 from public.campos c where c.id::text=q->>'campo' and c.empresa_id=p_empresa and c.alvo='negocio')))
    or (select count(distinct q->>'campo')<>count(*) from jsonb_array_elements(ps) q) then raise exception 'Confira as perguntas do formulário'; end if;
  if p->>'id' is null then
    insert into public.campanhas(empresa_id,nome,oferta,funil_id,etapa_id,produto_id,responsavel,etiquetas,perguntas,agradecimento,whatsapp,criado_por)
      values (p_empresa,trim(p->>'nome'),trim(p->>'oferta'),f,et,pr,quem,tags,ps,trim(p->>'agradecimento'),public.chave_telefone(p->>'whatsapp'),public.meu_email()) returning id into r;
  else
    update public.campanhas set nome=trim(p->>'nome'),oferta=trim(p->>'oferta'),funil_id=f,etapa_id=et,produto_id=pr,responsavel=quem,etiquetas=tags,perguntas=ps,agradecimento=trim(p->>'agradecimento'),whatsapp=public.chave_telefone(p->>'whatsapp')
      where id=(p->>'id')::uuid and empresa_id=p_empresa returning id into r;
    if r is null then raise exception 'Campanha não encontrada'; end if;
  end if; return r; end $$;
create function public.ligar_campanha(p_id uuid, p_ligar boolean) returns void language plpgsql security definer set search_path='' as $$ declare k public.campanhas; begin
  select * into k from public.campanhas where id=p_id for update;
  if k.id is null or public.cuida_da_captacao(k.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  if p_ligar and not exists(select 1 from public.captacao_lgpd where empresa_id=k.empresa_id) then raise exception 'Antes de ligar, a direção precisa cadastrar o texto de autorização e a política de privacidade'; end if;
  update public.campanhas set ativa=p_ligar where id=k.id; end $$;
create function public.salvar_lgpd(p_empresa text, p_texto text, p_politica text, p_ofertas text) returns void language plpgsql security definer set search_path='' as $$ begin
  if public.pode_mod(p_empresa,'crm','admin') is not true or public.modulo_ligado(p_empresa,'aulas') then raise exception 'Sem permissão'; end if;
  insert into public.captacao_lgpd(empresa_id,texto,politica,ofertas,alterado_por) values (p_empresa,trim(p_texto),trim(p_politica),trim(p_ofertas),public.meu_email())
    on conflict (empresa_id) do update set texto=excluded.texto,politica=excluded.politica,ofertas=excluded.ofertas,alterado_por=excluded.alterado_por,alterado_em=now(); end $$;

-- Daqui até o envio, quem chama não tem login.
create function public.campanha_aberta(p_codigo text) returns setof public.campanhas language sql stable security definer set search_path='' as $$
  select k.* from public.campanhas k join public.empresas e on e.id=k.empresa_id and e.ativa where k.codigo=p_codigo and k.ativa and public.modulo_ligado(k.empresa_id,'crm') $$;
create function public.formulario(p_codigo text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('empresa',e.nome,'marca',m.id,'cliente',e.tipo='cliente','cor',m.cor_destaque,'logo',case when e.tipo='propria' then m.logo_url end,'oferta',k.oferta,'agradecimento',k.agradecimento,'whatsapp',k.whatsapp,
    'texto',l.texto,'politica',l.politica,'ofertas',l.ofertas,'versao',public.versao_lgpd(l),
    'perguntas',coalesce((select jsonb_agg(jsonb_build_object('campo',q.v->>'campo','obrigatoria',q.v->'obrigatoria','nome',case q.v->>'campo' when 'email' then 'E-mail' when 'cidade' then 'Cidade' else c.nome end,'tipo',case q.v->>'campo' when 'email' then 'email' when 'cidade' then 'texto' else c.tipo end,'opcoes',c.opcoes) order by q.o)
      from jsonb_array_elements(k.perguntas) with ordinality q(v,o) left join public.campos c on c.id::text=q.v->>'campo' and c.empresa_id=k.empresa_id where c.id is not null or q.v->>'campo' in ('email','cidade')),'[]'))
  from public.campanha_aberta(p_codigo) k join public.empresas e on e.id=k.empresa_id join public.marcas m on m.id=e.marca_id join public.captacao_lgpd l on l.empresa_id=k.empresa_id $$;

-- p: nome, telefone, email, cidade, respostas {campo: texto}, aceite, versao, ofertas, extra (armadilha: gente não vê esse campo), origem. Quem envia recebe sempre a mesma resposta.
create function public.enviar_formulario(p_codigo text, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare k public.campanhas; l public.captacao_lgpd; c public.contatos; n public.negocios; x record; h jsonb := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}');
  ip text; nom text; fone text; chave text; mail text; cid text; v text; novas jsonb := '{}'; lidas jsonb := '[]'; o jsonb := '{}'; canal text; dono text; f uuid; et uuid; preco numeric; igual uuid; gerou boolean := false; resumo text; begin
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

  -- A mesma trava de salvar_contato: dois envios juntos entram um depois do outro.
  perform pg_advisory_xact_lock(hashtextextended(k.empresa_id||chave,0));
  if exists(select 1 from public.captacao_envios z where z.campanha_id=k.id and z.telefone_chave=chave and z.criado_em>now()-interval '10 minutes' and z.nome=nom and z.respostas=lidas and (z.email,z.cidade) is not distinct from (mail,cid) and (z.ofertas is not null)=((p->'ofertas') is not distinct from 'true'::jsonb)) then return; end if;
  select * into c from public.contatos where empresa_id=k.empresa_id and telefone_chave=chave for update;
  -- Fica com quem já cuida da pessoa. Quem saiu da empresa não segura o lead.
  select r.email into dono from (values (1,c.responsavel),(2,k.responsavel)) r(ordem,email) where r.email is not null and case r.ordem when 1 then exists(select 1 from public.acessos a where a.email=r.email and a.ativo and (a.empresa_id is null or a.empresa_id=k.empresa_id)) else public.pode_atender(k.empresa_id,r.email) end order by r.ordem limit 1;
  if c.id is null then
    if mail is not null then select z.id into igual from public.contatos z where z.empresa_id=k.empresa_id and z.email=mail order by z.criado_em limit 1; end if;
    insert into public.contatos(empresa_id,nome,telefone,email,cidade,origem,responsavel,repetido_de) values (k.empresa_id,nom,fone,mail,cid,canal,dono,igual) returning * into c;
  else
    update public.contatos set email=coalesce(email,mail), cidade=coalesce(nullif(trim(cidade),''),cid), origem=coalesce(nullif(nullif(trim(origem),''),'Não informada'),canal), responsavel=dono where id=c.id returning * into c; end if;
  insert into public.contato_etiquetas(empresa_id,contato_id,etiqueta_id) select k.empresa_id,c.id,t.id from public.etiquetas t where t.empresa_id=k.empresa_id and t.id=any(k.etiquetas) on conflict do nothing;

  select z.id into f from public.funis z where z.empresa_id=k.empresa_id and z.ativo order by (z.id=k.funil_id) is true desc, z.ordem, z.nome limit 1;
  et := public.etapa_de_entrada(f,k.etapa_id);
  select string_agg(E'\n'||(r->>'pergunta')||': '||(r->>'resposta'),'') into resumo from jsonb_array_elements(lidas||case when mail is null then '[]' else jsonb_build_array(jsonb_build_object('pergunta','E-mail','resposta',mail)) end||case when cid is null then '[]' else jsonb_build_array(jsonb_build_object('pergunta','Cidade','resposta',cid)) end) r;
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
  insert into public.captacao_envios(empresa_id,campanha_id,campanha,contato_id,negocio_id,gerou_card,nome,telefone,telefone_chave,email,cidade,respostas,canal,origem,aceite,politica,ofertas)
    values (k.empresa_id,k.id,k.nome,c.id,n.id,gerou,nom,fone,chave,mail,cid,lidas,canal,o,l.texto,l.politica,case when (p->'ofertas') is not distinct from 'true'::jsonb then l.ofertas end);
  insert into public.captacao_limites(quem,campanha_id) values (ip,k.id); end $$;

-- Igual ao 01, mais a exceção de juntar_contatos().
create or replace function public.tg_negocio() returns trigger language plpgsql security definer set search_path='' as $$ declare e public.funil_etapas; f public.funis; k text; begin
  select * into e from public.funil_etapas where id=new.etapa_id; select * into f from public.funis where id=new.funil_id; new.responsavel := lower(new.responsavel);
  if tg_op='UPDATE' and (new.empresa_id<>old.empresa_id or (new.contato_id<>old.contato_id and current_setting('rota.juntando',true) is distinct from 'sim')) then raise exception 'O negócio não troca de contato'; end if;
  if tg_op='INSERT' or new.campos is distinct from old.campos then select x into k from jsonb_object_keys(new.campos) x where not exists(select 1 from public.campos c where c.empresa_id=new.empresa_id and c.alvo='negocio' and c.chave=x) limit 1;
    if k is not null then raise exception 'Campo não cadastrado: %', k; end if; end if;
  if e.tipo='perdido' and coalesce(trim(new.motivo_perda),'')='' then raise exception 'Informe o motivo da perda'; end if;
  if e.tipo<>'perdido' then new.motivo_perda := null; end if;
  if e.exige_data and new.proximo_contato is null then raise exception 'Informe a data para retomar'; end if;
  new.situacao := case e.tipo when 'aberta' then 'aberto' else e.tipo end;
  if tg_op='INSERT' or new.etapa_id is distinct from old.etapa_id then new.etapa_desde := now(); else new.etapa_desde := old.etapa_desde; end if;
  if new.situacao='aberto' then new.fechado_em := null; elsif tg_op='INSERT' or old.situacao<>new.situacao then new.fechado_em := now(); else new.fechado_em := old.fechado_em; end if;
  if f.recusa_repetido and new.situacao='aberto' and (tg_op='INSERT' or old.situacao<>'aberto' or old.funil_id<>new.funil_id) then
    perform pg_advisory_xact_lock(hashtextextended(new.contato_id::text||new.funil_id::text,0));
    if exists(select 1 from public.negocios n where n.contato_id=new.contato_id and n.funil_id=new.funil_id and n.situacao='aberto' and n.id<>new.id) then raise exception 'Este contato já tem um negócio aberto neste funil'; end if; end if;
  if f.valor_por_produtos and tg_op='UPDATE' then new.valor := coalesce((select sum(quantidade*preco) from public.negocio_produtos where negocio_id=new.id),0); end if;
  return new; end $$;

-- Tudo do p_sai passa para o p_fica, e o p_sai some. O que o p_fica já tem não muda; o que sobra vai para a observação.
create function public.juntar_contatos(p_fica uuid, p_sai uuid) returns void language plpgsql security definer set search_path='' as $$ declare a public.contatos; b public.contatos; begin
  perform 1 from public.contatos where id in (p_fica,p_sai) order by id for update;
  select * into a from public.contatos where id=p_fica; select * into b from public.contatos where id=p_sai;
  if a.id is null or b.id is null or public.pode_mod(a.empresa_id,'crm','admin','gestor_comercial') is not true or public.pode_mod(b.empresa_id,'crm','admin','gestor_comercial') is not true then raise exception 'Sem permissão'; end if;
  if a.id=b.id or a.empresa_id<>b.empresa_id then raise exception 'Escolha dois contatos diferentes da mesma empresa'; end if;
  if public.modulo_ligado(a.empresa_id,'aulas') or exists(select 1 from public.alunos where contato_id=b.id) or exists(select 1 from public.acessos where contato_id=b.id) then raise exception 'Cadastro de aluno ainda não pode ser juntado'; end if;
  perform set_config('rota.juntando','sim',true);
  -- Num comando só: o agendamento aponta para o par negócio e contato.
  with m as (update public.negocios set contato_id=a.id where contato_id=b.id) update public.agendamentos set contato_id=a.id where contato_id=b.id;
  perform set_config('rota.juntando','',true);
  update public.tarefas set contato_id=a.id where contato_id=b.id; update public.reunioes set contato_id=a.id where contato_id=b.id;
  update public.ligacoes set contato_id=a.id where contato_id=b.id; update public.captacao_envios set contato_id=a.id where contato_id=b.id;
  -- Cada canal aceita uma conversa aberta por contato: a mais parada das duas é encerrada, com as mensagens guardadas.
  update public.conversas x set situacao='encerrada', encerrada_em=now() from public.conversas y where x.contato_id in (a.id,b.id) and y.contato_id in (a.id,b.id) and x.contato_id<>y.contato_id and x.canal_id=y.canal_id
    and x.situacao<>'encerrada' and y.situacao<>'encerrada' and (coalesce(x.ultima_mensagem_em,x.criado_em),x.id)<(coalesce(y.ultima_mensagem_em,y.criado_em),y.id);
  update public.conversas set contato_id=a.id where contato_id=b.id;
  insert into public.contato_etiquetas(empresa_id,contato_id,etiqueta_id) select empresa_id,a.id,etiqueta_id from public.contato_etiquetas where contato_id=b.id on conflict do nothing;
  update public.contatos set repetido_de=nullif(a.id,id) where repetido_de=b.id;
  delete from public.contatos where id=b.id;
  update public.contatos set telefone=coalesce(telefone,b.telefone), email=coalesce(email,b.email), cidade=coalesce(cidade,b.cidade), bairro=coalesce(bairro,b.bairro), origem=coalesce(nullif(origem,'Não informada'),b.origem,origem), responsavel=coalesce(responsavel,b.responsavel), criado_em=least(criado_em,b.criado_em),
    observacao=nullif(concat_ws(' / ',nullif(trim(observacao),''),nullif(trim(b.observacao),''),'Juntado com '||b.nome||coalesce(', '||nullif(concat_ws(', ',case when telefone_chave<>b.telefone_chave then b.telefone end,case when email<>b.email then b.email end,case when cidade<>b.cidade then b.cidade end),''),'')),''),
    campos=coalesce((select jsonb_object_agg(t.key,t.value) from jsonb_each(b.campos||campos) t where exists(select 1 from public.campos d where d.empresa_id=a.empresa_id and d.alvo='contato' and d.chave=t.key)),'{}') where id=a.id; end $$;

-- Origem obrigatória no cadastro feito à mão. A Via Direta tem cadastro próprio e fica como está.
create or replace function public.salvar_contato(p_empresa text, p_nome text, p_telefone text default null, p_email text default null, p_cidade text default null, p_bairro text default null, p_origem text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare c public.contatos; r uuid; eu text := public.meu_email(); begin
  if not public.pode_mod(p_empresa,'crm','admin','comercial','suporte') then raise exception 'Sem permissão'; end if;
  if coalesce(trim(p_nome),'')='' then raise exception 'Informe o nome'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_empresa||coalesce(public.chave_telefone(p_telefone),''),0));
  select * into c from public.contatos where empresa_id=p_empresa and telefone_chave=public.chave_telefone(p_telefone);
  if c.id is not null then
    if c.responsavel is not null and c.responsavel<>eu and not public.pode(p_empresa,'admin','suporte') then raise exception 'Este telefone já está com outra pessoa da equipe'; end if;
    update public.contatos set responsavel=coalesce(responsavel,case when public.pode(p_empresa,'admin','suporte') then null else eu end), email=coalesce(email,p_email), cidade=coalesce(cidade,p_cidade), bairro=coalesce(bairro,p_bairro), origem=coalesce(origem,p_origem) where id=c.id; return c.id; end if;
  if coalesce(trim(p_origem),'')='' and not public.modulo_ligado(p_empresa,'aulas') then raise exception 'Informe a origem'; end if;
  insert into public.contatos(empresa_id,nome,telefone,email,cidade,bairro,origem,responsavel) values (p_empresa,trim(p_nome),nullif(trim(p_telefone),''),p_email,p_cidade,p_bairro,p_origem,eu) returning id into r; return r; end $$;
create function public.tg_contato_origem() returns trigger language plpgsql set search_path='' as $$ begin
  if current_user='authenticated' and coalesce(trim(new.origem),'')='' and (tg_op='INSERT' or coalesce(trim(old.origem),'')<>'') and not public.modulo_ligado(new.empresa_id,'aulas') then raise exception 'Informe a origem'; end if; return new; end $$;
create trigger contato_origem before insert or update on public.contatos for each row execute function public.tg_contato_origem();
update public.contatos c set origem='Não informada' where coalesce(trim(c.origem),'')='' and not public.modulo_ligado(c.empresa_id,'aulas');

create trigger auditar after insert or update or delete on public.campanhas for each row execute function public.tg_auditoria();
create trigger auditar after insert or update or delete on public.captacao_lgpd for each row execute function public.tg_auditoria();
do $$ declare t text; f text; begin
  foreach t in array array['captacao_lgpd','campanhas','captacao_envios','captacao_limites','captacao_segredo'] loop
    execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public, anon, authenticated',t); end loop;
  foreach f in array array['cuida_da_captacao(text)','pode_atender(text,text)','etapa_de_entrada(uuid,uuid)','versao_lgpd(public.captacao_lgpd)','captacao_da(text)','salvar_campanha(text,jsonb)','ligar_campanha(uuid,boolean)','salvar_lgpd(text,text,text,text)','campanha_aberta(text)','formulario(text)','enviar_formulario(text,jsonb)','juntar_contatos(uuid,uuid)','tg_contato_origem()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  foreach f in array array['captacao_da(text)','salvar_campanha(text,jsonb)','ligar_campanha(uuid,boolean)','salvar_lgpd(text,text,text,text)','formulario(text)','enviar_formulario(text,jsonb)','juntar_contatos(uuid,uuid)'] loop execute format('grant execute on function public.%s to authenticated',f); end loop;
  grant execute on function public.formulario(text), public.enviar_formulario(text,jsonb) to anon;
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.captacao_lgpd, public.campanhas, public.captacao_envios to service_role'; end if; end $$;
-- O envio segue quem enxerga o contato. Ninguém grava nem muda direto: é a prova do que a pessoa aceitou.
grant select on public.captacao_envios to authenticated;
create policy ve on public.captacao_envios for select to authenticated using (exists(select 1 from public.contatos c where c.id=contato_id));
