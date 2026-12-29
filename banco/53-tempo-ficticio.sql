-- SÓ NO BANCO DE TESTE, nunca em banco real: liga as duas regras de "quando ninguém responde" em cada empresa que usa conversas,
-- com atendimento todos os dias, das 6h às 23h, para dar para testar a qualquer hora. Precisa do 51.
do $$ begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  insert into public.automacoes_tempo(empresa_id,dias,abre,fecha,sem_contato,sem_resposta)
  select e.id,'{0,1,2,3,4,5,6}','06:00','23:00',true,true from public.empresas e where public.modulo_ligado(e.id,'conversas') on conflict do nothing; end $$;
