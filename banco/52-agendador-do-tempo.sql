-- O agendador da parte 2 das automações: a cada minuto, roda a passada de "quando ninguém responde". Precisa do 51 e do 49 (que liga o pg_cron).
-- Vale para teste e produção, mas só roda no Supabase.
select cron.schedule('automacoes-tempo','* * * * *','select public.automacoes_do_tempo()');
