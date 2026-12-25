-- PESSOAS INVENTADAS, só para o banco de teste. Rode depois do 08. A senha é a mesma do admin@teste.example.
do $$
declare hash text; r record; u uuid; begin
  select encrypted_password into strict hash from auth.users where email='admin@teste.example';
  for r in select * from (values ('gestor_comercial','gestor_comercial',null::interval),('trafego','trafego',null),('estrategista','estrategista',null),
    ('consultor','consultor','30 days'),('vencido','consultor','-1 day'),('comercial2','comercial',null)) v(nome,perfil,prazo) loop
    u := gen_random_uuid();
    insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',u,'authenticated','authenticated',r.nome||'@teste.example',hash,now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
    insert into auth.identities(id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),u,u::text,'email',jsonb_build_object('sub',u,'email',r.nome||'@teste.example','email_verified',true),now(),now(),now());
    insert into public.acessos(email,perfil,empresa_id,vale_ate) values (r.nome||'@teste.example',r.perfil::public.perfil,'via-direta',now()+r.prazo);
  end loop; end $$;
