-- Landing page da campanha: uma página pronta, com o formulário da campanha e o botão de WhatsApp, e a contagem de visitas e cliques.
-- Rode depois do 34. Vale para teste e produção. Sem login, além das que já existiam, só atendem pagina() e contar_pagina().

create table public.campanha_paginas (campanha_id uuid primary key references public.campanhas on delete cascade,
  titulo text not null check (titulo=trim(titulo) and length(titulo) between 2 and 120), subtitulo text check (length(subtitulo) between 1 and 300),
  beneficios text[] not null default '{}' check (cardinality(beneficios)<=6), imagem text check (length(imagem)<=500 and imagem ~ '^https://[^\s"<>]+$'),
  botao text not null check (botao=trim(botao) and length(botao) between 2 and 40), whatsapp boolean not null default false, alterado_por text, alterado_em timestamptz not null default now());
-- Só números: nada da pessoa que visitou fica guardado.
create table public.campanha_visitas (campanha_id uuid not null references public.campanhas on delete cascade, dia date not null, canal text not null, visitas integer not null default 0, cliques integer not null default 0, primary key (campanha_id, dia, canal));
create table public.pagina_limites (quem text, campanha_id uuid not null references public.campanhas on delete cascade, em timestamptz not null default now());
create index on public.pagina_limites(campanha_id, em);

-- A mesma leitura de canal do enviar_formulario(), para a visita e o lead caírem na mesma origem.
create function public.canal_da_origem(o jsonb) returns text language sql immutable set search_path='' as $$
  select case when o ? 'fbclid' or o->>'utm_source' ~* '^(fb|ig|meta|facebook|instagram)' then 'Meta' when o ?| array['gclid','gbraid','wbraid'] or o->>'utm_source' ~* '^(google|adwords|youtube)' then 'Google'
    when o ? 'ttclid' or o->>'utm_source' ~* '^tiktok' then 'TikTok' else 'Site' end $$;

-- O formulário da campanha mais os textos da página. Nulo: campanha desligada ou sem página.
create function public.pagina(p_codigo text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.formulario(p_codigo)||jsonb_build_object('titulo',g.titulo,'subtitulo',g.subtitulo,'beneficios',to_jsonb(g.beneficios),'imagem',g.imagem,'botao',g.botao,'com_whatsapp',g.whatsapp and k.whatsapp is not null)
  from public.campanha_aberta(p_codigo) k join public.campanha_paginas g on g.campanha_id=k.id $$;

-- p_tipo: visita ou clique (no botão de WhatsApp). Quem chama não tem login e recebe sempre a mesma resposta. Acima do limite, não conta.
create function public.contar_pagina(p_codigo text, p_tipo text, p_origem jsonb) returns void language plpgsql security definer set search_path='' as $$
declare k public.campanhas; h jsonb := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'); ip text; begin
  if p_tipo is null or p_tipo not in ('visita','clique') or octet_length(coalesce(p_origem,'{}')::text)>5000 then return; end if;
  select a.* into k from public.campanha_aberta(p_codigo) a join public.campanha_paginas g on g.campanha_id=a.id; if k.id is null then return; end if;
  ip := coalesce(nullif(h->>'cf-connecting-ip',''),nullif(trim(split_part(h->>'x-forwarded-for',',',1)),''));
  if ip is not null then ip := encode(sha256(convert_to(ip||(select valor from public.captacao_segredo),'UTF8')),'hex'); end if;
  delete from public.pagina_limites where em<now()-interval '1 day';
  if (ip is not null and (select count(*) from public.pagina_limites z where z.quem=ip and z.em>now()-interval '10 minutes')>=60)
    or (select count(*) from public.pagina_limites z where z.campanha_id=k.id and z.em>now()-interval '1 hour')>=20000 then return; end if;
  insert into public.pagina_limites(quem,campanha_id) values (ip,k.id);
  insert into public.campanha_visitas(campanha_id,dia,canal,visitas,cliques)
    values (k.id,(now() at time zone 'America/Sao_Paulo')::date,public.canal_da_origem(case when jsonb_typeof(p_origem)='object' then p_origem else '{}'::jsonb end),(p_tipo='visita')::int,(p_tipo='clique')::int)
    on conflict (campanha_id,dia,canal) do update set visitas=public.campanha_visitas.visitas+excluded.visitas, cliques=public.campanha_visitas.cliques+excluded.cliques; end $$;

-- p: titulo, subtitulo, beneficios [texto], imagem (link https), botao, whatsapp.
create function public.salvar_pagina(p_campanha uuid, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare k public.campanhas; sub text := nullif(trim(p->>'subtitulo'),''); img text := nullif(trim(p->>'imagem'),''); itens text[]; begin
  select * into k from public.campanhas where id=p_campanha;
  if k.id is null or public.cuida_da_captacao(k.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  if length(coalesce(trim(p->>'titulo'),'')) not between 2 and 120 then raise exception 'Informe o título da página'; end if;
  if length(coalesce(trim(p->>'botao'),'')) not between 2 and 40 then raise exception 'Informe o texto do botão'; end if;
  if length(sub)>300 then raise exception 'Use até 300 letras no subtítulo'; end if;
  if img is not null and (length(img)>500 or img !~ '^https://[^\s"<>]+$') then raise exception 'O link da imagem precisa começar com https://'; end if;
  select coalesce(array_agg(trim(t.v) order by t.o),'{}') into itens from jsonb_array_elements_text(case when jsonb_typeof(p->'beneficios')='array' then p->'beneficios' else '[]'::jsonb end) with ordinality t(v,o) where trim(t.v)<>'';
  if cardinality(itens)>6 or exists(select 1 from unnest(itens) i where length(i)>120) then raise exception 'Use até 6 benefícios, com até 120 letras cada'; end if;
  insert into public.campanha_paginas(campanha_id,titulo,subtitulo,beneficios,imagem,botao,whatsapp,alterado_por) values (k.id,trim(p->>'titulo'),sub,itens,img,trim(p->>'botao'),(p->'whatsapp') is not distinct from 'true'::jsonb,public.meu_email())
    on conflict (campanha_id) do update set titulo=excluded.titulo,subtitulo=excluded.subtitulo,beneficios=excluded.beneficios,imagem=excluded.imagem,botao=excluded.botao,whatsapp=excluded.whatsapp,alterado_por=excluded.alterado_por,alterado_em=now(); end $$;
-- Tira a página do ar. As contagens ficam.
create function public.apagar_pagina(p_campanha uuid) returns void language plpgsql security definer set search_path='' as $$ declare k public.campanhas; begin
  select * into k from public.campanhas where id=p_campanha;
  if k.id is null or public.cuida_da_captacao(k.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  delete from public.campanha_paginas where campanha_id=k.id; end $$;

-- Igual ao 34, com a página de cada campanha e os totais de visitas e cliques.
create or replace function public.captacao_da(p_empresa text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.cuida_da_captacao(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'campanhas', coalesce((select jsonb_agg(to_jsonb(k)-'empresa_id'||jsonb_build_object(
        'leads',(select count(distinct v.contato_id) from public.captacao_envios v where v.campanha_id=k.id),
        'vendas',(select count(distinct n.id) from public.captacao_envios v join public.negocios n on n.id=v.negocio_id join public.funis f on f.id=n.funil_id where v.campanha_id=k.id and v.gerou_card and n.situacao='ganho' and f.modelo is distinct from 'prospeccao'),
        'fila',coalesce((select jsonb_agg(jsonb_build_object('email',q.email,'pausada',q.pausada,'recebidos',q.recebidos,'atende',public.pode_atender(p_empresa,q.email)) order by q.ordem) from public.campanha_fila q where q.campanha_id=k.id),'[]'),
        'vez',public.vez_da_fila(k.id),
        'pagina',(select jsonb_build_object('titulo',g.titulo,'subtitulo',g.subtitulo,'beneficios',to_jsonb(g.beneficios),'imagem',g.imagem,'botao',g.botao,'whatsapp',g.whatsapp) from public.campanha_paginas g where g.campanha_id=k.id),
        'visitas',(select coalesce(sum(s.visitas),0) from public.campanha_visitas s where s.campanha_id=k.id),
        'cliques',(select coalesce(sum(s.cliques),0) from public.campanha_visitas s where s.campanha_id=k.id),
        'entradas',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'plataforma',e.plataforma,'nome',e.nome,'chave',case when e.plataforma<>'meta' then e.chave end,'ativa',e.ativa,'teste_em',e.teste_em,'ultimo_em',e.ultimo_em,'recebidos',e.recebidos,'erro',e.erro,'erro_em',e.erro_em) order by e.criado_em) from public.captacao_entradas e where e.campanha_id=k.id),'[]')) order by k.ativa desc, k.criado_em desc) from public.campanhas k where k.empresa_id=p_empresa),'[]'),
    'lgpd', (select jsonb_build_object('texto',l.texto,'politica',l.politica,'ofertas',l.ofertas) from public.captacao_lgpd l where l.empresa_id=p_empresa),
    'marca', (select e.marca_id from public.empresas e where e.id=p_empresa),
    'funis', coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'nome',f.nome,'etapas',(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.ordem),'[]') from public.funil_etapas t where t.funil_id=f.id and t.tipo='aberta' and not t.automatica and not t.exige_data)) order by f.ordem,f.nome) from public.funis f where f.empresa_id=p_empresa and f.ativo),'[]'),
    'produtos', coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'nome',p.nome) order by p.nome) from public.produtos p where p.empresa_id=p_empresa and p.ativo),'[]'),
    'etiquetas', coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome) order by t.nome) from public.etiquetas t where t.empresa_id=p_empresa),'[]'),
    'campos', coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'tipo',c.tipo,'opcoes',c.opcoes) order by c.ordem,c.nome) from public.campos c where c.empresa_id=p_empresa and c.alvo='negocio'),'[]'),
    'pessoas', coalesce((select jsonb_agg(distinct a.email) from public.acessos a where a.empresa_id=p_empresa and public.pode_atender(p_empresa,a.email)),'[]')); end $$;

do $$ declare t text; f text; begin
  foreach t in array array['campanha_paginas','campanha_visitas','pagina_limites'] loop
    execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from public, anon, authenticated',t); end loop;
  foreach f in array array['canal_da_origem(jsonb)','pagina(text)','contar_pagina(text,text,jsonb)','salvar_pagina(uuid,jsonb)','apagar_pagina(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  foreach f in array array['pagina(text)','contar_pagina(text,text,jsonb)','salvar_pagina(uuid,jsonb)','apagar_pagina(uuid)'] loop execute format('grant execute on function public.%s to authenticated',f); end loop;
  grant execute on function public.pagina(text), public.contar_pagina(text,text,jsonb) to anon;
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.campanha_paginas, public.campanha_visitas to service_role'; end if; end $$;
