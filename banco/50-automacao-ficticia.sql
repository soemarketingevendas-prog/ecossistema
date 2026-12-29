-- SÓ NO BANCO DE TESTE, nunca em banco real: uma regra de boas-vindas inventada e ligada em cada empresa que usa conversas. Precisa do 48.
do $$ begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  insert into public.automacoes(empresa_id,nome,texto,ativa)
  select e.id,'Boas-vindas','Olá, {nome}! Recebemos o seu pedido e já vamos falar com você por aqui.',true from public.empresas e
  where public.modulo_ligado(e.id,'conversas') on conflict do nothing; end $$;
