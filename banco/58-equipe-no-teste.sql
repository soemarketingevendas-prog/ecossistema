-- SÓ PARA O BANCO DE TESTE, NUNCA EM BANCO REAL: troca os logins inventados pela equipe, com nome e hierarquia. Rode depois do 57.
-- Troque HASH_DA_SENHA pelo bcrypt da senha de teste e EMAIL_DA_ADMINISTRACAO pelo e-mail que também será administrador geral.
-- Apaga os logins antigos. O instrutor e o aluno ficam, com a senha nova. Depois dele o conferir.mjs não roda mais: use o conferir-equipe.mjs.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste, e roda uma vez'; end if; end $$;

update public.cargos set nome='Designer gráfico', departamentos='{"marketing":"mexer"}' where nome='Designer';

do $$ declare hash text := 'HASH_DA_SENHA'; r record; u uuid; grupo text[] := '{via-direta,soe,soe-sales,studio-ufo,viagemads,elevauto,elevare}'; begin
  for r in select * from (values ('matias','super',array[null::text]),('neto','gestor_crm',array[null::text]),
    ('jennifer','gestor_comercial','{soe,studio-ufo,viagemads}'),('karoline','cs',grupo),('luan','financeiro',grupo),
    ('luiz','comercial','{soe-sales,viagemads}'),('elisandra','comercial','{studio-ufo}'),
    ('caua','trafego','{soe,studio-ufo}'),('adalberto','trafego','{viagemads}'),('vitor','trafego','{viagemads}'),
    ('rui','personalizado','{soe,studio-ufo,viagemads}'),('eduardo','personalizado','{soe}')) v(nome,perfil,empresas) loop
    u := gen_random_uuid();
    insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',u,'authenticated','authenticated',r.nome||'@teste.example',hash,now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
    insert into auth.identities(id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),u,u::text,'email',jsonb_build_object('sub',u,'email',r.nome||'@teste.example','email_verified',true),now(),now(),now());
    insert into public.acessos(email,perfil,empresa_id,cargo_id)
      select r.nome||'@teste.example', r.perfil::public.perfil, e, case when r.perfil='personalizado' then (select id from public.cargos where nome='Designer gráfico') end from unnest(r.empresas) e;
  end loop;
  update auth.users set encrypted_password=hash where email in ('instrutor@teste.example','aluno@teste.example');
end $$;
insert into public.acessos(email,perfil) select email,'super' from auth.users where email='EMAIL_DA_ADMINISTRACAO' on conflict do nothing;

-- Quem herda o que estava com cada login antigo. Em empresa cliente fica sem dono: a equipe do grupo não atende por ela.
create function pg_temp.velho(e text) returns boolean language sql as $$
  select e like '%@teste.example' and split_part(e,'@',1) <> all('{matias,neto,jennifer,karoline,luan,luiz,elisandra,caua,adalberto,vitor,rui,eduardo,instrutor,aluno}') $$;
create function pg_temp.herda(e text, emp text) returns text language sql as $$
  select case when not pg_temp.velho(e) then e when (select tipo from public.empresas where id=emp)='cliente' then null else case
    when e like any('{super@%,admin@%,socio@%,ver.diretor@%,ver.socio@%}') then 'matias'
    when emp<>'via-direta' and e='ver.gestor_comercial@teste.example' then 'jennifer'
    when e='ver.comercial_ufo@teste.example' then 'elisandra'
    when emp in ('soe-sales','viagemads') and e like any('{comercial@%,ver.comercial@%,ver.suporte@%}') then 'luiz'
    when e like any('{cs@%,ver.cs@%,dois\\_cargos@%}') then 'karoline'
    when e like '%financeiro@%' then 'luan'
    when e like '%trafego@%' and emp='soe' then 'caua' when e like '%trafego@%' and emp='viagemads' then 'vitor'
    else 'neto' end||'@teste.example' end $$;

update public.contatos set responsavel=pg_temp.herda(responsavel,empresa_id) where pg_temp.velho(responsavel);
update public.negocios set responsavel=pg_temp.herda(responsavel,empresa_id) where pg_temp.velho(responsavel);
update public.tarefas set responsavel=coalesce(pg_temp.herda(responsavel,empresa_id),'neto@teste.example') where pg_temp.velho(responsavel);
update public.reunioes set responsavel=coalesce(pg_temp.herda(responsavel,empresa_id),'neto@teste.example') where pg_temp.velho(responsavel);
update public.conversas set atendente=pg_temp.herda(atendente,empresa_id) where pg_temp.velho(atendente);
update public.campanhas set responsavel=pg_temp.herda(responsavel,empresa_id) where pg_temp.velho(responsavel);
update public.partes_da_venda set sugerido=pg_temp.herda(sugerido,empresa_id) where pg_temp.velho(sugerido);
update public.pacotes set vendido_por=pg_temp.herda(vendido_por,empresa_id) where pg_temp.velho(vendido_por);
-- No rodízio só fica quem vende: a direção sai da fila.
update public.campanha_fila f set email=pg_temp.herda(f.email,c.empresa_id) from public.campanhas c
  where c.id=f.campanha_id and f.email in ('ver.comercial@teste.example','ver.gestor_comercial@teste.example');
delete from public.campanha_fila where pg_temp.velho(email);
delete from public.setor_membros where pg_temp.velho(email);
delete from public.ver_como;

-- O histórico (auditoria, mensagens, linha do tempo) guarda o e-mail de quem fez: não muda.
delete from public.acessos where pg_temp.velho(email);
delete from auth.identities where user_id in (select id from auth.users where pg_temp.velho(email));
delete from auth.users where pg_temp.velho(email);

create or replace function public.ver_como_opcoes() returns table(email text, nome text, perfil public.perfil, empresas text, cliente boolean, atual boolean) language sql stable security definer set search_path='' as $$
  select a.email, n.nome, a.perfil, coalesce(string_agg(e.nome,', ' order by e.nome),'todas as empresas'), coalesce(bool_or(e.tipo='cliente'),false), a.email=public.meu_email()
  from public.acessos a left join public.empresas e on e.id=a.empresa_id
    left join (values ('matias','Matias'),('neto','Neto'),('jennifer','Jennifer'),('karoline','Karoline'),('luan','Luan'),('luiz','Luiz Fernando'),('elisandra','Elisandra'),
      ('caua','Cauã'),('adalberto','Adalberto'),('vitor','Vitor'),('rui','Rui Marinho'),('eduardo','Eduardo')) n(login,nome) on a.email=n.login||'@teste.example'
  where public.ver_como_login() is not null and a.ativo and (a.email like '%@teste.example' or (a.email=public.ver_como_login() and a.perfil='super'))
  group by a.email, n.nome, a.perfil order by n.nome nulls last, a.email $$;
