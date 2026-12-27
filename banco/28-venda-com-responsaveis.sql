-- Venda com responsáveis: o que foi vendido e quem cuida de cada parte. Rode depois do 26. Vale para teste e produção.
-- Cada parte vendida é uma tarefa com parte_id: o responsável da parte é o responsável da tarefa, num lugar só.

create table public.partes_da_venda (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade, nome text not null check (nome=trim(nome) and length(nome) between 2 and 60),
  sugerido text check (sugerido=lower(trim(sugerido)) and sugerido<>''), prazo_dias int not null default 3 check (prazo_dias between 0 and 365), ativo boolean not null default true, unique (empresa_id, nome), unique (id, empresa_id));
alter table public.tarefas add column parte_id uuid, add foreign key (parte_id, empresa_id) references public.partes_da_venda(id, empresa_id),
  add constraint parte_tem_venda check (parte_id is null or (negocio_id is not null and contato_id is not null));
create unique index uma_pessoa_por_parte on public.tarefas(negocio_id, parte_id) where parte_id is not null;
create index on public.tarefas(responsavel, contato_id) where parte_id is not null;

-- Quem pode receber uma parte: a equipe da empresa, o Diretor do grupo e o Implantador. Nunca aluno, instrutor nem consultor de fora.
-- Quem não vende nem configura só pergunta de si.
create function public.pode_cuidar(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as $$
  select (p_email=public.meu_email() or public.pode(p_empresa,'admin','gestor_comercial','comercial','suporte','gestor_crm')) and exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=p_email and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.empresa_id is null and a.perfil in ('super','gestor_crm') and e.tipo='propria')
      or (a.empresa_id=p_empresa and a.perfil not in ('instrutor','aluno','consultor','estrategista') and (a.perfil<>'personalizado' or cardinality(public.perfis_liberados(a.cargo_id,a.departamentos,false))>0)))) $$;
create function public.quem_pode_cuidar(p_empresa text) returns table(email text, perfil public.perfil) language plpgsql stable security definer set search_path='' as $$ begin
  if public.pode_mod(p_empresa,'crm','admin','gestor_comercial','comercial','suporte','gestor_crm') is not true then raise exception 'Sem permissão'; end if;
  return query select a.email, min(a.perfil) from public.acessos a where (a.empresa_id is null or a.empresa_id=p_empresa) and a.ativo and public.pode_cuidar(p_empresa,a.email) group by a.email order by 1; end $$;

alter table public.partes_da_venda enable row level security;
revoke all on public.partes_da_venda from public, anon, authenticated;
grant select, insert, update, delete on public.partes_da_venda to authenticated;
create policy ve on public.partes_da_venda for select to authenticated using (public.pode_cuidar(empresa_id,public.meu_email()));
create policy configura on public.partes_da_venda for all to authenticated using (public.configura(empresa_id)) with check (public.configura(empresa_id) and (sugerido is null or public.pode_cuidar(empresa_id,sugerido)));
create trigger auditar after insert or update or delete on public.partes_da_venda for each row execute function public.tg_auditoria();

-- A parte abre o cliente para o responsável. Por isso ninguém a cria nem a passa adiante direto na tabela.
create function public.tg_tarefa_da_venda() returns trigger language plpgsql set search_path='' as $$ begin
  if current_user='authenticated' and (case tg_op when 'INSERT' then new.parte_id is not null when 'DELETE' then old.parte_id is not null
    else (old.parte_id is not null or new.parte_id is not null) and (new.parte_id,new.empresa_id,new.contato_id,new.negocio_id,new.responsavel) is distinct from (old.parte_id,old.empresa_id,old.contato_id,old.negocio_id,old.responsavel) end) then
    raise exception 'Esta tarefa é parte de uma venda. Troque o responsável na ficha da venda'; end if;
  return coalesce(new,old); end $$;
create trigger tarefa_da_venda before insert or update or delete on public.tarefas for each row execute function public.tg_tarefa_da_venda();
create policy parte_ve on public.tarefas for select to authenticated using (parte_id is not null and public.modulo_ligado(empresa_id,'crm') and ((responsavel=public.meu_email() and public.pode_cuidar(empresa_id,responsavel)) or public.supervisiona(empresa_id,responsavel)));
create policy parte_faz on public.tarefas for update to authenticated using (parte_id is not null and responsavel=public.meu_email() and public.modulo_ligado(empresa_id,'crm') and public.pode_cuidar(empresa_id,responsavel))
  with check (parte_id is not null and responsavel=public.meu_email());

-- p_partes é a lista inteira: [{"parte":"<id>","responsavel":"<email>"}]. Quem vende escolhe uma vez; depois, só a direção troca.
create function public.definir_responsaveis(p_negocio uuid, p_partes jsonb) returns void language plpgsql security definer set search_path='' as $$
declare n public.negocios; direcao boolean; cliente text; x record; begin
  select * into n from public.negocios where id=p_negocio for update;
  if n.id is null or public.muda_contato(n.empresa_id,n.responsavel) is not true then raise exception 'Sem permissão'; end if;
  if n.situacao<>'ganho' then raise exception 'Só a venda ganha tem responsáveis'; end if;
  direcao := public.pode_mod(n.empresa_id,'crm','admin') is true;
  if not direcao and exists(select 1 from public.tarefas where negocio_id=n.id and parte_id is not null) then raise exception 'Só a direção troca os responsáveis'; end if;
  if jsonb_typeof(p_partes) is distinct from 'array' or jsonb_array_length(p_partes)=0 then raise exception 'Marque o que foi vendido'; end if;
  select nome into cliente from public.contatos where id=n.contato_id;
  for x in select p.id, l.item->>'parte' pedida, p.nome, p.ativo, p.prazo_dias, lower(trim(l.item->>'responsavel')) quem, t.id tarefa, t.responsavel atual, t.feita_em
    from jsonb_array_elements(p_partes) l(item) left join public.partes_da_venda p on p.id::text=l.item->>'parte' and p.empresa_id=n.empresa_id
      left join public.tarefas t on t.negocio_id=n.id and t.parte_id=p.id loop
    if x.id is null or (not x.ativo and x.tarefa is null) then raise exception 'Parte da venda não encontrada'; end if;
    if x.quem is not distinct from x.atual and x.tarefa is not null then continue; end if;
    if x.feita_em is not null then raise exception '% já foi concluída',x.nome; end if;
    if x.quem is null or not public.pode_cuidar(n.empresa_id,x.quem) then raise exception 'Escolha quem cuida de: %',x.nome; end if;
    if x.tarefa is null then
      insert into public.tarefas(empresa_id,contato_id,negocio_id,parte_id,titulo,vence_em,responsavel) values (n.empresa_id,n.contato_id,n.id,x.id,x.nome||': '||cliente,now()+make_interval(days=>x.prazo_dias),x.quem);
    else update public.tarefas set responsavel=x.quem where id=x.tarefa; end if;
    insert into public.negocio_historico(negocio_id,tipo,texto,autor) values (n.id,'venda',x.nome||' com '||x.quem,public.meu_email());
  end loop;
  for x in select t.id, t.feita_em, p.nome from public.tarefas t join public.partes_da_venda p on p.id=t.parte_id where t.negocio_id=n.id and not exists(select 1 from jsonb_array_elements(p_partes) l(item) where l.item->>'parte'=t.parte_id::text) loop
    if x.feita_em is not null then raise exception '% já foi concluída',x.nome; end if;
    delete from public.tarefas where id=x.id;
    insert into public.negocio_historico(negocio_id,tipo,texto,autor) values (n.id,'venda',x.nome||' saiu da venda',public.meu_email());
  end loop; end $$;
-- Ganha e escolhe de uma vez: se um lado for recusado, nada muda. Roda como a pessoa, para valerem as travas do funil.
create function public.ganhar_venda(p_negocio uuid, p_etapa uuid, p_partes jsonb) returns void language plpgsql set search_path='' as $$ begin
  update public.negocios set etapa_id=p_etapa where id=p_negocio; if not found then raise exception 'Sem permissão'; end if;
  perform public.definir_responsaveis(p_negocio,p_partes); end $$;
-- Venda desfeita: o que não foi feito some; o que foi vira tarefa comum e deixa de abrir o cliente.
create function public.tg_venda_desfeita() returns trigger language plpgsql security definer set search_path='' as $$ begin
  delete from public.tarefas where negocio_id=new.id and parte_id is not null and feita_em is null;
  update public.tarefas set parte_id=null where negocio_id=new.id and parte_id is not null; return null; end $$;
create trigger venda_desfeita after update on public.negocios for each row when (old.situacao='ganho' and new.situacao<>'ganho') execute function public.tg_venda_desfeita();

-- Direção, CS e gestor comercial veem todos os clientes; quem vende, os que fechou; o responsável, os da parte dele. Sem valor.
drop function public.clientes_da_empresa(text);
create function public.clientes_da_empresa(p_empresa text) returns table(id uuid, nome text, telefone text, email text, cidade text, primeira_compra timestamptz, ultimo_contato timestamptz, partes jsonb) language plpgsql stable security definer set search_path='' as $$
declare eu text := public.meu_email(); todos boolean := public.pode_mod(p_empresa,'crm','cs','admin','gestor_comercial') is true; vende boolean := public.pode_mod(p_empresa,'crm','comercial') is true; begin
  if (todos or vende or (public.modulo_ligado(p_empresa,'crm') and public.pode_cuidar(p_empresa,eu))) is not true then raise exception 'Sem permissão'; end if;
  return query with c as (select k.contato_id, min(k.em) em from public.compras_da(p_empresa) k group by k.contato_id)
    select o.id,o.nome,o.telefone,o.email,o.cidade,c.em, greatest(c.em,
      (select max(h.criado_em) from public.negocio_historico h join public.negocios n on n.id=h.negocio_id where n.contato_id=o.id and h.tipo='nota'),
      (select max(t.feita_em) from public.tarefas t where t.contato_id=o.id),
      (select max(r.realizada_em) from public.reunioes r where r.contato_id=o.id)),
      coalesce((select jsonb_agg(jsonb_build_object('parte',p.id,'nome',p.nome,'negocio',t.negocio_id,'responsavel',t.responsavel,'feita_em',t.feita_em) order by p.nome,t.criado_em) from public.tarefas t join public.partes_da_venda p on p.id=t.parte_id where t.contato_id=o.id),'[]')
    from c join public.contatos o on o.id=c.contato_id
    where todos or exists(select 1 from public.tarefas t where t.contato_id=o.id and t.parte_id is not null and t.responsavel=eu)
      or (vende and exists(select 1 from public.negocios n join public.funis f on f.id=n.funil_id where n.contato_id=o.id and n.situacao='ganho' and n.responsavel=eu and f.modelo is distinct from 'prospeccao'))
    order by o.nome,o.id; end $$;

do $$ declare f text; begin
  foreach f in array array['pode_cuidar(text,text)','quem_pode_cuidar(text)','definir_responsaveis(uuid,jsonb)','ganhar_venda(uuid,uuid,jsonb)','clientes_da_empresa(text)','tg_tarefa_da_venda()','tg_venda_desfeita()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  foreach f in array array['pode_cuidar(text,text)','quem_pode_cuidar(text)','definir_responsaveis(uuid,jsonb)','ganhar_venda(uuid,uuid,jsonb)','clientes_da_empresa(text)'] loop execute format('grant execute on function public.%s to authenticated',f); end loop;
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.partes_da_venda to service_role'; end if; end $$;
