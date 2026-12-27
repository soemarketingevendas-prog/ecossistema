-- SÓ PARA O BANCO DE TESTE, NUNCA EM BANCO REAL: põe nome nos níveis do "Ver como". Rode depois do 25 e do 26.
-- Os nomes são os da equipe; os e-mails são inventados e ninguém entra por eles.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;

-- Luiz Fernando vende na SOE Sales e na ViagemAds. Os leads da SOE passam para a Jennifer.
update public.contatos set responsavel='ver.gestor_comercial@teste.example' where empresa_id='soe' and responsavel='ver.comercial@teste.example';
update public.negocios set responsavel='ver.gestor_comercial@teste.example' where empresa_id='soe' and responsavel='ver.comercial@teste.example';
delete from public.acessos where email='ver.comercial@teste.example' and empresa_id='soe';

do $$ declare f uuid; c uuid; et uuid; n int; cli text; begin
  -- criar_funil só aceita quem gerencia o CRM: vale só dentro desta transação.
  perform set_config('request.jwt.claims',json_build_object('sub',(select id from auth.users where email='super@teste.example'))::text,true);
  -- O CRM vendido pela ViagemAds: mesmo sistema da SOE Sales, com as cores de quem vendeu.
  insert into public.empresas(marca_id,nome,tipo) values ('viagemads','Agência Exemplo','cliente') returning id into cli;
  update public.empresa_modulos set ativo=true where empresa_id=cli and modulo_id in ('crm','conversas');
  perform public.criar_funil(cli,'venda');
  insert into public.acessos(email,perfil,empresa_id) values ('ver.cliente_viagem@teste.example','admin',cli),
    ('ver.cliente_soe@teste.example','admin',(select id from public.empresas where nome='Auto Escola Exemplo' and tipo='cliente'));
  insert into public.licencas(empresa_id,plano_id,mensalidade,setup,primeiro_vencimento,contato)
    select cli,p.id,p.mensalidade,p.setup,public.hoje_sp()+30,'Pessoa Fictícia' from public.planos p where p.nome='Basic';

  -- Três leads do Luiz na SOE Sales, e três em cada cliente, para as telas não abrirem vazias.
  for cli, n in select e.id, g from public.empresas e cross join generate_series(1,3) g where e.id='soe-sales' or (e.tipo='cliente' and e.nome in ('Agência Exemplo','Auto Escola Exemplo')) loop
    select id into strict f from public.funis where empresa_id=cli and modelo='venda' and ativo order by ordem limit 1;
    select id into strict et from public.funil_etapas where funil_id=f and tipo='aberta' and not automatica and not exige_data order by ordem offset n-1 limit 1;
    insert into public.contatos(empresa_id,nome,telefone,cidade,origem,responsavel) values (cli,'Contato Fictício '||n,'5500'||(910000000+n),'Cidade Exemplo','Indicação',case when cli='soe-sales' then 'ver.comercial@teste.example' end) returning id into c;
    insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,valor,responsavel) values (cli,c,f,et,'Contato Fictício '||n,n*300,case when cli='soe-sales' then 'ver.comercial@teste.example' end);
  end loop; end $$;

drop function public.ver_como_opcoes();
create function public.ver_como_opcoes() returns table(email text, nome text, perfil public.perfil, empresas text, cliente boolean, atual boolean) language sql stable security definer set search_path='' as $$
  select a.email, n.nome, a.perfil, coalesce(string_agg(e.nome,', ' order by e.nome),'todas as empresas'), coalesce(bool_or(e.tipo='cliente'),false), a.email=public.meu_email()
  from public.acessos a left join public.empresas e on e.id=a.empresa_id
    left join (values (public.ver_como_login(),'Matias'),('ver.implantador@teste.example','Neto'),('ver.gestor_comercial@teste.example','Jennifer'),
      ('ver.comercial@teste.example','Luiz Fernando'),('ver.comercial_ufo@teste.example','Elisandra')) n(email,nome) on n.email=a.email
  where public.ver_como_login() is not null and a.ativo and (a.email=public.ver_como_login() or a.email like 'ver.%@teste.example' or a.email in ('instrutor@teste.example','aluno@teste.example'))
  group by a.email, n.nome, a.perfil order by n.nome nulls last, a.email $$;
revoke all on function public.ver_como_opcoes() from public, anon;
grant execute on function public.ver_como_opcoes() to authenticated;
