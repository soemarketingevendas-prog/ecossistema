-- Rodízio de leads: a campanha deixa de ter um responsável fixo e passa a ter uma fila. Cada lead novo vai para quem está há mais tempo sem receber.
-- Rode depois do 32. Vale para teste e produção. A coluna campanhas.responsavel fica com a primeira pessoa da fila, só para a tela antiga não se perder.

create table public.campanha_fila (campanha_id uuid not null references public.campanhas on delete cascade, email text not null check (email=lower(trim(email)) and email<>''), ordem integer not null, pausada boolean not null default false,
  recebeu_em timestamptz, recebidos integer not null default 0, primary key (campanha_id, email));
insert into public.campanha_fila(campanha_id,email,ordem) select k.id, lower(trim(k.responsavel)), 1 from public.campanhas k where nullif(trim(k.responsavel),'') is not null;

-- De quem é a vez. Pula quem está em pausa e quem perdeu o acesso à empresa. Nulo: ninguém disponível.
create function public.vez_da_fila(p_campanha uuid) returns text language sql stable security definer set search_path='' as $$
  select q.email from public.campanha_fila q join public.campanhas k on k.id=q.campanha_id where q.campanha_id=p_campanha and not q.pausada and public.pode_atender(k.empresa_id,q.email) order by q.recebeu_em nulls first, q.ordem limit 1 $$;

-- Igual ao 32, trocando o responsável da campanha pela vez da fila.
create or replace function public.entrar_lead(k public.campanhas, nom text, fone text, mail text, cid text, novas jsonb, lidas jsonb, canal text, o jsonb, p_aceite text, p_politica text, p_ofertas text, p_entrada uuid default null, p_externo text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare chave text := public.chave_telefone(fone); c public.contatos; n public.negocios; dono text; vez text; f uuid; et uuid; preco numeric; igual uuid; gerou boolean := false; resumo text; r uuid; begin
  -- A mesma trava de salvar_contato: dois envios juntos entram um depois do outro.
  perform pg_advisory_xact_lock(hashtextextended(k.empresa_id||chave,0));
  if p_externo is not null and exists(select 1 from public.captacao_envios z where z.entrada_id=p_entrada and z.externo=p_externo) then return null; end if;
  if exists(select 1 from public.captacao_envios z where z.campanha_id=k.id and z.telefone_chave=chave and z.criado_em>now()-interval '10 minutes' and z.nome=nom and z.respostas=lidas and (z.email,z.cidade) is not distinct from (mail,cid) and (z.ofertas is not null)=(p_ofertas is not null)) then return null; end if;
  select * into c from public.contatos where empresa_id=k.empresa_id and telefone_chave=chave for update;
  -- Fica com quem já cuida da pessoa, sem gastar a vez de ninguém. Quem saiu da empresa não segura o lead.
  if exists(select 1 from public.acessos a where a.email=c.responsavel and a.ativo and (a.empresa_id is null or a.empresa_id=k.empresa_id)) then dono := c.responsavel;
  else
    -- Trava da campanha: dois leads no mesmo instante não caem na mesma vez.
    perform pg_advisory_xact_lock(hashtextextended('fila'||k.id::text,0));
    vez := public.vez_da_fila(k.id); dono := vez;
    if vez is not null then update public.campanha_fila set recebeu_em=clock_timestamp(), recebidos=recebidos+1 where campanha_id=k.id and email=vez; end if;
  end if;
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

-- Igual ao 30, com a fila. p: id (só ao mudar), nome, oferta, funil, etapa, produto, fila [{email, pausada}], etiquetas, perguntas [{campo, obrigatoria}], agradecimento, whatsapp.
-- Sem "fila", vale o "responsavel" antigo como fila de uma pessoa. Quem continua na fila guarda a vez e a contagem.
create or replace function public.salvar_campanha(p_empresa text, p jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare r uuid; f uuid := (p->>'funil')::uuid; et uuid := (p->>'etapa')::uuid; pr uuid := (p->>'produto')::uuid; quem text := lower(nullif(trim(p->>'responsavel'),'')); tags uuid[]; ps jsonb;
  fila jsonb := case when jsonb_typeof(p->'fila')='array' then p->'fila' when quem is not null then jsonb_build_array(jsonb_build_object('email',quem)) else '[]'::jsonb end; begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  if length(coalesce(trim(p->>'nome'),''))<2 then raise exception 'Informe o nome da campanha'; end if;
  if length(coalesce(trim(p->>'oferta'),''))<2 then raise exception 'Informe a oferta'; end if;
  if not exists(select 1 from public.funis where id=f and empresa_id=p_empresa and ativo) then raise exception 'Escolha o funil'; end if;
  if et is null or public.etapa_de_entrada(f,et) is distinct from et then raise exception 'Escolha uma etapa aberta do funil'; end if;
  if pr is not null and not exists(select 1 from public.produtos where id=pr and empresa_id=p_empresa) then raise exception 'Produto não encontrado'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('email',z.email,'pausada',z.pausada) order by z.o),'[]') into fila from (
    select distinct on (lower(trim(q.v->>'email'))) lower(trim(q.v->>'email')) email, (q.v->'pausada') is not distinct from 'true'::jsonb pausada, q.o
    from jsonb_array_elements(fila) with ordinality q(v,o) where nullif(trim(q.v->>'email'),'') is not null order by 1, q.o) z;
  if jsonb_array_length(fila)>30 then raise exception 'Use no máximo 30 pessoas na fila'; end if;
  -- Quem já estava na fila e perdeu o acesso não impede salvar: o rodízio pula essa pessoa.
  if exists(select 1 from jsonb_array_elements(fila) q where not public.pode_atender(p_empresa,q->>'email') and not exists(select 1 from public.campanha_fila x join public.campanhas k on k.id=x.campanha_id where k.empresa_id=p_empresa and x.campanha_id::text=p->>'id' and x.email=q->>'email'))
    then raise exception 'Esta pessoa não atende nesta empresa'; end if;
  quem := fila->0->>'email';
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
  end if;
  delete from public.campanha_fila x where x.campanha_id=r and x.email not in (select q->>'email' from jsonb_array_elements(fila) q);
  insert into public.campanha_fila(campanha_id,email,ordem,pausada) select r, q.v->>'email', q.o, (q.v->>'pausada')::boolean from jsonb_array_elements(fila) with ordinality q(v,o)
    on conflict (campanha_id,email) do update set ordem=excluded.ordem, pausada=excluded.pausada;
  return r; end $$;

-- Igual ao 32, com a fila de cada campanha e de quem é a vez.
create or replace function public.captacao_da(p_empresa text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'campanhas', coalesce((select jsonb_agg(to_jsonb(k)-'empresa_id'||jsonb_build_object(
        'leads',(select count(distinct v.contato_id) from public.captacao_envios v where v.campanha_id=k.id),
        'vendas',(select count(distinct n.id) from public.captacao_envios v join public.negocios n on n.id=v.negocio_id join public.funis f on f.id=n.funil_id where v.campanha_id=k.id and v.gerou_card and n.situacao='ganho' and f.modelo is distinct from 'prospeccao'),
        'fila',coalesce((select jsonb_agg(jsonb_build_object('email',q.email,'pausada',q.pausada,'recebidos',q.recebidos,'atende',public.pode_atender(p_empresa,q.email)) order by q.ordem) from public.campanha_fila q where q.campanha_id=k.id),'[]'),
        'vez',public.vez_da_fila(k.id),
        'entradas',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'plataforma',e.plataforma,'nome',e.nome,'chave',case when e.plataforma<>'meta' then e.chave end,'ativa',e.ativa,'teste_em',e.teste_em,'ultimo_em',e.ultimo_em,'recebidos',e.recebidos,'erro',e.erro,'erro_em',e.erro_em) order by e.criado_em) from public.captacao_entradas e where e.campanha_id=k.id),'[]')) order by k.ativa desc, k.criado_em desc) from public.campanhas k where k.empresa_id=p_empresa),'[]'),
    'lgpd', (select jsonb_build_object('texto',l.texto,'politica',l.politica,'ofertas',l.ofertas) from public.captacao_lgpd l where l.empresa_id=p_empresa),
    'marca', (select e.marca_id from public.empresas e where e.id=p_empresa),
    'funis', coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'nome',f.nome,'etapas',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.ordem),'[]') from public.funil_etapas t where t.funil_id=f.id and t.tipo='aberta' and not t.automatica and not t.exige_data)) order by f.ordem,f.nome) from public.funis f where f.empresa_id=p_empresa and f.ativo),'[]'),
    'produtos', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome) order by p.nome) from public.produtos p where p.empresa_id=p_empresa and p.ativo),'[]'),
    'etiquetas', coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.nome) from public.etiquetas t where t.empresa_id=p_empresa),'[]'),
    'campos', coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,'opcoes',c.opcoes) order by c.ordem,c.nome) from public.campos c where c.empresa_id=p_empresa and c.alvo='negocio'),'[]'),
    'pessoas', coalesce((select jsonb_agg(distinct a.email) from public.acessos a where a.empresa_id=p_empresa and public.pode_atender(p_empresa,a.email)),'[]')); end $$;

alter table public.campanha_fila enable row level security;
revoke all on public.campanha_fila from public, anon, authenticated;
revoke all on function public.vez_da_fila(uuid) from public, anon, authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.campanha_fila to service_role'; end if; end $$;
