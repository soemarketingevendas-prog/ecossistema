-- SÓ NO BANCO DE TESTE, nunca em banco real: o fluxo do desenho, na SOE Sales, com a automação desligada. Precisa do 66.
do $$ declare et uuid; tag uuid; f uuid; begin
  if not exists(select 1 from auth.users where email like '%@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if;
  select e.id into et from public.funil_etapas e join public.funis u on u.id=e.funil_id where u.empresa_id='soe-sales' and u.ativo and e.tipo='aberta' and not e.automatica and not e.exige_data order by u.ordem, u.nome, e.ordem offset 1 limit 1;
  insert into public.etiquetas(empresa_id,nome) values ('soe-sales','Cliente') on conflict do nothing;
  select id into tag from public.etiquetas where empresa_id='soe-sales' and nome='Cliente';
  insert into public.fluxos(empresa_id,nome,passos) values ('soe-sales','Primeiro atendimento',jsonb_build_array(
    jsonb_build_object('id','p1','tipo','mensagem','texto','Oi, {nome}! Aqui é da SOE Sales.','vai','p2'),
    jsonb_build_object('id','p2','tipo','pergunta','texto','Como posso ajudar?','opcoes',jsonb_build_array(
      jsonb_build_object('texto','Conhecer os planos','vai','p3'), jsonb_build_object('texto','Já sou cliente','vai','p5'), jsonb_build_object('texto','Falar com alguém','vai','p6'))),
    jsonb_build_object('id','p3','tipo','ia','vai',case when et is not null then 'p4' end),
    case when et is not null then jsonb_build_object('id','p4','tipo','etapa','etapa',et) else jsonb_build_object('id','p4','tipo','pessoa') end,
    jsonb_build_object('id','p5','tipo','etiqueta','etiqueta',tag,'vai','p6'),
    jsonb_build_object('id','p6','tipo','pessoa'))) on conflict do nothing returning id into f;
  if f is not null then insert into public.automacoes(empresa_id,tipo,nome,fluxo_id) values ('soe-sales','primeira_mensagem','Cliente chamou no WhatsApp',f) on conflict do nothing; end if; end $$;
