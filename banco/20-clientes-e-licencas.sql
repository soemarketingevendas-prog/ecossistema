-- Clientes e CRMs: planos, licenças, cobranças e o padrão de cada empresa. Rode depois do 19.

-- O padrão é uma empresa sem pessoas nem dados: só a configuração que o cliente novo recebe.
alter table public.empresas drop constraint empresas_tipo_check;
alter table public.empresas add constraint empresas_tipo_check check (tipo in ('propria','cliente','padrao'));
create unique index um_padrao_por_marca on public.empresas(marca_id) where tipo='padrao';

create table public.planos (id uuid primary key default gen_random_uuid(), nome text not null check (nome=trim(nome) and length(nome) between 2 and 60),
  mensalidade numeric(12,2) not null default 0 check (mensalidade>=0), setup numeric(12,2) not null default 0 check (setup>=0),
  max_usuarios int check (max_usuarios>0), max_canais int check (max_canais>=0), modulos text[] not null default '{}', ativo boolean not null default true,
  alterado_por text, alterado_em timestamptz not null default now());
create unique index planos_nome on public.planos(lower(nome));
create table public.licencas (empresa_id text primary key references public.empresas on delete cascade, plano_id uuid not null references public.planos,
  mensalidade numeric(12,2) not null check (mensalidade>=0), adicionais numeric(12,2) not null default 0 check (adicionais>=0), setup numeric(12,2) not null check (setup>=0),
  usuarios_extra int not null default 0 check (usuarios_extra>=0), canais_extra int not null default 0 check (canais_extra>=0),
  primeiro_vencimento date not null, teste_ate date, contato text, documento text, telefone text, email text, criado_por text, criado_em timestamptz not null default now());
create table public.cobrancas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade,
  tipo text not null check (tipo in ('setup','mensalidade','avulsa')), descricao text not null check (trim(descricao)<>''), competencia date, valor numeric(12,2) not null check (valor>0), vence_em date not null,
  paga_em date, forma text check (forma in ('pix','boleto','cartao','transferencia','dinheiro')), cancelada_em timestamptz, motivo text, criado_por text, criado_em timestamptz not null default now(), alterado_por text,
  check ((tipo='mensalidade')=(competencia is not null)), check ((paga_em is null)=(forma is null)), check (paga_em is null or cancelada_em is null));
-- Conta também a cancelada: gerar o mês de novo não cobra quem foi isentado.
create unique index uma_mensalidade_por_mes on public.cobrancas(empresa_id, competencia) where tipo='mensalidade';
create index on public.cobrancas(vence_em) where paga_em is null and cancelada_em is null;
-- Sem auditoria em planos: sem empresa, ela apareceria com preço para o Implantador.
create trigger auditar after insert or update or delete on public.licencas for each row execute function public.tg_auditoria();
create trigger auditar after insert or update or delete on public.cobrancas for each row execute function public.tg_auditoria();
-- Ninguém lê nem grava direto: só pelas funções abaixo.
do $$ declare t text; begin foreach t in array array['planos','licencas','cobrancas'] loop
  execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); end loop; end $$;

create function public.hoje_sp() returns date language sql stable set search_path='' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create function public.empresa_gestora() returns text language sql stable security definer set search_path='' as
$$ select e.id from public.empresas e join public.marcas m on m.id=e.marca_id where m.gerencia_crm and e.tipo='propria' $$;
create function public.gere_crms() returns boolean language sql stable security definer set search_path='' as
$$ select public.sou_gestor() or public.dirige(public.empresa_gestora()) $$;
-- Não usa pode(): ela também passa o Implantador. "Só ver" vale só em leitura, como em pode().
create function public.ve_valores() returns boolean language sql stable security definer set search_path='' as
$$ select public.sou_super() or public.dirige(public.empresa_gestora()) or exists(select 1 from public.acessos a where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) and a.empresa_id=public.empresa_gestora()
    and (a.perfil='financeiro' or 'financeiro'=any(public.perfis_liberados(a.cargo_id,a.departamentos,current_setting('transaction_read_only')='on')))) $$;
create or replace function public.configura(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.sou_gestor() or (p_empresa is not null and public.pode(p_empresa,'admin','gestor_crm')) or (exists(select 1 from public.empresas where id=p_empresa and tipo='padrao') and public.gere_crms()) $$;
create or replace function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[], setores text[], cargo text, nivel text, area text, departamentos jsonb) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',m.logo_url,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem), a.setores, c.nome, c.nivel, c.area,
    coalesce((select jsonb_object_agg(d.key,d.v) from (select key, min(value) v from (select * from jsonb_each_text(a.departamentos) union all select * from jsonb_each_text(coalesce(c.departamentos,'{}'))) t group by key) d),'{}')
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa and e.tipo<>'padrao' join public.marcas m on m.id=e.marca_id left join public.cargos c on c.id=a.cargo_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;

-- Limite do plano. A trava na licença faz dois cadastros ao mesmo tempo esperarem um pelo outro.
create function public.tg_limite_do_plano() returns trigger language plpgsql security definer set search_path='' as $$ declare l public.licencas; teto int; usados int; begin
  if tg_table_name='acessos' then
    -- Quem já estava dentro continua, mesmo que o plano tenha diminuído.
    if not new.ativo or new.empresa_id is null or (tg_op='UPDATE' and old.ativo and old.email=new.email and old.empresa_id=new.empresa_id) then return new; end if; end if;
  select * into l from public.licencas where empresa_id=new.empresa_id for update; if not found then return new; end if;
  if tg_table_name='acessos' then
    select max_usuarios+l.usuarios_extra into teto from public.planos where id=l.plano_id;
    select count(distinct email) into usados from public.acessos where empresa_id=new.empresa_id and ativo and email<>new.email and (tg_op='INSERT' or id<>old.id);
    if usados>=teto then raise exception 'O plano permite % usuários. Desative alguém ou aumente o plano', teto; end if;
  else
    select max_canais+l.canais_extra into teto from public.planos where id=l.plano_id;
    select count(*) into usados from public.canais where empresa_id=new.empresa_id;
    if usados>=teto then raise exception 'O plano permite % canais. Aumente o plano para ligar outro', teto; end if;
  end if; return new; end $$;
create trigger limite_do_plano before insert or update on public.acessos for each row execute function public.tg_limite_do_plano();
create trigger limite_do_plano before insert on public.canais for each row execute function public.tg_limite_do_plano();

create function public.copiar_funil(p_funil uuid, p_para text) returns void language plpgsql security definer set search_path='' as $$ declare r uuid; begin
  insert into public.funis(empresa_id,modelo,nome,ordem,recusa_repetido,valor_por_produtos) select p_para,modelo,nome,ordem,recusa_repetido,valor_por_produtos from public.funis where id=p_funil returning id into r;
  insert into public.funil_etapas(funil_id,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios) select r,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios from public.funil_etapas where funil_id=p_funil;
  insert into public.funil_checklist(funil_id,texto,ordem) select r,texto,ordem from public.funil_checklist where funil_id=p_funil; end $$;
create function public.copiar_padrao(p_marca text, p_para text) returns void language plpgsql security definer set search_path='' as $$ declare o text; f uuid; begin
  select id into o from public.empresas where marca_id=p_marca and tipo='padrao'; if o is null then raise exception 'Esta empresa ainda não tem um padrão'; end if;
  if not exists(select 1 from public.funis where empresa_id=o and ativo) then raise exception 'O padrão desta empresa está sem funil'; end if;
  -- A empresa nova já nasceu com os departamentos e as etiquetas gerais: aqui vale o padrão.
  delete from public.setores where empresa_id=p_para; delete from public.etiquetas where empresa_id=p_para;
  insert into public.setores(empresa_id,nome) select p_para,nome from public.setores where empresa_id=o and ativo;
  insert into public.etiquetas(empresa_id,nome,grupo,cor) select p_para,nome,grupo,cor from public.etiquetas where empresa_id=o;
  insert into public.campos(empresa_id,alvo,chave,nome,tipo,opcoes,ordem) select p_para,alvo,chave,nome,tipo,opcoes,ordem from public.campos where empresa_id=o;
  insert into public.produtos(empresa_id,nome,preco) select p_para,nome,preco from public.produtos where empresa_id=o and ativo;
  for f in select id from public.funis where empresa_id=o and ativo order by ordem loop perform public.copiar_funil(f,p_para); end loop; end $$;

create function public.painel_crms() returns jsonb language plpgsql stable security definer set search_path='' as $$ declare v boolean := public.ve_valores(); begin
  if not (public.gere_crms() or v) then raise exception 'Sem permissão'; end if;
  return jsonb_build_object(
    'crms', coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'nome',e.nome,'tipo',e.tipo,'ativa',e.ativa,'marca',e.marca_id,'marca_nome',m.nome,'criado_em',e.criado_em,
        'modulos',(select coalesce(jsonb_agg(x.modulo_id),'[]') from public.empresa_modulos x where x.empresa_id=e.id and x.ativo),
        'usuarios',(select count(distinct a.email) from public.acessos a where a.empresa_id=e.id and a.ativo and a.perfil not in ('instrutor','aluno')),
        'canais',(select count(*) from public.canais c where c.empresa_id=e.id),
        'atrasado',exists(select 1 from public.cobrancas c where c.empresa_id=e.id and c.paga_em is null and c.cancelada_em is null and c.vence_em<public.hoje_sp()),
        'licenca',case when l.empresa_id is not null then to_jsonb(l)-case when v then '{}'::text[] else array['mensalidade','adicionais','setup'] end end) order by e.nome)
      from public.empresas e join public.marcas m on m.id=e.marca_id left join public.licencas l on l.empresa_id=e.id where e.tipo<>'padrao'),'[]'),
    'planos', coalesce((select jsonb_agg(to_jsonb(p)-case when v then '{}'::text[] else array['mensalidade','setup'] end order by p.mensalidade,p.nome) from public.planos p),'[]'),
    'padroes', coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'marca',e.marca_id,'marca_nome',m.nome) order by m.nome) from public.empresas e join public.marcas m on m.id=e.marca_id where e.tipo='padrao'),'[]'),
    'modulos', (select jsonb_agg(jsonb_build_object('id',id,'nome',nome,'descricao',descricao,'pronto',pronto) order by ordem) from public.modulos)); end $$;

create function public.conferir_modulos(p_modulos text[], p_marca text) returns void language plpgsql stable security definer set search_path='' as $$ begin
  if exists(select 1 from unnest(p_modulos) x where not exists(select 1 from public.modulos where id=x and pronto)) then raise exception 'Este módulo ainda não está pronto'; end if;
  if 'aulas'=any(p_modulos) and p_marca<>'via-direta' then raise exception 'O módulo de aulas é só da Via Direta'; end if; end $$;
create function public.do_grupo(p_email text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a left join public.empresas e on e.id=a.empresa_id where a.email=p_email and a.ativo and a.perfil not in ('instrutor','aluno') and (a.empresa_id is null or e.tipo='propria')) $$;
create function public.email_do_cliente(p_email text) returns text language plpgsql stable security definer set search_path='' as $$ declare em text := lower(trim(p_email)); begin
  if em is null or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe um e-mail válido'; end if;
  if em=public.meu_email() or public.do_grupo(em) then raise exception 'Este e-mail é da equipe do grupo. Use o e-mail de alguém da empresa cliente'; end if; return em; end $$;

-- p: nome, marca, plano, admin, modulos, primeiro_vencimento, teste_ate, contato, documento, telefone, email, usuarios_extra, canais_extra e, só para quem vê valores, mensalidade, adicionais e setup.
create function public.criar_crm(p jsonb) returns text language plpgsql security definer set search_path='' as $$
declare r text; em text; k public.planos; v jsonb := case when public.ve_valores() then p else '{}' end; l public.licencas; ms text[] := array(select jsonb_array_elements_text(p->'modulos')); begin
  if not public.gere_crms() then raise exception 'Sem permissão'; end if;
  em := public.email_do_cliente(p->>'admin');
  if coalesce(trim(p->>'nome'),'')='' then raise exception 'Informe o nome do cliente'; end if;
  if not exists(select 1 from public.empresas where marca_id=p->>'marca' and tipo='propria' and ativa) then raise exception 'Escolha a empresa que vendeu'; end if;
  select * into k from public.planos where id=(p->>'plano')::uuid and ativo; if k.id is null then raise exception 'Escolha um plano'; end if;
  if cardinality(ms)=0 then raise exception 'Escolha pelo menos um módulo'; end if; perform public.conferir_modulos(ms,p->>'marca');
  if p->>'primeiro_vencimento' is null then raise exception 'Informe o primeiro vencimento'; end if;
  -- Sem isto, o erro da tabela mostraria a linha inteira, com os valores, a quem não os vê.
  if least((p->>'usuarios_extra')::int,(p->>'canais_extra')::int)<0 then raise exception 'Usuários e canais além do plano não podem ser negativos'; end if;
  insert into public.empresas(marca_id,nome,tipo) values (p->>'marca',trim(p->>'nome'),'cliente') returning id into r;
  perform public.copiar_padrao(p->>'marca',r);
  update public.empresa_modulos set ativo=true where empresa_id=r and modulo_id=any(ms);
  insert into public.licencas(empresa_id,plano_id,mensalidade,adicionais,setup,usuarios_extra,canais_extra,primeiro_vencimento,teste_ate,contato,documento,telefone,email,criado_por)
    values (r,k.id,coalesce((v->>'mensalidade')::numeric,k.mensalidade),coalesce((v->>'adicionais')::numeric,0),coalesce((v->>'setup')::numeric,k.setup),coalesce((p->>'usuarios_extra')::int,0),coalesce((p->>'canais_extra')::int,0),
      (p->>'primeiro_vencimento')::date,(p->>'teste_ate')::date,nullif(trim(p->>'contato'),''),nullif(trim(p->>'documento'),''),nullif(trim(p->>'telefone'),''),nullif(trim(p->>'email'),''),public.meu_email()) returning * into l;
  insert into public.acessos(email,perfil,empresa_id) values (em,'admin',r);
  if l.setup>0 then insert into public.cobrancas(empresa_id,tipo,descricao,valor,vence_em,criado_por) values (r,'setup','Implantação',l.setup,l.primeiro_vencimento,public.meu_email()); end if;
  return r; end $$;

-- Também dá plano a cliente antigo, e aí cobra a implantação. Quem não vê valores troca o plano e o preço vem do plano novo.
-- p.antes é o contrato que a tela tinha aberto: se outra pessoa mudou depois, recusa em vez de desfazer.
create function public.salvar_licenca(p_empresa text, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare k public.planos; velha public.licencas; ve boolean := public.ve_valores(); v jsonb := case when ve then p else '{}' end; atual jsonb; begin
  if not public.gere_crms() then raise exception 'Sem permissão'; end if;
  -- A empresa trava antes da licença, na mesma ordem de mudar_acesso_crm.
  select jsonb_build_object('nome',nome) into atual from public.empresas where id=p_empresa and tipo='cliente' for no key update; if not found then raise exception 'Cliente não encontrado'; end if;
  if least((p->>'usuarios_extra')::int,(p->>'canais_extra')::int)<0 then raise exception 'Usuários e canais além do plano não podem ser negativos'; end if;
  if coalesce(trim(p->>'nome'),'')='' then raise exception 'Informe o nome do cliente'; end if; if p->>'primeiro_vencimento' is null then raise exception 'Informe o primeiro vencimento'; end if;
  select * into velha from public.licencas where empresa_id=p_empresa for update;
  if velha.empresa_id is not null then atual := atual||to_jsonb(velha); end if;
  -- Quem não vê valores não os compara: a recusa entregaria o preço por tentativa.
  if p ? 'antes' and not atual @> ((p->'antes')-case when ve then '{}'::text[] else array['mensalidade','adicionais','setup'] end)
    or (p ? 'antes' and velha.empresa_id is not null and not (p->'antes') ? 'plano_id') then raise exception 'O contrato mudou enquanto esta tela estava aberta. Feche e abra de novo'; end if;
  select * into k from public.planos where id=(p->>'plano')::uuid and (ativo or id=velha.plano_id); if k.id is null then raise exception 'Escolha um plano'; end if;
  if velha.plano_id is distinct from k.id then velha.mensalidade:=k.mensalidade; if velha.empresa_id is null then velha.setup:=k.setup; velha.adicionais:=0; end if; end if;
  update public.empresas set nome=trim(p->>'nome') where id=p_empresa and nome<>trim(p->>'nome');
  insert into public.licencas(empresa_id,plano_id,mensalidade,adicionais,setup,usuarios_extra,canais_extra,primeiro_vencimento,teste_ate,contato,documento,telefone,email,criado_por)
    values (p_empresa,k.id,coalesce((v->>'mensalidade')::numeric,velha.mensalidade),coalesce((v->>'adicionais')::numeric,velha.adicionais),coalesce((v->>'setup')::numeric,velha.setup),coalesce((p->>'usuarios_extra')::int,0),coalesce((p->>'canais_extra')::int,0),
      (p->>'primeiro_vencimento')::date,(p->>'teste_ate')::date,nullif(trim(p->>'contato'),''),nullif(trim(p->>'documento'),''),nullif(trim(p->>'telefone'),''),nullif(trim(p->>'email'),''),public.meu_email())
    on conflict (empresa_id) do update set plano_id=excluded.plano_id,mensalidade=excluded.mensalidade,adicionais=excluded.adicionais,setup=excluded.setup,usuarios_extra=excluded.usuarios_extra,canais_extra=excluded.canais_extra,
      primeiro_vencimento=excluded.primeiro_vencimento,teste_ate=excluded.teste_ate,contato=excluded.contato,documento=excluded.documento,telefone=excluded.telefone,email=excluded.email;
  if velha.empresa_id is null then insert into public.cobrancas(empresa_id,tipo,descricao,valor,vence_em,criado_por) select empresa_id,'setup','Implantação',setup,primeiro_vencimento,public.meu_email() from public.licencas where empresa_id=p_empresa and setup>0; end if; end $$;

create function public.ligar_modulo_crm(p_empresa text, p_modulo text, p_ativo boolean) returns void language plpgsql security definer set search_path='' as $$ declare e public.empresas; begin
  if not public.gere_crms() then raise exception 'Sem permissão'; end if;
  select * into e from public.empresas where id=p_empresa and tipo<>'padrao'; if e.id is null then raise exception 'Empresa não encontrada'; end if;
  if p_ativo then perform public.conferir_modulos(array[p_modulo],e.marca_id); end if;
  insert into public.empresa_modulos(empresa_id,modulo_id,ativo,alterado_por) values (p_empresa,p_modulo,p_ativo,public.meu_email()) on conflict (empresa_id,modulo_id) do update set ativo=excluded.ativo; end $$;
create function public.suspender_crm(p_empresa text, p_suspender boolean) returns void language plpgsql security definer set search_path='' as $$ begin
  if not public.gere_crms() then raise exception 'Sem permissão'; end if;
  update public.empresas set ativa=not p_suspender where id=p_empresa and tipo='cliente'; if not found then raise exception 'Cliente não encontrado'; end if; end $$;

create function public.acessos_do_crm(p_empresa text) returns table(email text, perfil public.perfil, ativo boolean) language plpgsql stable security definer set search_path='' as $$ begin
  if not public.gere_crms() then raise exception 'Sem permissão'; end if;
  return query select a.email,a.perfil,a.ativo from public.acessos a join public.empresas e on e.id=a.empresa_id and e.tipo='cliente' where a.empresa_id=p_empresa order by a.ativo desc,a.email,a.perfil; end $$;
create function public.mudar_acesso_crm(p_empresa text, p_email text, p_perfil public.perfil, p_ativo boolean) returns void language plpgsql security definer set search_path='' as $$ declare em text := lower(trim(p_email)); begin
  if not public.gere_crms() then raise exception 'Sem permissão'; end if;
  -- A trava impede que dois cliques tirem os dois últimos administradores.
  perform 1 from public.empresas where id=p_empresa and tipo='cliente' for no key update; if not found then raise exception 'Cliente não encontrado'; end if;
  if p_ativo then em := public.email_do_cliente(p_email); if p_perfil not in ('admin','gestor_comercial','comercial','suporte','financeiro') then raise exception 'Este cargo não existe para cliente'; end if;
  elsif p_perfil='admin' and not exists(select 1 from public.acessos where empresa_id=p_empresa and perfil='admin' and ativo and email<>em) then raise exception 'O cliente precisa de pelo menos um administrador'; end if;
  update public.acessos set ativo=p_ativo where empresa_id=p_empresa and email=em and perfil=p_perfil;
  if not found then if not p_ativo then raise exception 'Acesso não encontrado'; end if; insert into public.acessos(email,perfil,empresa_id) values (em,p_perfil,p_empresa); end if; end $$;

create function public.salvar_plano(p jsonb) returns void language plpgsql security definer set search_path='' as $$ declare ms text[] := array(select jsonb_array_elements_text(p->'modulos')); begin
  if not public.ve_valores() then raise exception 'Sem permissão'; end if; perform public.conferir_modulos(ms,'');
  if p->>'id' is null then insert into public.planos(nome,mensalidade,setup,max_usuarios,max_canais,modulos,ativo,alterado_por)
    values (trim(p->>'nome'),(p->>'mensalidade')::numeric,(p->>'setup')::numeric,(p->>'max_usuarios')::int,(p->>'max_canais')::int,ms,coalesce((p->>'ativo')::boolean,true),public.meu_email());
  else update public.planos set nome=trim(p->>'nome'),mensalidade=(p->>'mensalidade')::numeric,setup=(p->>'setup')::numeric,max_usuarios=(p->>'max_usuarios')::int,max_canais=(p->>'max_canais')::int,modulos=ms,
      ativo=coalesce((p->>'ativo')::boolean,true),alterado_por=public.meu_email(),alterado_em=now() where id=(p->>'id')::uuid; if not found then raise exception 'Plano não encontrado'; end if; end if; end $$;

-- As abertas de qualquer data e as que vencem ou foram pagas no mês. Com empresa, todas as dela.
create function public.cobrancas_dos_crms(p_mes date, p_empresa text default null) returns setof public.cobrancas language plpgsql stable security definer set search_path='' as $$ declare de date := date_trunc('month',p_mes)::date; ate date := (de+interval '1 month')::date; begin
  if not public.ve_valores() then raise exception 'Sem permissão'; end if;
  return query select c.* from public.cobrancas c where case when p_empresa is not null then c.empresa_id=p_empresa else (c.paga_em is null and c.cancelada_em is null and c.vence_em<ate) or (c.vence_em>=de and c.vence_em<ate) or (c.paga_em>=de and c.paga_em<ate) end order by c.vence_em desc,c.id; end $$;
create function public.gerar_mensalidades(p_mes date) returns int language plpgsql security definer set search_path='' as $$ declare m date := date_trunc('month',p_mes)::date; n int; begin
  if not public.ve_valores() then raise exception 'Sem permissão'; end if;
  if m is null or m>public.hoje_sp()+62 or m<public.hoje_sp()-366 then raise exception 'Escolha um mês próximo'; end if;
  insert into public.cobrancas(empresa_id,tipo,descricao,competencia,valor,vence_em,criado_por)
    select l.empresa_id,'mensalidade','Mensalidade '||to_char(m,'MM/YYYY'),m,l.mensalidade+l.adicionais,m+(least(extract(day from l.primeiro_vencimento),extract(day from m+interval '1 month'-interval '1 day'))::int-1),public.meu_email()
    from public.licencas l join public.empresas e on e.id=l.empresa_id and e.ativa where l.mensalidade+l.adicionais>0 and m>=date_trunc('month',l.primeiro_vencimento) on conflict do nothing;
  get diagnostics n=row_count; return n; end $$;
create function public.cobrar_avulso(p_empresa text, p_descricao text, p_valor numeric, p_vence date) returns void language plpgsql security definer set search_path='' as $$ begin
  if not public.ve_valores() then raise exception 'Sem permissão'; end if; if not exists(select 1 from public.empresas where id=p_empresa and tipo='cliente') then raise exception 'Cliente não encontrado'; end if;
  insert into public.cobrancas(empresa_id,tipo,descricao,valor,vence_em,criado_por) values (p_empresa,'avulsa',trim(p_descricao),p_valor,p_vence,public.meu_email()); end $$;
create function public.mudar_cobranca(p_id uuid, p_acao text, p_data date default null, p_forma text default null, p_motivo text default null) returns void language plpgsql security definer set search_path='' as $$ declare c public.cobrancas; begin
  if not public.ve_valores() then raise exception 'Sem permissão'; end if;
  select * into c from public.cobrancas where id=p_id for update; if c.id is null then raise exception 'Cobrança não encontrada'; end if;
  if p_acao='reabrir' then
    if c.paga_em is null and c.cancelada_em is null then raise exception 'Esta cobrança já está aberta'; end if;
    update public.cobrancas set paga_em=null,forma=null,cancelada_em=null,motivo=null,alterado_por=public.meu_email() where id=c.id; return; end if;
  if c.paga_em is not null or c.cancelada_em is not null then raise exception 'Esta cobrança já foi paga ou cancelada. Atualize a página'; end if;
  if p_acao='pagar' then
    if p_data is null or p_data>public.hoje_sp() or p_forma is null then raise exception 'Informe a data e a forma do pagamento. A data não pode ser futura'; end if;
    update public.cobrancas set paga_em=p_data,forma=p_forma,alterado_por=public.meu_email() where id=c.id;
  elsif p_acao='cancelar' then if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
    update public.cobrancas set cancelada_em=now(),motivo=trim(p_motivo),alterado_por=public.meu_email() where id=c.id;
  else raise exception 'Ação desconhecida'; end if; end $$;

do $$ declare f text; begin
  foreach f in array array['hoje_sp()','empresa_gestora()','gere_crms()','ve_valores()','tg_limite_do_plano()','copiar_funil(uuid,text)','copiar_padrao(text,text)','conferir_modulos(text[],text)','do_grupo(text)','email_do_cliente(text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated',f); end loop;
  foreach f in array array['painel_crms()','criar_crm(jsonb)','salvar_licenca(text,jsonb)','ligar_modulo_crm(text,text,boolean)','suspender_crm(text,boolean)','acessos_do_crm(text)','mudar_acesso_crm(text,text,public.perfil,boolean)','salvar_plano(jsonb)',
      'cobrancas_dos_crms(date,text)','gerar_mensalidades(date)','cobrar_avulso(text,text,numeric,date)','mudar_cobranca(uuid,text,date,text,text)'] loop
    execute format('revoke all on function public.%s from public, anon',f); execute format('grant execute on function public.%s to authenticated',f); end loop;
  -- A regra da auditoria, logo abaixo, pergunta isto em nome de quem lê.
  execute 'grant execute on function public.ve_valores() to authenticated';
  if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on public.planos, public.licencas, public.cobrancas to service_role'; end if; end $$;

-- Preço e pagamento no histórico: só para quem vê valores, e não para o próprio cliente.
alter policy ve on public.auditoria using (case when tabela in ('licencas','cobrancas') then public.ve_valores() else public.pode(empresa_id,'admin') or (public.sou_gestor() and empresa_id is null) end);
-- As portas antigas criavam cliente sem plano e davam acesso sem conferir limite nem equipe. Agora é só pelo painel.
revoke all on function public.criar_empresa_cliente(text,text,text[],text,text) from public, anon, authenticated;
drop policy gestor_inclui on public.acessos; drop policy gestor_muda on public.acessos;
revoke update (ativo) on public.empresa_modulos from authenticated;
create policy cliente_so_pelo_painel_inclui on public.acessos as restrictive for insert to authenticated with check (not public.sou_gestor() or empresa_id is null or public.pode(empresa_id,'admin') or not exists(select 1 from public.empresas e where e.id=empresa_id and e.tipo='cliente'));
create policy cliente_so_pelo_painel_muda on public.acessos as restrictive for update to authenticated using (true) with check (not public.sou_gestor() or empresa_id is null or public.pode(empresa_id,'admin') or not exists(select 1 from public.empresas e where e.id=empresa_id and e.tipo='cliente'));

-- Conversas já tem telas. Os planos nascem sem limite: o Neto preenche na tela.
update public.modulos set pronto=true where id='conversas';
insert into public.planos(nome,mensalidade,setup,modulos) values ('Basic',397,497,array['crm','conversas']),('Business',497,497,array['crm','conversas']),('Scale',697,497,array['crm','conversas']);
insert into public.empresas(marca_id,nome,tipo) select id,'Padrão '||nome,'padrao' from public.marcas;
do $$ declare e record; begin for e in select id from public.empresas where tipo='padrao' loop
  perform public.copiar_funil((select id from public.funis where empresa_id is null and modelo='venda'),e.id); end loop; end $$;
