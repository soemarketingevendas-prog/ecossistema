-- DADOS INVENTADOS, só para o banco de teste. Troque HASH_DA_SENHA pelo bcrypt da senha de teste.
do $$
declare hash text := 'HASH_DA_SENHA'; p text; u uuid; ids jsonb := '{}'; paulo uuid; renata uuid; n uuid; n2 uuid; pac uuid; pac2 uuid; c uuid; c2 uuid; a uuid; f uuid; t record;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date; seg date; begin
  seg := hoje - (extract(isodow from hoje)::int - 1);
  foreach p in array array['super','admin','comercial','suporte','financeiro','instrutor','aluno'] loop
    u := gen_random_uuid(); ids := ids || jsonb_build_object(p,u);
    insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
      values ('00000000-0000-0000-0000-000000000000',u,'authenticated','authenticated',p||'@teste.example',hash,now(),'{"provider":"email","providers":["email"]}','{}',now(),now(),'','','','');
    insert into auth.identities(id,user_id,provider_id,provider,identity_data,last_sign_in_at,created_at,updated_at) values (gen_random_uuid(),u,u::text,'email',jsonb_build_object('sub',u,'email',p||'@teste.example','email_verified',true),now(),now(),now());
  end loop;
  insert into public.acessos(email,perfil) values ('super@teste.example','super');
  insert into public.acessos(email,perfil,empresa_id) select x||'@teste.example',x::public.perfil,'via-direta' from unnest(array['admin','comercial','suporte','financeiro']) x;
  update public.empresa_modulos set ativo=true where empresa_id='soe-sales' and modulo_id='conversas';

  -- instrutores: dois aprovados e um com pendência
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids->>'admin')::text,true);
  paulo := public.cadastrar_instrutor('Paulo Exemplo','Goiânia',array['Setor Bueno','Setor Marista'],array['B'],'(00) 90000-1000','instrutor@teste.example');
  renata := public.cadastrar_instrutor('Renata Teste','Goiânia',array['Jardim América'],array['A','B'],'(00) 90000-1100','renata@teste.example');
  perform public.cadastrar_instrutor('Tânia Amostra','Goiânia',array['Jardim Goiás'],array['B'],'(00) 90000-1200');
  insert into public.instrutor_documentos(instrutor_id,tipo,validade,conferido) select i,d,hoje+300,true from unnest(array[paulo,renata]) i, unnest(array['autorizacao_detran','cnh','antecedentes','identificacao','endereco','contrato']) d;
  insert into public.instrutor_pagamento select i,'pix-ficticio@teste.example' from unnest(array[paulo,renata]) i;
  insert into public.veiculos(instrutor_id,tipo,modelo,ano,placa,cambio,duplo_comando,crlv_validade,crlv_ok,faixa_ok,estado_ok,seguro_ok) select i,'carro','Carro Modelo',2022,'ABC0D00','manual',true,hoje+200,true,true,true,true from unnest(array[paulo,renata]) i;
  insert into public.disponibilidade(instrutor_id,dia_semana,inicio,fim) select i,d,'06:00','22:00' from unnest(array[paulo,renata]) i, generate_series(0,6) d;
  update public.instrutores set entrevista_ok=true where id in (paulo,renata);
  update public.instrutores set etapa='ativo' where id in (paulo,renata);
  insert into public.acessos(email,perfil,empresa_id,instrutor_id) values ('instrutor@teste.example','instrutor','via-direta',paulo);

  -- vendas feitas pelo comercial, pagas pelo financeiro
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids->>'comercial')::text,true);
  for t in select * from (values ('Ana Exemplo','(00) 90000-0001'),('Bruno Modelo','(00) 90000-0002'),('Carla Teste','(00) 90000-0003')) v(nome,fone) loop
    perform public.cadastrar_aluno(t.nome,t.fone,null,'Goiânia','Setor Bueno','Google','B','manual'); end loop;
  n := public.cadastrar_aluno('João Fictício','(00) 90000-0010','aluno@teste.example','Goiânia','Setor Bueno','Google','B','manual',p_licenca=>true);
  n2 := public.cadastrar_aluno('Lara Amostra','(00) 90000-0011',null,'Goiânia','Jardim América','Indicação','B','manual',p_licenca=>true);
  pac := public.vender_pacote(n,paulo,(select id from public.tabela_pacotes where aulas=10),'pix');
  pac2 := public.vender_pacote(n2,renata,(select id from public.tabela_pacotes where aulas=5),'cartao');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids->>'financeiro')::text,true);
  perform public.confirmar_pagamento(pac,'TESTE-1'); perform public.confirmar_pagamento(pac2,'TESTE-2');
  select contato_id into c from public.negocios where id=n; select contato_id into c2 from public.negocios where id=n2;
  insert into public.acessos(email,perfil,empresa_id,contato_id) values ('aluno@teste.example','aluno','via-direta',c);

  -- próximas: uma confirmada com folga, uma confirmada em cima da hora e uma esperando o instrutor
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids->>'suporte')::text,true);
  a := public.propor_aula(pac,(hoje+3+time '10:00') at time zone 'America/Sao_Paulo',(hoje+3+time '11:00') at time zone 'America/Sao_Paulo','Ponto de encontro de exemplo');
  update public.aulas set status='confirmada' where id=a;
  perform public.propor_aula(pac,(hoje+5+time '09:00') at time zone 'America/Sao_Paulo',(hoje+5+time '10:00') at time zone 'America/Sao_Paulo','Ponto de encontro de exemplo');
  insert into public.aulas(pacote_id,instrutor_id,contato_id,inicio,fim,local,status) values (pac,paulo,c,date_trunc('hour',now())+interval '8 hours',date_trunc('hour',now())+interval '9 hours','Ponto de encontro de exemplo','confirmada');
  -- passadas: uma para validar, duas concluídas pelos dois e uma da Renata sem validação (para provar a trava)
  insert into public.aulas(pacote_id,instrutor_id,contato_id,inicio,fim,local,status) values (pac,paulo,c,now()-interval '30 hours',now()-interval '29 hours','Ponto de encontro de exemplo','confirmada');
  for i in 3..4 loop
    insert into public.aulas(pacote_id,instrutor_id,contato_id,inicio,fim,local,status,concluida_em) values (pac,paulo,c,(seg-i+time '09:00') at time zone 'America/Sao_Paulo',(seg-i+time '10:00') at time zone 'America/Sao_Paulo','Ponto de encontro de exemplo','concluida',(seg-i+time '12:00') at time zone 'America/Sao_Paulo') returning id into a;
    insert into public.validacoes(aula_id,lado,aconteceu,autor) values (a,'aluno',true,'aluno@teste.example'),(a,'instrutor',true,'instrutor@teste.example');
  end loop;
  insert into public.aulas(pacote_id,instrutor_id,contato_id,inicio,fim,local,status,concluida_em) values (pac2,renata,c2,(seg-3+time '09:00') at time zone 'America/Sao_Paulo',(seg-3+time '10:00') at time zone 'America/Sao_Paulo','Ponto de encontro de exemplo','concluida',(seg-3+time '12:00') at time zone 'America/Sao_Paulo');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids->>'financeiro')::text,true);
  perform public.fechar_semana(seg);

  -- SOE Sales: três contatos no funil de vendas
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids->>'super')::text,true);
  select id into f from public.funis where empresa_id='soe-sales' and modelo='venda';
  for t in select * from (values ('Clínica Exemplo','(00) 90000-2001',497),('Loja Modelo','(00) 90000-2002',697),('Escola Teste','(00) 90000-2003',397)) v(nome,fone,valor) loop
    c := public.salvar_contato('soe-sales',t.nome,t.fone,p_origem=>'Indicação'); perform public.abrir_negocio(c,f,t.nome,t.valor);
    insert into public.tarefas(empresa_id,contato_id,titulo,vence_em,responsavel) values ('soe-sales',c,'Ligar para '||t.nome,now()+interval '1 day','super@teste.example'); end loop;
end $$;
