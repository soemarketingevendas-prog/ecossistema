-- 66. Entrada da equipe no CRM do cliente, com registro (0.38.0).
-- Até aqui o Diretor do grupo e o Implantador abriam o menu do cliente, mas o banco não mostrava os dados dele.
-- Agora eles entram com um motivo: na hora (entrada livre) ou depois do sim do cliente (pedido). A entrada vale 24 horas
-- e, enquanto vale, a pessoa age como o administrador daquele cliente. Tudo fica gravado.
-- Desenho: docs/superpowers/specs/2026-12-30-entrada-no-crm-do-cliente-design.md

-- 1. O registro. Ninguém lê a tabela direto: só pelas funções abaixo.
create table public.entradas_no_cliente (id bigint generated always as identity primary key, empresa_id text not null references public.empresas on delete cascade, autor text not null,
  motivo text not null check (length(btrim(motivo)) between 5 and 500), tipo text not null check (tipo in ('livre','pedido')),
  situacao text not null check (situacao in ('aberta','pendente','aprovada','negada')), respondido_por text, respondido_em timestamptz, criado_em timestamptz not null default now(), vale_ate timestamptz);
create index entradas_no_cliente_de on public.entradas_no_cliente (empresa_id, autor, vale_ate);
alter table public.entradas_no_cliente enable row level security;
revoke all on public.entradas_no_cliente from public, anon, authenticated;

-- 2. A entrada que está valendo. Perdeu o cargo, perdeu a entrada.
create function public.entrou(p_empresa text) returns boolean language sql stable security definer set search_path='' as $$
  select public.sou_gestor() and exists(select 1 from public.entradas_no_cliente x join public.empresas e on e.id=x.empresa_id and e.tipo='cliente' and e.ativa
    where x.empresa_id=p_empresa and x.autor=public.meu_email() and x.situacao in ('aberta','aprovada') and x.vale_ate>now()) $$;

-- 3. Com a entrada valendo, a pessoa passa onde o administrador do cliente passa. O resto de pode() e dirige() é o de antes.
create or replace function public.pode(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.perfil in ('super','gestor_crm') and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil=any(p_perfis) or (a.perfil='gestor_comercial' and 'comercial'=any(p_perfis))
      or (e.tipo='propria' and a.perfil='socio' and 'admin'=any(p_perfis))
      or (e.tipo='propria' and a.perfil='supervisor' and public.cargos_dos(a.setores) && p_perfis)
      or (e.tipo='propria' and (a.cargo_id is not null or a.departamentos<>'{}') and public.perfis_liberados(a.cargo_id,a.departamentos,current_setting('transaction_read_only')='on') && p_perfis)))))
  or ('admin'=any(p_perfis) and public.entrou(p_empresa)) $$;
create or replace function public.dirige(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo
    and ((a.perfil='super' and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil='admin' or (a.perfil='socio' and e.tipo='propria'))))) or public.entrou(p_empresa) $$;

-- 4. A tela recebe o cliente em que a pessoa entrou com o cargo de administrador; sem entrada, com o cargo dela, e a tela pede o motivo.
create or replace function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[], setores text[], cargo text, nivel text, area text, departamentos jsonb) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,case when a.empresa_id is null and e.tipo='cliente' and public.entrou(e.id) then 'admin'::public.perfil else a.perfil end,
    jsonb_build_object('id',m.id,'nome',m.nome,'logo',case when e.tipo='propria' then m.logo_url end,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem), a.setores, c.nome, c.nivel, c.area,
    coalesce((select jsonb_object_agg(d.key,d.v) from (select key, min(value) v from (select * from jsonb_each_text(a.departamentos) union all select * from jsonb_each_text(coalesce(c.departamentos,'{}'))) t group by key) d),'{}')
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa and e.tipo<>'padrao' join public.marcas m on m.id=e.marca_id left join public.cargos c on c.id=a.cargo_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;

-- 5. As duas portas.
create function public.entrada_confere(p_empresa text, p_motivo text) returns void language plpgsql stable security definer set search_path='' as $$ begin
  if not public.sou_gestor() then raise exception 'Sem permissão'; end if;
  if not exists(select 1 from public.empresas where id=p_empresa and tipo='cliente' and ativa) then raise exception 'Cliente não encontrado'; end if;
  if length(btrim(coalesce(p_motivo,''))) not between 5 and 500 then raise exception 'Escreva o motivo da entrada, com 5 a 500 letras'; end if; end $$;
create function public.entrar_no_cliente(p_empresa text, p_motivo text) returns void language plpgsql security definer set search_path='' as $$ begin
  perform public.entrada_confere(p_empresa,p_motivo);
  insert into public.entradas_no_cliente(empresa_id,autor,motivo,tipo,situacao,vale_ate) values (p_empresa,public.meu_email(),btrim(p_motivo),'livre','aberta',now()+interval '24 hours'); end $$;
create function public.pedir_entrada(p_empresa text, p_motivo text) returns void language plpgsql security definer set search_path='' as $$ begin
  perform public.entrada_confere(p_empresa,p_motivo);
  if exists(select 1 from public.entradas_no_cliente where empresa_id=p_empresa and autor=public.meu_email() and situacao='pendente') then raise exception 'Já existe um pedido aguardando a resposta do cliente'; end if;
  insert into public.entradas_no_cliente(empresa_id,autor,motivo,tipo,situacao) values (p_empresa,public.meu_email(),btrim(p_motivo),'pedido','pendente'); end $$;

-- 6. Quem responde é da equipe do cliente: administrador ou gestor comercial. Quem entrou pelo salto não responde o próprio pedido.
create function public.responde_entradas(p_empresa text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.acessos a join public.empresas e on e.id=a.empresa_id and e.tipo='cliente' and e.ativa
    where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) and a.empresa_id=p_empresa and a.perfil in ('admin','gestor_comercial')) $$;
create function public.responder_entrada(p_id bigint, p_aprova boolean) returns void language plpgsql security definer set search_path='' as $$ declare emp text; begin
  select empresa_id into emp from public.entradas_no_cliente where id=p_id and situacao='pendente' for update;
  if emp is null or not public.responde_entradas(emp) then raise exception 'Pedido não encontrado'; end if;
  update public.entradas_no_cliente set situacao=case when p_aprova then 'aprovada' else 'negada' end, respondido_por=public.meu_email(), respondido_em=now(),
    vale_ate=case when p_aprova then now()+interval '24 hours' end where id=p_id; end $$;

-- 7. O que cada um vê. A pessoa: a situação da última tentativa dela. O cliente: só os pedidos. O Diretor do grupo: tudo; os outros, as próprias.
create function public.minha_entrada(p_empresa text) returns text language sql stable security definer set search_path='' as $$
  select case when public.entrou(p_empresa) then 'valendo' else (select case when x.situacao in ('pendente','negada') then x.situacao end
    from public.entradas_no_cliente x where x.empresa_id=p_empresa and x.autor=public.meu_email() order by x.id desc limit 1) end $$;
create function public.pedidos_de_entrada(p_empresa text) returns jsonb language sql stable security definer set search_path='' as $$
  select case when public.responde_entradas(p_empresa) then coalesce((select jsonb_agg(to_jsonb(t) order by t.id desc) from (select x.id,x.autor,x.motivo,x.situacao,x.criado_em,x.respondido_por,x.respondido_em,x.vale_ate
    from public.entradas_no_cliente x where x.empresa_id=p_empresa and x.tipo='pedido' order by x.id desc limit 50) t),'[]') else '[]' end $$;
create function public.entradas_registro(p_dias int default 30) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((select jsonb_agg(to_jsonb(t) order by t.id desc) from (select x.id,x.empresa_id,e.nome cliente,x.autor,x.motivo,x.tipo,x.situacao,x.criado_em,x.respondido_por,x.respondido_em,x.vale_ate
    from public.entradas_no_cliente x join public.empresas e on e.id=x.empresa_id
    where (public.sou_super() or x.autor=public.meu_email()) and x.criado_em>now()-make_interval(days=>least(greatest(coalesce(p_dias,30),1),365)) order by x.id desc limit 500) t),'[]') $$;

revoke all on function public.entrou(text), public.entrada_confere(text,text), public.responde_entradas(text), public.entrar_no_cliente(text,text), public.pedir_entrada(text,text),
  public.responder_entrada(bigint,boolean), public.minha_entrada(text), public.pedidos_de_entrada(text), public.entradas_registro(int) from public, anon, authenticated;
grant execute on function public.entrar_no_cliente(text,text), public.pedir_entrada(text,text), public.responder_entrada(bigint,boolean), public.minha_entrada(text),
  public.pedidos_de_entrada(text), public.entradas_registro(int) to authenticated;
