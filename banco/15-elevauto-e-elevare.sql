-- ElevAuto e Elevare entram no grupo, com CRM e os mesmos funis das outras. Pode rodar de novo sem duplicar.
do $$ declare novas text[]; begin
  insert into public.marcas(id,nome,gerencia_crm,cor_principal,cor_destaque,cor_texto_destaque) values
    ('elevauto','ElevAuto',false,'#1c1c1c','#9afd13','#1c1c1c'),('elevare','Elevare',false,'#11161f','#d3a14d','#11161f') on conflict (id) do nothing;
  with n as (insert into public.empresas(id,marca_id,nome,tipo) select id,id,nome,'propria' from public.marcas where id in ('elevauto','elevare')
    on conflict (id) do nothing returning id) select array_agg(id) into novas from n;
  update public.empresa_modulos set ativo=true where modulo_id='crm' and empresa_id=any(novas);
  insert into public.funis(empresa_id,modelo,nome,ordem,recusa_repetido,valor_por_produtos)
    select x,m.modelo,m.nome,m.ordem,m.recusa_repetido,m.valor_por_produtos from unnest(novas) x join public.funis m on m.empresa_id is null and m.modelo in ('venda','prospeccao');
  insert into public.funil_etapas(funil_id,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios)
    select n.id,t.chave,t.nome,t.ordem,t.tipo,t.chance,t.exige_data,t.automatica,t.avisa_anuncios
    from public.funis n join public.funis m on m.empresa_id is null and m.modelo=n.modelo join public.funil_etapas t on t.funil_id=m.id where n.empresa_id=any(novas);
end $$;
