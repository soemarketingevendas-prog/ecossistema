-- SÓ NO BANCO DE TESTE, nunca em banco real: uma conversa inventada na ViagemAds, com a mensagem que a landing page de exemplo abre. Precisa do 35 e do 42.
do $$ declare c uuid; k uuid; v uuid; begin
  if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  if exists(select 1 from public.contatos where empresa_id='viagemads' and nome='Agência Fictícia do WhatsApp') then return; end if;
  select id into c from public.canais where empresa_id='viagemads' and tipo='whatsapp_qr' order by criado_em limit 1;
  if c is null then insert into public.canais(empresa_id,tipo,nome,numero) values ('viagemads','whatsapp_qr','WhatsApp fictício','5500900000000') returning id into c; end if;
  insert into public.contatos(empresa_id,nome,telefone,origem) values ('viagemads','Agência Fictícia do WhatsApp','(00) 94000-0042','WhatsApp') returning id into k;
  insert into public.conversas(empresa_id,canal_id,contato_id) values ('viagemads',c,k) returning id into v;
  insert into public.mensagens(conversa_id,direcao,tipo,texto,situacao) values (v,'entrada','texto','Olá! Tenho interesse: Diagnóstico gratuito para a sua agência (código exemploviagem)','recebida'); end $$;
