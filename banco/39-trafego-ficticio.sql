-- SÓ NO BANCO DE TESTE, nunca em banco real: investimento inventado nas duas campanhas fictícias, neste mês e no anterior. Precisa do 35 e do 38.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;
insert into public.campanha_investimentos(campanha_id,canal,mes,valor)
  select k.id, c.canal, (date_trunc('month',current_date)-make_interval(months=>m))::date, c.valor
  from public.campanhas k, generate_series(0,1) m, (values ('Meta',600),('Google',400)) c(canal,valor)
  where k.codigo in ('exemploviagem','exemplosoe') on conflict do nothing;
