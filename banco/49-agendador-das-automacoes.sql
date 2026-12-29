-- O agendador das automações: a cada minuto, se há mensagem automática esperando, chama o serviço do WhatsApp para enviar. Precisa do 48.
-- Vale para teste e produção, mas só roda no Supabase (usa pg_cron e pg_net). Antes, guarde no cofre o endereço do projeto:
--   select vault.create_secret('https://<projeto>.supabase.co','url_do_projeto');
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$ begin if not exists(select 1 from vault.decrypted_secrets where name='url_do_projeto' and decrypted_secret like 'https://%') then
  raise exception 'Guarde antes no cofre o endereço do projeto, com o nome url_do_projeto'; end if; end $$;
-- Sem nada na fila, não chama ninguém. O serviço não pede login nesse caminho: ele só envia o que o banco já deixou na fila.
select cron.schedule('automacoes-fila','* * * * *',$cron$
  select net.http_post(url:=(select decrypted_secret from vault.decrypted_secrets where name='url_do_projeto')||'/functions/v1/whatsapp/fila',
    headers:='{"content-type":"application/json"}'::jsonb, body:='{}'::jsonb)
  where exists(select 1 from public.mensagens m join public.automacao_execucoes x on x.mensagem_id=m.id
    where m.direcao='saida' and m.situacao='na_fila' and m.reservada_em is null and m.id_externo is null and m.criado_em>now()-interval '1 day') $cron$);
