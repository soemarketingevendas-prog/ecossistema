-- SÓ PARA O BANCO DE TESTE, NUNCA EM BANCO REAL: partes da venda e uma venda inventada. Rode depois do 27 e do 28.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;

do $$ begin
  -- pode_cuidar só responde a quem é da empresa: vale só dentro desta transação.
  perform set_config('request.jwt.claims',json_build_object('sub',(select id from auth.users where email='super@teste.example'))::text,true);
  insert into public.partes_da_venda(empresa_id,nome,sugerido,prazo_dias)
  select e.id, v.nome, (select a.email from public.acessos a where a.ativo and (a.empresa_id is null or a.empresa_id=e.id) and (a.email like 'ver.%' or a.perfil='super') and a.perfil=v.perfil::public.perfil and public.pode_cuidar(e.id,a.email) order by a.email limit 1), v.prazo
  from public.empresas e cross join (values ('Implantação do CRM','gestor_crm',3),('Treinamento','super',7),('Tráfego pago','trafego',5),('Acompanhamento do cliente','cs',2)) v(nome,perfil,prazo)
  where e.id in ('soe','soe-sales','viagemads') or (e.id='studio-ufo' and v.nome in ('Tráfego pago','Acompanhamento do cliente')); end $$;

-- O Luiz vendeu o CRM na ViagemAds: a implantação aparece para o Neto e o treinamento, para o Matias.
do $$ declare c uuid; n uuid; f uuid; et uuid; begin
  select id into strict f from public.funis where empresa_id='viagemads' and ativo and modelo='venda' order by ordem limit 1;
  select id into strict et from public.funil_etapas where funil_id=f and tipo='ganho' order by ordem limit 1;
  insert into public.contatos(empresa_id,nome,telefone,cidade,origem,responsavel) values ('viagemads','Agência Fictícia','5500920000001','Cidade Exemplo','Indicação','ver.comercial@teste.example') returning id into c;
  insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,valor,responsavel) values ('viagemads',c,f,et,'CRM para a agência',497,'ver.comercial@teste.example') returning id into n;
  insert into public.tarefas(empresa_id,contato_id,negocio_id,parte_id,titulo,vence_em,responsavel)
    select 'viagemads',c,n,p.id,p.nome||': Agência Fictícia',now()+make_interval(days=>p.prazo_dias),p.sugerido from public.partes_da_venda p where p.empresa_id='viagemads' and p.nome in ('Implantação do CRM','Treinamento') and p.sugerido is not null; end $$;
