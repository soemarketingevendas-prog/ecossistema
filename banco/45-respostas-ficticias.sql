-- SÓ NO BANCO DE TESTE, nunca em banco real: três respostas rápidas inventadas em cada empresa que usa conversas e uma conversa inventada na SOE Sales. Precisa do 44.
do $$ begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  insert into public.respostas_rapidas(empresa_id,titulo,texto)
  select e.id, r.titulo, r.texto from public.empresas e, (values
    ('Boas-vindas','Olá! Obrigado por chamar. Como posso ajudar?'),
    ('Horário','Nosso atendimento é de segunda a sexta, das 8h às 18h.'),
    ('Proposta','Vou preparar a proposta e envio ainda hoje. Pode me confirmar o melhor e-mail?')) r(titulo,texto)
  where public.modulo_ligado(e.id,'conversas') on conflict do nothing; end $$;
-- E uma conversa inventada na SOE Sales, sem atendente, para experimentar o Inbox.
do $$ declare c uuid; k uuid; v uuid; begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  if not public.modulo_ligado('soe-sales','conversas') or exists(select 1 from public.contatos where empresa_id='soe-sales' and nome='Cliente Fictício do Inbox') then return; end if;
  select id into c from public.canais where empresa_id='soe-sales' and tipo='whatsapp_qr' order by criado_em limit 1;
  if c is null then insert into public.canais(empresa_id,tipo,nome,numero) values ('soe-sales','whatsapp_qr','WhatsApp fictício','5500900000001') returning id into c; end if;
  insert into public.contatos(empresa_id,nome,telefone,origem) values ('soe-sales','Cliente Fictício do Inbox','(00) 94000-0045','WhatsApp') returning id into k;
  insert into public.conversas(empresa_id,canal_id,contato_id) values ('soe-sales',c,k) returning id into v;
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao) values (v,'entrada','texto','Oi, queria saber dos planos.','recebida'); end $$;
