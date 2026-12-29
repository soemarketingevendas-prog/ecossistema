-- SÓ NO BANCO DE TESTE, nunca em banco real: um agente de IA ligado na Auto Escola Exemplo, com duas perguntas, para dar para testar. Precisa do 54.
do $$ begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  insert into public.agentes_ia(empresa_id,nome,saber,perguntas,ligado)
  select e.id,'Assistente da Auto Escola Exemplo','Somos uma autoescola fictícia, usada só para testes. Atendemos de segunda a sexta, das 8h às 18h. Oferecemos primeira habilitação nas categorias A e B. Não informe preços: diga que um atendente passa os valores.',
    '[{"pergunta":"Qual categoria você quer tirar: A, B ou as duas?"},{"pergunta":"Em qual cidade você mora?"}]',true
  from public.empresas e where e.nome='Auto Escola Exemplo' and public.modulo_ligado(e.id,'conversas') on conflict do nothing; end $$;
