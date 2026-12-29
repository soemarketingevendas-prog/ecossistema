-- SÓ NO BANCO DE TESTE, nunca em banco real: uma conversa inventada na SOE Sales com o cliente esperando há pouco, para ver a espera no Inbox. Precisa do 46.
do $$ declare c uuid; k uuid; v uuid; begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  if not public.modulo_ligado('soe-sales','conversas') or exists(select 1 from public.contatos where empresa_id='soe-sales' and nome='Cliente Fictício Esperando') then return; end if;
  select id into c from public.canais where empresa_id='soe-sales' and tipo='whatsapp_qr' order by criado_em limit 1;
  if c is null then insert into public.canais(empresa_id,tipo,nome,numero) values ('soe-sales','whatsapp_qr','WhatsApp fictício','5500900000001') returning id into c; end if;
  insert into public.contatos(empresa_id,nome,telefone,origem) values ('soe-sales','Cliente Fictício Esperando','(00) 94000-0047','WhatsApp') returning id into k;
  insert into public.conversas(empresa_id,canal_id,contato_id) values ('soe-sales',c,k) returning id into v;
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao) values (v,'entrada','texto','Bom dia, alguém pode me atender?','recebida'); end $$;
