-- SÓ PARA O BANCO DE TESTE, NUNCA EM BANCO REAL: página de exemplo nas duas campanhas inventadas, com visitas e cliques inventados. Rode depois do 35 e do 36.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;
update public.campanhas set whatsapp='5500900000000' where codigo in ('exemploviagem','exemplosoe') and whatsapp is null;
insert into public.campanha_paginas(campanha_id,titulo,subtitulo,beneficios,botao,whatsapp)
  select k.id, k.oferta, 'Exemplo para teste: em 30 minutos mostramos onde o seu atendimento perde clientes e o que fazer primeiro.',
    array['Conversa de 30 minutos, sem custo','Diagnóstico feito por quem atende empresas como a sua','Você sai com os três primeiros passos'], 'Quero o diagnóstico', true
  from public.campanhas k where k.codigo in ('exemploviagem','exemplosoe') on conflict do nothing;
insert into public.campanha_visitas(campanha_id,dia,canal,visitas,cliques)
  select k.id, current_date-d, c.canal, c.v-d, c.k from public.campanhas k, generate_series(0,2) d, (values ('Meta',40,6),('Google',25,3),('Site',9,1)) c(canal,v,k)
  where k.codigo in ('exemploviagem','exemplosoe') on conflict do nothing;
