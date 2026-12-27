-- Licenças e cobranças inventadas para os clientes do 11. Nunca rodar em banco real.
insert into public.licencas(empresa_id,plano_id,mensalidade,setup,primeiro_vencimento,contato)
  select e.id,p.id,p.mensalidade,p.setup,(date_trunc('month',public.hoje_sp())-interval '1 month')::date,'Pessoa Fictícia' from public.empresas e join public.planos p on p.nome='Business' where e.nome='Auto Escola Exemplo' and e.tipo='cliente';
insert into public.cobrancas(empresa_id,tipo,descricao,valor,vence_em,paga_em,forma) select empresa_id,'setup','Implantação',setup,primeiro_vencimento,primeiro_vencimento,'pix' from public.licencas;
insert into public.cobrancas(empresa_id,tipo,descricao,competencia,valor,vence_em) select empresa_id,'mensalidade','Mensalidade '||to_char(primeiro_vencimento,'MM/YYYY'),primeiro_vencimento,mensalidade,primeiro_vencimento from public.licencas;
