-- SÓ PARA O BANCO DE TESTE, NUNCA EM BANCO REAL: filas de exemplo com até três pessoas em duas campanhas inventadas. Rode depois do 33 e do 34.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;
insert into public.campanhas(empresa_id,codigo,nome,oferta,funil_id,etapa_id,perguntas,agradecimento,ativa)
  select 'soe','exemplosoe','Diagnóstico para autoescolas','Diagnóstico gratuito para a sua autoescola',f.id,public.etapa_de_entrada(f.id,null),'[{"campo":"cidade","obrigatoria":false}]'::jsonb,'Recebemos o seu pedido. Em breve falamos com você.',true
  from public.funis f where f.empresa_id='soe' and f.ativo and f.modelo='venda' order by f.ordem limit 1 on conflict do nothing;
insert into public.campanha_fila(campanha_id,email,ordem)
  select k.id, p.email, p.ordem from public.campanhas k cross join lateral (
    select a.email, row_number() over (order by (a.perfil='comercial') desc, a.email)::int+10 ordem from (select distinct on (a.email) a.email, a.perfil from public.acessos a where a.empresa_id=k.empresa_id and public.pode_atender(k.empresa_id,a.email) order by a.email) a order by 2 limit 3) p
  where k.codigo in ('exemploviagem','exemplosoe') on conflict do nothing;
