-- 73. Contratos, cobranças dos clientes e ganhos da equipe (aprovado pelo Neto em 01/01/2027). Precisa do 72. Vale para teste e produção.
-- Seis tabelas novas. Das antigas: um gatilho em cobrancas, uma regra que só restringe em auditoria e uma linha em juntar_contatos().
-- O sistema calcula e registra. Não transfere dinheiro.

-- Direção do grupo e financeiro da empresa. O Implantador fica de fora: pode() o deixaria entrar.
create function public.cuida_do_dinheiro(p_empresa text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.empresas e where e.id=p_empresa and e.tipo='propria' and (public.sou_super() or (e.ativa and exists(select 1 from public.acessos a
    where a.email=public.meu_email() and a.empresa_id=e.id and a.ativo and (a.vale_ate is null or a.vale_ate>now())
      and (a.perfil='financeiro' or 'financeiro'=any(public.perfis_liberados(a.cargo_id,a.departamentos,current_setting('transaction_read_only')='on'))))))) $$;

-- 1. Como cada pessoa ganha. Uma pessoa pode ter várias formas.
create table public.formas_de_ganho (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  email text not null check (email=lower(trim(email)) and email<>''), tipo text not null check (tipo in ('fixo','percentual','por_cliente','por_implantacao')),
  valor numeric(12,2) not null check (valor>0), repete text not null check (repete in ('uma_vez','todo_mes')),
  base text check (base in ('proprias','empresa')), atraso text not null default 'espera' check (atraso in ('espera','paga','decide')), observacao text check (length(observacao)<=500),
  desde date not null default (now() at time zone 'America/Sao_Paulo')::date, ate date, criado_por text default public.meu_email(), criado_em timestamptz not null default now(),
  check ((tipo='percentual')=(base is not null)), check (tipo<>'percentual' or valor<=100), check (tipo<>'por_implantacao' or repete='uma_vez'), check (ate>=desde));
create index on public.formas_de_ganho(empresa_id);

-- 2. Contrato do cliente. O do CRM (SOE Sales) aponta para a empresa cliente e usa as cobranças que já existem: nada é lançado duas vezes.
create table public.contratos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas,
  contato_id uuid, crm_id text unique references public.empresas, negocio_id uuid, servico text not null check (trim(servico)<>'' and length(servico)<=120),
  valor_fechamento numeric(12,2) not null default 0 check (valor_fechamento>=0), fechamento_vence_em date, mensalidade numeric(12,2) not null default 0 check (mensalidade>=0), primeira_mensalidade date,
  abre_em date not null default (now() at time zone 'America/Sao_Paulo')::date, corta_em date, observacao text check (length(observacao)<=1000), criado_por text default public.meu_email(), criado_em timestamptz not null default now(),
  unique (id, empresa_id), foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id), foreign key (negocio_id, empresa_id) references public.negocios(id, empresa_id),
  check (num_nonnulls(contato_id,crm_id)=1), check (crm_id is null or (valor_fechamento=0 and mensalidade=0)),
  check ((valor_fechamento=0 or fechamento_vence_em is not null) and (mensalidade=0 or primeira_mensalidade is not null)), check (corta_em>=abre_em));
create index on public.contratos(empresa_id); create index on public.contratos(contato_id);

-- 3. Quem trabalha no contrato. valor é o combinado deste cliente: em reais, ou em % para quem vendeu. Vazio, vale o da forma de ganho.
create table public.contrato_pessoas (id uuid primary key default gen_random_uuid(), contrato_id uuid not null, empresa_id text not null, email text not null check (email=lower(trim(email)) and email<>''),
  papel text not null check (papel in ('vendeu','atende','implanta')), valor numeric(12,2) check (valor>0), unique (contrato_id, email, papel),
  foreign key (contrato_id, empresa_id) references public.contratos(id, empresa_id) on delete cascade, check (papel<>'vendeu' or valor<=100));

-- 4. Cada cobrança do contrato.
create table public.contrato_parcelas (id uuid primary key default gen_random_uuid(), contrato_id uuid not null, empresa_id text not null, tipo text not null check (tipo in ('fechamento','mensalidade','avulsa')),
  descricao text not null check (trim(descricao)<>''), competencia date, valor numeric(12,2) not null check (valor>0), vence_em date not null,
  paga_em date, forma text check (forma in ('pix','boleto','cartao','transferencia','dinheiro')), cancelada_em timestamptz, motivo text, criado_por text default public.meu_email(), criado_em timestamptz not null default now(), alterado_por text,
  foreign key (contrato_id, empresa_id) references public.contratos(id, empresa_id) on delete cascade,
  check ((tipo='mensalidade')=(competencia is not null)), check ((paga_em is null)=(forma is null)), check (paga_em is null or cancelada_em is null));
-- Conta também a cancelada: gerar o mês de novo não cobra quem foi isentado.
create unique index uma_parcela_por_mes on public.contrato_parcelas(contrato_id, competencia) where tipo='mensalidade';
create unique index um_fechamento on public.contrato_parcelas(contrato_id) where tipo='fechamento';
create index on public.contrato_parcelas(empresa_id, vence_em) where paga_em is null and cancelada_em is null;

-- 5. O mês de repasse de cada empresa: que pagamentos entram nele e até quando a equipe recebe.
create table public.fechamentos (empresa_id text not null references public.empresas on delete cascade, mes date not null check (mes=date_trunc('month',mes)), abre_em date not null, corta_em date not null, pagar_ate date not null,
  observacao text check (length(observacao)<=500), fechado_em timestamptz, fechado_por text, primary key (empresa_id, mes), check (corta_em>=abre_em), check (pagar_ate>=corta_em));

-- 6. O que cada pessoa tem a receber. O valor é gravado: mudar a forma de ganho não mexe no que já foi liberado.
create table public.ganhos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, email text not null, forma_id uuid not null references public.formas_de_ganho, contrato_id uuid references public.contratos,
  parcela_id uuid references public.contrato_parcelas, cobranca_id uuid references public.cobrancas, fixo_de date, descricao text not null, valor numeric(12,2) not null check (valor>0), vence_em date not null,
  situacao text not null default 'previsto' check (situacao in ('previsto','liberado','segurado','pago')), adiantado boolean not null default false, competencia date, pagar_ate date, pago_em date,
  decidido_por text, observacao text check (length(observacao)<=500), criado_em timestamptz not null default now(),
  unique nulls not distinct (forma_id, parcela_id, cobranca_id, fixo_de), check (num_nonnulls(parcela_id,cobranca_id,fixo_de)=1),
  check ((situacao in ('liberado','pago'))=(competencia is not null and pagar_ate is not null)), check ((situacao='pago')=(pago_em is not null)));
create index on public.ganhos(email, situacao); create index on public.ganhos(contrato_id); create index on public.ganhos(empresa_id, competencia);

-- Cálculo. Estas funções não são abertas a ninguém: só os gatilhos e as ações abaixo as chamam.
-- Avulsa não gera ganho. "Primeira" é a do fechamento; sem fechamento, a primeira que vence.
create function public.ganhos_do_contrato(p_contrato uuid) returns table(forma_id uuid, email text, parcela_id uuid, cobranca_id uuid, descricao text, valor numeric, vence_em date, paga_em date) language sql stable security definer set search_path='' as $$
  with c as (select k.*, coalesce((select o.nome from public.contatos o where o.id=k.contato_id),(select e.nome from public.empresas e where e.id=k.crm_id)) cliente from public.contratos k where k.id=p_contrato),
  q as (select p.id parcela, null::uuid cobranca, p.tipo='fechamento' entrada, p.competencia, p.valor, p.vence_em, p.paga_em from public.contrato_parcelas p where p.contrato_id=p_contrato and p.cancelada_em is null and p.tipo<>'avulsa'
    union all select null, b.id, b.tipo='setup', b.competencia, b.valor, b.vence_em, b.paga_em from c join public.cobrancas b on b.empresa_id=c.crm_id where b.cancelada_em is null and b.tipo<>'avulsa'),
  r as (select q.*, row_number() over (order by q.entrada desc, q.vence_em, q.parcela, q.cobranca)=1 primeira from q),
  v as (select f.id, f.email, r.parcela, r.cobranca, case f.tipo when 'percentual' then 'Comissão' when 'por_cliente' then 'Cliente ativo' else 'Implantação' end||': '||c.cliente||coalesce(to_char(r.competencia,' (MM/YYYY)'),'') descricao,
      case when f.tipo='percentual' then round(r.valor*coalesce(cp.valor,f.valor)/100,2) else coalesce(cp.valor,f.valor) end valor, r.vence_em, r.paga_em
    from c cross join r join public.formas_de_ganho f on f.empresa_id=c.empresa_id and f.tipo<>'fixo' and r.vence_em>=f.desde and (f.ate is null or r.vence_em<=f.ate)
    left join public.contrato_pessoas cp on cp.contrato_id=c.id and cp.email=f.email and cp.papel=case f.tipo when 'percentual' then 'vendeu' when 'por_cliente' then 'atende' else 'implanta' end
    where (cp.id is not null or f.base='empresa') and case when f.repete='uma_vez' then r.primeira when f.tipo='percentual' then true else r.competencia is not null end)
  select * from v where v.valor>0 $$;

-- O mês em que uma data entra. Mês fechado não recebe mais nada: passa para o seguinte aberto.
create function public.mes_do_repasse(p_empresa text, p_data date, out mes date, out pagar_ate date) language plpgsql stable security definer set search_path='' as $$ begin
  mes := coalesce((select f.mes from public.fechamentos f where f.empresa_id=p_empresa and p_data between f.abre_em and f.corta_em order by f.mes limit 1), date_trunc('month',p_data)::date);
  while exists(select 1 from public.fechamentos f where f.empresa_id=p_empresa and f.mes=mes_do_repasse.mes and f.fechado_em is not null) loop mes := (mes+interval '1 month')::date; end loop;
  pagar_ate := coalesce((select f.pagar_ate from public.fechamentos f where f.empresa_id=p_empresa and f.mes=mes_do_repasse.mes), (mes+interval '1 month')::date+9); end $$;

create function public.acertar_ganhos(p_contrato uuid) returns void language plpgsql security definer set search_path='' as $$ begin
  perform 1 from public.contratos where id=p_contrato for update;
  if exists(select 1 from public.ganhos g left join public.contrato_parcelas p on p.id=g.parcela_id left join public.cobrancas b on b.id=g.cobranca_id
    where g.contrato_id=p_contrato and g.situacao='pago' and not g.adiantado and coalesce(p.paga_em,b.paga_em) is null) then raise exception 'Este pagamento já foi repassado à equipe. Desfaça primeiro o repasse'; end if;
  -- O cliente não pagou mais: volta a ser previsão.
  update public.ganhos g set situacao='previsto', competencia=null, pagar_ate=null where g.contrato_id=p_contrato and g.situacao='liberado' and not g.adiantado
    and not exists(select 1 from public.contrato_parcelas p where p.id=g.parcela_id and p.paga_em is not null) and not exists(select 1 from public.cobrancas b where b.id=g.cobranca_id and b.paga_em is not null);
  delete from public.ganhos g where g.contrato_id=p_contrato and g.situacao in ('previsto','segurado')
    and not exists(select 1 from public.ganhos_do_contrato(p_contrato) d where d.forma_id=g.forma_id and d.parcela_id is not distinct from g.parcela_id and d.cobranca_id is not distinct from g.cobranca_id);
  insert into public.ganhos as g (empresa_id,email,forma_id,contrato_id,parcela_id,cobranca_id,descricao,valor,vence_em)
    select c.empresa_id,d.email,d.forma_id,c.id,d.parcela_id,d.cobranca_id,d.descricao,d.valor,d.vence_em from public.contratos c cross join lateral public.ganhos_do_contrato(c.id) d where c.id=p_contrato
    on conflict (forma_id,parcela_id,cobranca_id,fixo_de) do update set valor=excluded.valor, descricao=excluded.descricao, vence_em=excluded.vence_em where g.situacao in ('previsto','segurado');
  -- O cliente pagou: libera no mês do pagamento. O que a direção segurou continua segurado.
  update public.ganhos g set situacao='liberado', competencia=m.mes, pagar_ate=m.pagar_ate from public.ganhos_do_contrato(p_contrato) d, lateral public.mes_do_repasse((select empresa_id from public.contratos where id=p_contrato), d.paga_em) m
    where g.contrato_id=p_contrato and g.situacao='previsto' and d.paga_em is not null and d.forma_id=g.forma_id and d.parcela_id is not distinct from g.parcela_id and d.cobranca_id is not distinct from g.cobranca_id; end $$;

create function public.tg_contrato() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if tg_when='BEFORE' then
    if new.crm_id is not null and not exists(select 1 from public.empresas e join public.empresas d on d.id=new.empresa_id and d.marca_id=e.marca_id where e.id=new.crm_id and e.tipo='cliente') then raise exception 'Este CRM não é de um cliente desta empresa'; end if;
    if new.negocio_id is not null and not exists(select 1 from public.negocios where id=new.negocio_id and contato_id is not distinct from new.contato_id) and new.crm_id is null then raise exception 'A venda é de outro cliente'; end if;
    return new; end if;
  -- Nasce com quem foi escolhido na venda ou na implantação.
  if tg_op='INSERT' then insert into public.contrato_pessoas(contrato_id,empresa_id,email,papel) select distinct new.id,new.empresa_id,x.email,x.papel from (
      select n.responsavel email,'vendeu' papel from public.negocios n where n.id=new.negocio_id
      union all select t.responsavel, case when p.nome ilike '%implanta%' then 'implanta' else 'atende' end from public.tarefas t join public.partes_da_venda p on p.id=t.parte_id where t.negocio_id=new.negocio_id
      union all select i.responsavel,'implanta' from public.implantacoes i where i.empresa_id=new.crm_id union all select i.responsavel_cs,'atende' from public.implantacoes i where i.empresa_id=new.crm_id) x
    where x.email is not null and public.e_da_equipe_da(new.empresa_id,x.email) on conflict do nothing; end if;
  if new.valor_fechamento>0 then insert into public.contrato_parcelas as p (contrato_id,empresa_id,tipo,descricao,valor,vence_em) values (new.id,new.empresa_id,'fechamento','Fechamento',new.valor_fechamento,new.fechamento_vence_em)
    on conflict (contrato_id) where tipo='fechamento' do update set valor=excluded.valor, vence_em=excluded.vence_em where p.paga_em is null and p.cancelada_em is null and (p.valor,p.vence_em) is distinct from (excluded.valor,excluded.vence_em); end if;
  if new.corta_em is not null then update public.contrato_parcelas set cancelada_em=now(), motivo='Contrato encerrado', alterado_por=public.meu_email() where contrato_id=new.id and tipo='mensalidade' and vence_em>new.corta_em and paga_em is null and cancelada_em is null; end if;
  perform public.acertar_ganhos(new.id); return null; end $$;
create trigger confere before insert or update on public.contratos for each row execute function public.tg_contrato();
create trigger acerta after insert or update on public.contratos for each row execute function public.tg_contrato();

create function public.tg_acerta_ganhos() returns trigger language plpgsql security definer set search_path='' as $$ declare c uuid; begin
  if tg_table_name='cobrancas' then select id into c from public.contratos where crm_id=new.empresa_id; else c := (coalesce(new,old)).contrato_id; end if;
  if c is not null then perform public.acertar_ganhos(c); end if; return null; end $$;
create trigger acerta after insert or update on public.contrato_parcelas for each row execute function public.tg_acerta_ganhos();
create trigger acerta after insert or update or delete on public.contrato_pessoas for each row execute function public.tg_acerta_ganhos();
create trigger acerta_ganhos after insert or update on public.cobrancas for each row execute function public.tg_acerta_ganhos();

create function public.tg_pessoa_do_ganho() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if not public.e_da_equipe_da(new.empresa_id,new.email) then raise exception 'Esta pessoa não é da equipe desta empresa'; end if; return new; end $$;
create trigger equipe before insert on public.formas_de_ganho for each row execute function public.tg_pessoa_do_ganho();
create trigger equipe before insert on public.contrato_pessoas for each row execute function public.tg_pessoa_do_ganho();

create function public.tg_forma_de_ganho() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.tipo='fixo' then
    delete from public.ganhos where forma_id=new.id and situacao='previsto' and (fixo_de>new.ate or (fixo_de+interval '1 month')::date<=new.desde or (new.repete='uma_vez' and fixo_de<>date_trunc('month',new.desde)));
    update public.ganhos set valor=new.valor where forma_id=new.id and situacao='previsto';
  else perform public.acertar_ganhos(c.id) from (select id from public.contratos where empresa_id=new.empresa_id order by id) c; end if; return null; end $$;
create trigger acerta after insert or update on public.formas_de_ganho for each row execute function public.tg_forma_de_ganho();

-- Mudar a data limite do mês vale para o que ainda não foi pago.
create function public.tg_fechamento() returns trigger language plpgsql security definer set search_path='' as $$ begin
  update public.ganhos set pagar_ate=new.pagar_ate where empresa_id=new.empresa_id and competencia=new.mes and situacao='liberado'; return null; end $$;
create trigger acerta after update of pagar_ate on public.fechamentos for each row execute function public.tg_fechamento();

-- Ações da tela.
create function public.mudar_parcela(p_id uuid, p_acao text, p_data date default null, p_forma text default null, p_motivo text default null) returns void language plpgsql security definer set search_path='' as $$ declare c public.contrato_parcelas; begin
  select * into c from public.contrato_parcelas where id=p_id for update; if c.id is null or public.cuida_do_dinheiro(c.empresa_id) is not true then raise exception 'Sem permissão'; end if;
  if p_acao='reabrir' then
    if c.paga_em is null and c.cancelada_em is null then raise exception 'Esta cobrança já está aberta'; end if;
    update public.contrato_parcelas set paga_em=null,forma=null,cancelada_em=null,motivo=null,alterado_por=public.meu_email() where id=c.id; return; end if;
  if c.paga_em is not null or c.cancelada_em is not null then raise exception 'Esta cobrança já foi paga ou cancelada. Atualize a página'; end if;
  if p_acao='pagar' then
    if p_data is null or p_data>public.hoje_sp() or p_forma is null then raise exception 'Informe a data e a forma do pagamento. A data não pode ser futura'; end if;
    update public.contrato_parcelas set paga_em=p_data,forma=p_forma,alterado_por=public.meu_email() where id=c.id;
  elsif p_acao='cancelar' then if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
    update public.contrato_parcelas set cancelada_em=now(),motivo=trim(p_motivo),alterado_por=public.meu_email() where id=c.id;
  else raise exception 'Ação desconhecida'; end if; end $$;

-- Prepara o mês em todas as empresas de quem chama: mensalidades, fixos e o que é pago mesmo com atraso. Pode rodar de novo à vontade.
create function public.gerar_mes(p_mes date) returns int language plpgsql security definer set search_path='' as $$ declare m date := date_trunc('month',p_mes)::date; fim date := (date_trunc('month',p_mes)+interval '1 month')::date-1; este date := date_trunc('month',public.hoje_sp())::date; e text; n int := 0; begin
  if m is null or m>public.hoje_sp()+62 or m<public.hoje_sp()-366 then raise exception 'Escolha um mês próximo'; end if;
  for e in select id from public.empresas where public.cuida_do_dinheiro(id) order by id loop n := n+1;
    insert into public.fechamentos(empresa_id,mes,abre_em,corta_em,pagar_ate) values (e,m,m,fim,fim+10) on conflict do nothing;
    insert into public.contrato_parcelas(contrato_id,empresa_id,tipo,descricao,competencia,valor,vence_em)
      select c.id,e,'mensalidade','Mensalidade '||to_char(m,'MM/YYYY'),m,c.mensalidade,v.dia from public.contratos c cross join lateral (select m+(least(extract(day from c.primeira_mensalidade),extract(day from fim))::int-1) dia) v
      where c.empresa_id=e and c.mensalidade>0 and v.dia>=c.primeira_mensalidade and (c.corta_em is null or v.dia<=c.corta_em) on conflict do nothing;
    continue when exists(select 1 from public.fechamentos f where f.empresa_id=e and f.mes=m and f.fechado_em is not null);
    -- shortcut: fixo cheio no mês em que começa ou termina, sem proporção por dias; fazer conta por dia se a direção pedir.
    insert into public.ganhos(empresa_id,email,forma_id,fixo_de,descricao,valor,vence_em) select e,f.email,f.id,m,'Fixo ('||to_char(m,'MM/YYYY')||')',f.valor,fim from public.formas_de_ganho f
      where f.empresa_id=e and f.tipo='fixo' and f.desde<=fim and (f.ate is null or f.ate>=m) and (f.repete='todo_mes' or date_trunc('month',f.desde)=m) on conflict do nothing;
    update public.ganhos g set situacao='liberado', competencia=m, pagar_ate=f.pagar_ate from public.fechamentos f where f.empresa_id=e and f.mes=m and m<=este and g.empresa_id=e and g.fixo_de=m and g.situacao='previsto';
    update public.ganhos g set situacao='liberado', adiantado=true, competencia=r.mes, pagar_ate=r.pagar_ate from public.ganhos x join public.formas_de_ganho f on f.id=x.forma_id and f.atraso='paga' cross join lateral public.mes_do_repasse(e,x.vence_em) r
      where x.id=g.id and g.empresa_id=e and g.situacao='previsto' and g.fixo_de is null and g.vence_em<=public.hoje_sp();
  end loop;
  if n=0 then raise exception 'Sem permissão'; end if; return n; end $$;

create function public.fechar_mes(p_empresa text, p_mes date, p_fechar boolean default true) returns void language plpgsql security definer set search_path='' as $$ begin
  if public.cuida_do_dinheiro(p_empresa) is not true or (not p_fechar and public.sou_super() is not true) then raise exception 'Sem permissão'; end if;
  if p_fechar and exists(select 1 from public.fechamentos where empresa_id=p_empresa and mes=p_mes and corta_em>=public.hoje_sp()) then raise exception 'Este mês ainda não chegou à data de corte'; end if;
  update public.fechamentos set fechado_em=case when p_fechar then now() end, fechado_por=case when p_fechar then public.meu_email() end where empresa_id=p_empresa and mes=p_mes and (fechado_em is null)=p_fechar;
  if not found then raise exception 'Mês não encontrado ou já nessa situação'; end if; end $$;

-- Cliente atrasado ou caso especial: só a direção do grupo decide, e diz por quê. A pessoa lê a observação.
create function public.decidir_ganho(p_id uuid, p_acao text, p_observacao text) returns void language plpgsql security definer set search_path='' as $$ declare g public.ganhos; r record; pago boolean; begin
  if public.sou_super() is not true then raise exception 'Só a direção do grupo decide'; end if;
  if coalesce(trim(p_observacao),'')='' then raise exception 'Escreva a observação'; end if;
  select * into g from public.ganhos where id=p_id for update;
  if g.id is null or g.situacao='pago' then raise exception 'Este ganho já foi pago ou não existe'; end if;
  if p_acao='segurar' then update public.ganhos set situacao='segurado', adiantado=false, competencia=null, pagar_ate=null, decidido_por=public.meu_email(), observacao=trim(p_observacao) where id=g.id;
  elsif p_acao='liberar' then
    if g.situacao='liberado' then raise exception 'Este ganho já está liberado'; end if;
    select * into r from public.mes_do_repasse(g.empresa_id,public.hoje_sp());
    pago := g.fixo_de is not null or exists(select 1 from public.contrato_parcelas where id=g.parcela_id and paga_em is not null) or exists(select 1 from public.cobrancas where id=g.cobranca_id and paga_em is not null);
    update public.ganhos set situacao='liberado', adiantado=not pago, competencia=r.mes, pagar_ate=r.pagar_ate, decidido_por=public.meu_email(), observacao=trim(p_observacao) where id=g.id;
  else raise exception 'Ação desconhecida'; end if; end $$;

-- Marca o que foi pago à equipe. Sem data, desfaz.
create function public.pagar_ganhos(p_ids uuid[], p_data date default null) returns int language plpgsql security definer set search_path='' as $$ declare n int; begin
  if p_data>public.hoje_sp() then raise exception 'A data não pode ser futura'; end if;
  perform 1 from public.ganhos where id=any(p_ids) order by id for update;
  if coalesce(cardinality(p_ids),0)=0 or exists(select 1 from unnest(p_ids) x left join public.ganhos g on g.id=x where g.id is null or public.cuida_do_dinheiro(g.empresa_id) is not true) then raise exception 'Sem permissão'; end if;
  if exists(select 1 from public.ganhos where id=any(p_ids) and situacao<>case when p_data is null then 'pago' else 'liberado' end) then raise exception 'Algum item mudou de situação. Atualize a página'; end if;
  update public.ganhos set situacao=case when p_data is null then 'liberado' else 'pago' end, pago_em=p_data where id=any(p_ids); get diagnostics n=row_count; return n; end $$;

-- Quem lê e quem escreve.
do $$ declare t text; begin
  foreach t in array array['formas_de_ganho','contratos','contrato_pessoas','contrato_parcelas','fechamentos','ganhos'] loop
    execute format('alter table public.%I enable row level security; revoke all on public.%I from anon, authenticated; grant select on public.%I to authenticated',t,t,t);
    execute format('create policy ve on public.%I for select to authenticated using (public.cuida_do_dinheiro(empresa_id)%s)',t,case when t='ganhos' then ' or email=public.meu_email()' else '' end);
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.tg_auditoria()',t);
  end loop; end $$;
-- Ninguém define o próprio ganho, só a direção do grupo.
grant insert (empresa_id,email,tipo,valor,repete,base,atraso,observacao,desde,ate), update (valor,repete,base,atraso,observacao,desde,ate) on public.formas_de_ganho to authenticated;
create policy inclui on public.formas_de_ganho for insert to authenticated with check (public.cuida_do_dinheiro(empresa_id) and (email<>public.meu_email() or public.sou_super()));
create policy muda on public.formas_de_ganho for update to authenticated using (public.cuida_do_dinheiro(empresa_id) and (email<>public.meu_email() or public.sou_super()));
grant insert (contrato_id,empresa_id,email,papel,valor), update (valor), delete on public.contrato_pessoas to authenticated;
create policy cuida on public.contrato_pessoas for all to authenticated using (public.cuida_do_dinheiro(empresa_id) and (email<>public.meu_email() or public.sou_super()));
grant insert (empresa_id,contato_id,crm_id,negocio_id,servico,valor_fechamento,fechamento_vence_em,mensalidade,primeira_mensalidade,abre_em,corta_em,observacao),
  update (servico,valor_fechamento,fechamento_vence_em,mensalidade,primeira_mensalidade,abre_em,corta_em,observacao) on public.contratos to authenticated;
create policy inclui on public.contratos for insert to authenticated with check (public.cuida_do_dinheiro(empresa_id));
create policy muda on public.contratos for update to authenticated using (public.cuida_do_dinheiro(empresa_id));
grant insert (contrato_id,empresa_id,tipo,descricao,valor,vence_em) on public.contrato_parcelas to authenticated;
create policy avulsa on public.contrato_parcelas for insert to authenticated with check (tipo='avulsa' and public.cuida_do_dinheiro(empresa_id) and exists(select 1 from public.contratos c where c.id=contrato_id and c.crm_id is null));
grant update (abre_em,corta_em,pagar_ate,observacao) on public.fechamentos to authenticated;
create policy muda on public.fechamentos for update to authenticated using (fechado_em is null and public.cuida_do_dinheiro(empresa_id)) with check (public.cuida_do_dinheiro(empresa_id));
-- Só restringe: sem isto, o histórico mostraria estes valores ao Implantador.
create policy dinheiro_ve on public.auditoria as restrictive for select to authenticated
  using (tabela not in ('formas_de_ganho','contratos','contrato_pessoas','contrato_parcelas','fechamentos','ganhos') or public.cuida_do_dinheiro(empresa_id));

revoke all on function public.cuida_do_dinheiro(text), public.ganhos_do_contrato(uuid), public.mes_do_repasse(text,date), public.acertar_ganhos(uuid), public.tg_contrato(), public.tg_acerta_ganhos(), public.tg_pessoa_do_ganho(), public.tg_forma_de_ganho(), public.tg_fechamento(),
  public.mudar_parcela(uuid,text,date,text,text), public.gerar_mes(date), public.fechar_mes(text,date,boolean), public.decidir_ganho(uuid,text,text), public.pagar_ganhos(uuid[],date) from public, anon, authenticated;
grant execute on function public.cuida_do_dinheiro(text), public.mudar_parcela(uuid,text,date,text,text), public.gerar_mes(date), public.fechar_mes(text,date,boolean), public.decidir_ganho(uuid,text,text), public.pagar_ganhos(uuid[],date) to authenticated;

-- Juntar contatos repetidos leva o contrato junto. O resto da função não muda.
do $$ declare d text := pg_get_functiondef('public.juntar_contatos(uuid,uuid)'::regprocedure); de text := 'update public.tarefas set contato_id=a.id where contato_id=b.id;'; begin
  if position(de in d)=0 then raise exception 'Trecho não encontrado em juntar_contatos'; end if;
  execute replace(d,de,'update public.contratos set contato_id=a.id where contato_id=b.id; '||de); end $$;
