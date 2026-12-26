-- PESSOAS INVENTADAS, só para o banco de teste. Rode depois do 13. A senha é a mesma do admin@teste.example.
do $$
declare hash text; r record; u uuid; pronta text; lead uuid; begin
  select encrypted_password into strict hash from auth.users where email='admin@teste.example';
  select id into strict pronta from public.empresas where nome='Auto Escola Exemplo' and tipo='cliente';
  for r in select * from (values ('socio','socio',null::text,'{}'::text[]),('cs','cs',null,'{}'),('social_media','social_media',null,'{}'),('treinador','treinador',null,'{}'),
    ('supervisor','supervisor',null,'{sucesso,treinamento}'),('parceiro','consultor',null,'{comercial}'),('dois_cargos','cs',null,'{}'),('financeiro.cliente','financeiro',pronta,'{}')) v(nome,perfil,empresa,setores) loop
    u := gen_random_uuid();
    insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',u,'authenticated','authenticated',r.nome||'@teste.example',hash,now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
    insert into auth.identities(id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),u,u::text,'email',jsonb_build_object('sub',u,'email',r.nome||'@teste.example','email_verified',true),now(),now(),now());
    insert into public.acessos(email,perfil,empresa_id,setores,vale_ate) values (r.nome||'@teste.example',r.perfil::public.perfil,coalesce(r.empresa,'via-direta'),r.setores,case when r.perfil='consultor' then now()+interval '30 days' end);
  end loop;
  insert into public.acessos(email,perfil,empresa_id) values ('dois_cargos@teste.example','comercial','via-direta');
  select n.contato_id into strict lead from public.negocios n where n.empresa_id='via-direta' and not exists(select 1 from public.pacotes p where p.negocio_id=n.id) order by n.criado_em,n.id limit 1;
  insert into public.tarefas(empresa_id,titulo,vence_em,responsavel,contato_id)
    select 'via-direta','Tarefa de '||x,now()+interval '2 days',x||'@teste.example',case when x='suporte' then lead end from unnest(array['cs','treinador','social_media','dois_cargos','admin','suporte']) x;
end $$;
