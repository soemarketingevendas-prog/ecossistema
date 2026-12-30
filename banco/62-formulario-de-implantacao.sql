-- Formulário de implantação: o cliente preenche por um link, sem login, e a etapa 1 é marcada sozinha. Precisa do 61.
-- Vale para teste e produção. Só formulario_implantacao() e enviar_formulario_implantacao() atendem quem não tem login.
-- O link está aberto enquanto não venceu e ainda não recebeu envio depois de gerado. Gerar outro mata o anterior.

create table public.implantacao_formularios (empresa_id text primary key references public.implantacoes on delete cascade,
  codigo text unique, gerado_em timestamptz, vence_em timestamptz, gerado_por text,
  respostas jsonb, enviado_em timestamptz, preenchido_por text, aceite text, politica text);
-- O endereço de quem envia só fica embaralhado, com o segredo do 30, e sai depois de um dia.
create table public.implantacao_form_limites (quem text not null, em timestamptz not null default now());
create index on public.implantacao_form_limites(quem, em);
alter table public.implantacao_formularios enable row level security;
alter table public.implantacao_form_limites enable row level security;
revoke all on public.implantacao_formularios, public.implantacao_form_limites from public, anon, authenticated;

-- 1. CNPJ com os dois dígitos certos. Aceita o CNPJ com letras, que existe desde julho de 2026.
create function public.cnpj_valido(p text) returns boolean language plpgsql immutable set search_path='' as $$
declare c text := upper(regexp_replace(coalesce(p,''),'[^0-9A-Za-z]','','g')); pesos int[] := array[6,5,4,3,2,9,8,7,6,5,4,3,2]; s int; d int; k int; begin
  if c !~ '^[0-9A-Z]{12}[0-9]{2}$' or c ~ '^(.)\1{13}$' then return false; end if;
  for k in 12..13 loop
    select sum((ascii(substr(c,n,1))-48)*pesos[n+13-k]) into s from generate_series(1,k) n;
    d := case when s%11<2 then 0 else 11-s%11 end;
    if d<>substr(c,k+1,1)::int then return false; end if;
  end loop; return true; end $$;

-- 2. Confere e arruma as respostas. A mesma regra para o cliente, pelo link, e para a equipe, pela ficha.
create function public.implantacao_respostas(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t text; razao text; cnpj text; cidade text; uf text; nome text; fone text; mail text; zap text; horario text; caminho text; treino text; equipe jsonb := '[]'; anuncia jsonb; x jsonb;
  email_ok constant text := '^[^@\s]+@[^@\s]+\.[^@\s]+$'; begin
  razao := regexp_replace(trim(coalesce(p->>'razao','')),'\s+',' ','g'); if length(razao) not between 2 and 160 then raise exception 'Informe a razão social'; end if;
  cnpj := upper(regexp_replace(coalesce(p->>'cnpj',''),'[^0-9A-Za-z]','','g')); if not public.cnpj_valido(cnpj) then raise exception 'Confira o CNPJ'; end if;
  cidade := regexp_replace(trim(coalesce(p->>'cidade','')),'\s+',' ','g'); if length(cidade) not between 2 and 80 then raise exception 'Informe a cidade'; end if;
  uf := upper(trim(coalesce(p->>'uf',''))); if uf !~ '^[A-Z]{2}$' then raise exception 'Informe o estado, com duas letras'; end if;
  nome := regexp_replace(trim(coalesce(p->>'admin_nome','')),'\s+',' ','g'); if length(nome) not between 2 and 120 then raise exception 'Informe o nome de quem vai administrar o CRM'; end if;
  fone := public.chave_telefone(left(p->>'admin_whatsapp',30)); if fone is null or fone !~ '^55\d{10,11}$' then raise exception 'Confira o WhatsApp de quem vai administrar, com o DDD'; end if;
  mail := lower(trim(coalesce(p->>'admin_email',''))); if length(mail)>160 or mail !~ email_ok then raise exception 'Confira o e-mail de quem vai administrar'; end if;
  zap := public.chave_telefone(left(p->>'whatsapp_crm',30)); if zap is null or zap !~ '^55\d{10,11}$' then raise exception 'Confira o número de WhatsApp que será conectado, com o DDD'; end if;
  horario := trim(coalesce(p->>'horario','')); if length(horario) not between 3 and 200 then raise exception 'Informe os dias e o horário de atendimento'; end if;
  caminho := nullif(trim(coalesce(p->>'caminho','')),''); if length(caminho)>1000 then raise exception 'Resuma o caminho do cliente em até 1000 letras'; end if;
  treino := nullif(trim(coalesce(p->>'treinamento','')),''); if length(treino)>200 then raise exception 'Resuma o horário do treinamento em até 200 letras'; end if;
  if jsonb_typeof(p->'contatos_antigos') is distinct from 'boolean' then raise exception 'Diga se tem contatos antigos para trazer'; end if;
  anuncia := coalesce(p->'anuncia','[]');
  if jsonb_typeof(anuncia)<>'array' or jsonb_array_length(anuncia)=0 or exists(select 1 from jsonb_array_elements(anuncia) a where jsonb_typeof(a)<>'string' or a#>>'{}' not in ('meta','google','tiktok','outro','nao'))
    or (anuncia ? 'nao' and jsonb_array_length(anuncia)>1) then raise exception 'Diga onde a empresa anuncia hoje'; end if;
  if jsonb_typeof(coalesce(p->'equipe','[]'))<>'array' or jsonb_array_length(coalesce(p->'equipe','[]'))>30 then raise exception 'Informe até 30 pessoas da equipe'; end if;
  for x in select * from jsonb_array_elements(coalesce(p->'equipe','[]')) loop
    t := lower(trim(coalesce(x->>'email','')));
    if jsonb_typeof(x)<>'object' or length(trim(coalesce(x->>'nome',''))) not between 2 and 120 or length(t)>160 or t !~ email_ok or length(coalesce(x->>'funcao',''))>60 then raise exception 'Confira o nome e o e-mail de cada pessoa da equipe'; end if;
    equipe := equipe||jsonb_build_object('nome',trim(x->>'nome'),'email',t,'funcao',nullif(trim(coalesce(x->>'funcao','')),''));
  end loop;
  return jsonb_build_object('razao',razao,'cnpj',cnpj,'cidade',cidade,'uf',uf,'admin_nome',nome,'admin_whatsapp',fone,'admin_email',mail,'equipe',equipe,'whatsapp_crm',zap,'horario',horario,
    'caminho',caminho,'contatos_antigos',p->'contatos_antigos','anuncia',(select jsonb_agg(distinct a) from jsonb_array_elements(anuncia) a),'treinamento',treino); end $$;

-- 3. Guarda as respostas e marca a etapa 1. p_quem nulo = veio pelo link.
create function public.implantacao_recebe(i public.implantacoes, p_respostas jsonb, p_quem text, p_aceite text, p_politica text) returns void language plpgsql security definer set search_path='' as $$ begin
  insert into public.implantacao_formularios as f (empresa_id,respostas,enviado_em,preenchido_por,aceite,politica) values (i.empresa_id,p_respostas,now(),p_quem,p_aceite,p_politica)
    on conflict (empresa_id) do update set respostas=excluded.respostas, enviado_em=excluded.enviado_em, preenchido_por=excluded.preenchido_por, aceite=excluded.aceite, politica=excluded.politica;
  insert into public.implantacao_etapas as e (empresa_id,numero,situacao,nota,por) values (i.empresa_id,1,'feita',case when p_quem is null then 'Pelo formulário do cliente' else 'Respostas preenchidas pela equipe' end,coalesce(p_quem,'formulário do cliente'))
    on conflict (empresa_id,numero) do update set situacao=excluded.situacao, nota=excluded.nota, por=excluded.por, em=now(); end $$;

-- 4. Quem cuida gera o link, que vale 14 dias. Depois de um envio, gerar outro é o jeito de reabrir.
create function public.gerar_link_implantacao(p_empresa text) returns text language plpgsql security definer set search_path='' as $$ declare i public.implantacoes; c text := replace(gen_random_uuid()::text,'-',''); begin
  select * into i from public.implantacoes where empresa_id=p_empresa for update;
  if i.empresa_id is null or not public.cuida_da_implantacao(i) then raise exception 'Sem permissão'; end if;
  if i.concluida_em is not null then raise exception 'Esta implantação já foi concluída'; end if;
  insert into public.implantacao_formularios as f (empresa_id,codigo,gerado_em,vence_em,gerado_por) values (p_empresa,c,now(),now()+interval '14 days',public.meu_email())
    on conflict (empresa_id) do update set codigo=excluded.codigo, gerado_em=excluded.gerado_em, vence_em=excluded.vence_em, gerado_por=excluded.gerado_por;
  return c; end $$;
-- A equipe preenche pela ficha, numa ligação. O link que estiver aberto continua valendo.
create function public.salvar_respostas_implantacao(p_empresa text, p jsonb) returns void language plpgsql security definer set search_path='' as $$ declare i public.implantacoes; begin
  select * into i from public.implantacoes where empresa_id=p_empresa for update;
  if i.empresa_id is null or not public.cuida_da_implantacao(i) then raise exception 'Sem permissão'; end if;
  perform public.implantacao_recebe(i,public.implantacao_respostas(p),public.meu_email(),null,null); end $$;

-- 5. Daqui em diante, quem chama não tem login. O aceite é o texto abaixo, com a política cadastrada na Captação de quem administra os CRMs, quando houver.
create function public.implantacao_aceite() returns text language sql stable security definer set search_path='' as
$$ select 'Autorizo a '||coalesce((select e.nome from public.empresas e where e.id=public.empresa_gestora()),'empresa responsável')||' a usar estes dados para configurar e manter o CRM contratado.' $$;
-- Devolve só o nome da empresa e a situação do link. Link errado, trocado, vencido ou de implantação concluída: nada.
create function public.formulario_implantacao(p_codigo text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('empresa',e.nome,'gestora',g.nome,'marca',g.marca_id,'cor',m.cor_destaque,'logo',m.logo_url,'texto',public.implantacao_aceite(),'politica',l.politica,
    'situacao',case when f.enviado_em>=f.gerado_em then 'recebido' else 'aberto' end)
  from public.implantacao_formularios f join public.implantacoes i on i.empresa_id=f.empresa_id join public.empresas e on e.id=f.empresa_id and e.ativa
    left join public.empresas g on g.id=public.empresa_gestora() left join public.marcas m on m.id=g.marca_id left join public.captacao_lgpd l on l.empresa_id=g.id
  where f.codigo=p_codigo and length(p_codigo)=32 and (f.enviado_em>=f.gerado_em or (f.vence_em>now() and i.concluida_em is null)) $$;
-- p: as respostas, aceite (true) e extra (armadilha: gente não vê esse campo).
create function public.enviar_formulario_implantacao(p_codigo text, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare f public.implantacao_formularios; i public.implantacoes; h jsonb := coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}'); ip text; r jsonb; g text; begin
  if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>20000 then raise exception 'Não foi possível enviar. Confira as respostas'; end if;
  if coalesce(p->>'extra','')<>'' then return; end if;
  -- cf-connecting-ip é escrito pela rede do Supabase: quem envia não consegue trocar.
  ip := coalesce(nullif(h->>'cf-connecting-ip',''),nullif(trim(split_part(h->>'x-forwarded-for',',',1)),''));
  if ip is not null then ip := encode(sha256(convert_to(ip||(select valor from public.captacao_segredo),'UTF8')),'hex'); end if;
  delete from public.implantacao_form_limites where em<now()-interval '1 day';
  if ip is not null and (select count(*) from public.implantacao_form_limites z where z.quem=ip and z.em>now()-interval '10 minutes')>=10 then raise exception 'Recebemos muitos envios em pouco tempo. Tente de novo mais tarde'; end if;
  select * into f from public.implantacao_formularios where codigo=p_codigo and length(p_codigo)=32 for update;
  select * into i from public.implantacoes where empresa_id=f.empresa_id;
  if f.empresa_id is null or f.vence_em<=now() or f.enviado_em>=f.gerado_em or i.concluida_em is not null or not exists(select 1 from public.empresas e where e.id=f.empresa_id and e.ativa) then raise exception 'Este link não vale mais'; end if;
  if (p->'aceite') is distinct from 'true'::jsonb then raise exception 'Marque a autorização para enviar'; end if;
  r := public.implantacao_respostas(p);
  g := public.empresa_gestora();
  perform public.implantacao_recebe(i,r,null,public.implantacao_aceite(),(select l.politica from public.captacao_lgpd l where l.empresa_id=g));
  if i.responsavel is not null then
    insert into public.tarefas(empresa_id,titulo,vence_em,responsavel) select coalesce(g,i.empresa_id),'Conferir os dados de '||e.nome,now()+interval '1 day',i.responsavel from public.empresas e where e.id=i.empresa_id; end if;
  if ip is not null then insert into public.implantacao_form_limites(quem) values (ip); end if; end $$;

-- 6. A ficha passa a trazer o formulário. O código só vai enquanto o link está aberto.
create function public.implantacao_formulario_de(p_empresa text, p_interno boolean) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('respostas',f.respostas,'enviado_em',f.enviado_em) || case when p_interno then jsonb_build_object('preenchido_por',f.preenchido_por,'vence_em',f.vence_em,
    'codigo',case when f.vence_em>now() and (f.enviado_em is null or f.enviado_em<f.gerado_em) then f.codigo end) else '{}' end
  from public.implantacao_formularios f where f.empresa_id=p_empresa $$;
create or replace function public.implantacoes_painel() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'implantacoes', coalesce((select jsonb_agg(jsonb_build_object('empresa',i.empresa_id,'nome',e.nome,'responsavel',i.responsavel,'responsavel_cs',i.responsavel_cs,'iniciada_em',i.iniciada_em,
        'concluida_em',i.concluida_em,'parada_motivo',i.parada_motivo,'liberado_ate',i.liberado_ate,'liberado_motivo',i.liberado_motivo,'etapas',public.implantacao_etapas_de(i.empresa_id,true),
        'formulario',public.implantacao_formulario_de(i.empresa_id,true)) order by e.nome,e.id)
      from public.implantacoes i join public.empresas e on e.id=i.empresa_id and e.tipo='cliente' and e.ativa where public.cuida_da_implantacao(i)),'[]'),
    'pessoas', case when public.gere_crms() then coalesce((select jsonb_agg(distinct a.email) from public.acessos a
      where a.ativo and (a.vale_ate is null or a.vale_ate>now()) and ((a.empresa_id is null and a.perfil in ('super','gestor_crm'))
        or (a.empresa_id=public.empresa_gestora() and a.perfil in ('admin','gestor_crm','cs','treinador','suporte')))),'[]') else '[]' end,
    'libera', public.sou_super() or public.sou_gestor()) $$;
create or replace function public.minha_implantacao(p_empresa text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode(p_empresa,'admin') is not true then raise exception 'Sem permissão'; end if;
  return (select jsonb_build_object('concluida_em',i.concluida_em,'etapas',public.implantacao_etapas_de(i.empresa_id,false),'formulario',public.implantacao_formulario_de(i.empresa_id,false)) from public.implantacoes i where i.empresa_id=p_empresa); end $$;

-- 7. Quem chama.
revoke all on function public.cnpj_valido(text), public.implantacao_respostas(jsonb), public.implantacao_recebe(public.implantacoes,jsonb,text,text,text), public.gerar_link_implantacao(text),
  public.salvar_respostas_implantacao(text,jsonb), public.implantacao_aceite(), public.formulario_implantacao(text), public.enviar_formulario_implantacao(text,jsonb), public.implantacao_formulario_de(text,boolean) from public, anon, authenticated;
grant execute on function public.gerar_link_implantacao(text), public.salvar_respostas_implantacao(text,jsonb), public.formulario_implantacao(text), public.enviar_formulario_implantacao(text,jsonb) to authenticated;
grant execute on function public.formulario_implantacao(text), public.enviar_formulario_implantacao(text,jsonb) to anon;
