-- EMPRESAS E PESSOAS INVENTADAS, só para o banco de teste. Rode depois do 10. A senha é a mesma do admin@teste.example.
-- Nunca em banco real: o Implantador lê os acessos e liga os módulos de todas as empresas.
do $$
declare hash text; u uuid := gen_random_uuid(); pronta text; falta text; setor uuid; begin
  select encrypted_password into strict hash from auth.users where email='admin@teste.example';
  insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
    values ('00000000-0000-0000-0000-000000000000',u,'authenticated','authenticated','gestor_crm@teste.example',hash,now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
  insert into auth.identities(id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),u,u::text,'email',jsonb_build_object('sub',u,'email','gestor_crm@teste.example','email_verified',true),now(),now(),now());
  insert into public.acessos(email,perfil) values ('gestor_crm@teste.example','gestor_crm');

  insert into public.empresas(marca_id,nome,tipo) values ('soe-sales','Auto Escola Exemplo','cliente') returning id into pronta;
  insert into public.empresas(marca_id,nome,tipo) values ('soe-sales','CFC Modelo','cliente') returning id into falta;
  update public.empresa_modulos set ativo=true where empresa_id in (pronta,falta) and modulo_id in ('crm','conversas');
  -- criar_funil só aceita quem gerencia o CRM: vale só dentro desta transação.
  perform set_config('request.jwt.claims',json_build_object('sub',(select id from auth.users where email='super@teste.example'))::text,true);
  perform public.criar_funil(pronta,'venda'); perform public.criar_funil(falta,'venda');
  -- Só a primeira tem diretor, equipe e WhatsApp.
  insert into public.acessos(email,perfil,empresa_id) values ('diretor.cliente@teste.example','admin',pronta);
  select id into strict setor from public.setores where empresa_id=pronta order by nome limit 1;
  insert into public.setor_membros(setor_id,email) values (setor,'diretor.cliente@teste.example');
  insert into public.canais(empresa_id,tipo,nome,numero,situacao) values (pronta,'whatsapp_qr','WhatsApp fictício','5500000000000','ligado');
  insert into public.acessos_suporte(empresa_id,pedido_por,motivo) values (falta,'gestor_crm@teste.example','Conferir a implantação');
end $$;
