-- Prova de isolamento por pessoa e empresa. SÓ NO BANCO DE TESTE: usa os logins do 58.
-- Entra como cada pessoa, confere o que ela lê e tenta escrever fora do lugar. Termina sempre em erro de propósito,
-- para desfazer tudo: "TUDO CERTO" é o resultado bom; "FALHOU" diz qual prova caiu.
do $$
declare p record; prova record; tem boolean; n int := 0; falhas text := ''; cli text; marca text; linhas int; k uuid;
begin
  select id, marca_id into cli, marca from public.empresas where tipo='cliente' and ativa and marca_id='soe-sales' order by nome limit 1;
  if cli is null then raise exception 'FALHOU: não há empresa cliente da SOE Sales para a prova'; end if;
  insert into auth.users(id,email,email_confirmed_at,aud,role) values (gen_random_uuid(),'prova.cliente@teste.example',now(),'authenticated','authenticated');
  insert into public.acessos(email,perfil,empresa_id) values ('prova.cliente@teste.example','admin',cli);
  -- Um contrato com ganho do Cauã e da Jennifer: sem linha nenhuma, a prova do dinheiro não provaria nada.
  insert into public.formas_de_ganho(empresa_id,email,tipo,valor,repete,base) values ('soe','caua@teste.example','por_cliente',100,'uma_vez',null),('soe','jennifer@teste.example','percentual',5,'uma_vez','empresa');
  insert into public.contratos(empresa_id,contato_id,servico,valor_fechamento,fechamento_vence_em)
    select 'soe',id,'Prova',1000,(now() at time zone 'America/Sao_Paulo')::date from public.contatos where empresa_id='soe' limit 1 returning id into k;
  insert into public.contrato_pessoas(contrato_id,empresa_id,email,papel) values (k,'soe','caua@teste.example','atende') on conflict do nothing;

  for p in select * from (values
    ('luiz',       array['soe-sales','viagemads']),
    ('elisandra',  array['studio-ufo']),
    ('jennifer',   array['soe','studio-ufo','viagemads']),
    ('caua',       array['soe','studio-ufo']),
    ('vitor',      array['viagemads']),
    ('eduardo',    array['soe']),
    ('luan',       array['via-direta','soe','soe-sales','studio-ufo','viagemads','elevauto','elevare']),
    ('prova.cliente', array[cli])) v(quem, empresas) loop
    perform set_config('request.jwt.claims', json_build_object('sub',(select id from auth.users where email=p.quem||'@teste.example'),
      'email',p.quem||'@teste.example','role','authenticated')::text, true);
    set local role authenticated;
    for prova in select * from (values
      ('vê só as próprias empresas',      'select not exists(select 1 from public.empresas where id<>all($1)) and (select count(*) from public.empresas)=cardinality($1)'),
      ('contatos só das próprias',        'select not exists(select 1 from public.contatos where empresa_id<>all($1))'),
      ('oportunidades só das próprias',   'select not exists(select 1 from public.negocios where empresa_id<>all($1))'),
      ('conversas só das próprias',       'select not exists(select 1 from public.conversas where empresa_id<>all($1))'),
      ('não sabe da ROTA',                'select not public.ve_rota()'),
      ('não lista o acesso dos outros',   'select not exists(select 1 from public.acessos where empresa_id<>all($1))'),
      ('repasses: só quem cuida do dinheiro', 'select '||quote_literal(p.quem)||'=''luan'' or not exists(select 1 from public.repasses)'),
      ('valores dos CRMs: só financeiro',     'select public.ve_valores()=('||quote_literal(p.quem)||'=''luan'')'),
      ('tráfego e desenho não leem leads',    'select '||quote_literal(p.quem)||' not in (''caua'',''vitor'',''eduardo'') or not (exists(select 1 from public.contatos) or exists(select 1 from public.negocios))'),
      ('financeiro não lê conversa nem lead',   'select '||quote_literal(p.quem)||'<>''luan'' or not (exists(select 1 from public.conversas) or exists(select 1 from public.negocios where situacao<>''ganho''))'),
      ('lê só o próprio ganho',           'select '||quote_literal(p.quem)||'=''luan'' or not exists(select 1 from public.ganhos where email<>'||quote_literal(p.quem||'@teste.example')||')'),
      ('quem tem ganho lê o seu',         'select exists(select 1 from public.ganhos)=('||quote_literal(p.quem)||' in (''luan'',''caua'',''jennifer''))'),
      ('contratos e formas: só financeiro', 'select exists(select 1 from public.contratos)=('||quote_literal(p.quem)||'=''luan'') and exists(select 1 from public.contrato_parcelas)=('||quote_literal(p.quem)||'=''luan'') and exists(select 1 from public.formas_de_ganho)=('||quote_literal(p.quem)||'=''luan'')'),
      ('cliente vê só a marca que vendeu',    'select '||quote_literal(p.quem)||'<>''prova.cliente'' or (select array_agg(id::text)=array['||quote_literal(marca)||'] from public.marcas)')) x(nome, sql) loop
      execute prova.sql into tem using p.empresas;
      n := n+1; if tem is not true then falhas := falhas||format(E'\n- %s: %s', p.quem, prova.nome); end if;
    end loop;
    -- Escrever na empresa de outro: a regra do banco não acha nenhuma linha para mudar.
    update public.negocios set titulo=titulo where empresa_id<>all(p.empresas); get diagnostics linhas = row_count;
    n := n+1; if linhas>0 then falhas := falhas||format(E'\n- %s: mudou %s oportunidades de outra empresa', p.quem, linhas); end if;
    reset role;
    -- A função não é aberta à equipe: confere aqui fora, ainda com a identidade da pessoa.
    select bool_or(public.cuida_da_captacao(e)) = (p.quem = any('{jennifer,caua,vitor,prova.cliente}')) into tem from unnest(p.empresas) e;
    n := n+1; if tem is not true then falhas := falhas||format(E'\n- %s: captação e tráfego, só quem cuida', p.quem); end if;
  end loop;
  if falhas<>'' then raise exception 'FALHOU:%', falhas; end if;
  raise exception 'TUDO CERTO: % provas (nada foi gravado)', n;
end $$;
