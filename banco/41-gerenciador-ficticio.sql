-- SÓ NO BANCO DE TESTE, nunca em banco real: endereço de exemplo no gerenciador de anúncios dos clientes fictícios da SOE e da ViagemAds. Precisa do 29 e do 40.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;
insert into public.cliente_gerenciadores(contato_id,empresa_id,endereco)
  select distinct k.contato_id, e.id, 'https://business.facebook.com/exemplo-de-teste' from public.empresas e, public.compras_da(e.id) k where e.id in ('soe','viagemads') on conflict do nothing;
