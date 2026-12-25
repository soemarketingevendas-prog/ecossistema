-- WhatsApp por QR Code: o que o serviço (supabase/functions/whatsapp) precisa e a base v3 não tem.
-- O serviço entra com uma conta técnica que só alcança o banco por `servidor_whatsapp` e só o espaço de arquivos `whatsapp`.

-- 1. Colunas
alter table public.conversas add column id_externo text;
create index on public.conversas(canal_id, id_externo);
alter table public.mensagens add column canal_id uuid references public.canais, add column arquivo_nome text, add column arquivo_tipo text, add column erro text, add column reservada_em timestamptz;
update public.mensagens m set canal_id=c.canal_id from public.conversas c where c.id=m.conversa_id;
alter table public.mensagens alter column canal_id set not null;
create unique index mensagem_uma_vez on public.mensagens(canal_id, id_externo) where id_externo is not null;
alter table public.integracoes add column id_externo text;
create unique index um_whatsapp_por_canal on public.integracoes(canal_id) where tipo='whatsapp';

-- 2. O que a tela grava: o canal vem da conversa, e os campos do serviço não podem ser falsificados.
-- Sem `security definer` de propósito: é assim que `current_user` mostra se quem grava é a tela.
create function public.tg_mensagem_nova() returns trigger language plpgsql set search_path='' as $$ begin
  select canal_id into new.canal_id from public.conversas where id=new.conversa_id;
  if current_user='authenticated' then
    new.erro := null; new.reservada_em := null; new.arquivo_tipo := null; new.criado_em := now();
    if new.arquivo is not null and new.arquivo !~ ('^'||new.canal_id||'/envio/'||new.conversa_id||'/[0-9a-f-]{36}$') is not false then raise exception 'Arquivo de outra conversa'; end if;
  end if; return new; end $$;
create trigger mensagem_nova before insert on public.mensagens for each row execute function public.tg_mensagem_nova();

-- 3. Conta técnica
create table public.contas_servidor (usuario_id uuid primary key references auth.users on delete cascade, uso text not null check (uso in ('whatsapp')), ativa boolean not null default true, criado_em timestamptz not null default now());
alter table public.contas_servidor enable row level security;
revoke all on public.contas_servidor from public, anon, authenticated;
create function public.sou_servidor(p_uso text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.contas_servidor where usuario_id=auth.uid() and uso=p_uso and ativa) $$;

-- A chave do WhatsApp só entra pelo serviço: quem a trocasse pela tela poderia forjar avisos. O resto é igual à base v3.
create or replace function public.guardar_chave(p_integracao uuid, p_chave text) returns void language plpgsql security definer set search_path='' as $$ declare i public.integracoes; v uuid; begin
  select * into i from public.integracoes where id=p_integracao for update;
  if i.id is null or i.tipo='whatsapp' or not (public.pode(i.empresa_id,'admin') or public.sou_gestor()) then raise exception 'Sem permissão'; end if; if coalesce(trim(p_chave),'')='' then raise exception 'Informe a chave'; end if;
  select cofre_id into v from public.integracao_chaves where integracao_id=i.id;
  if v is null then v := vault.create_secret(trim(p_chave),'integracao_'||i.id); insert into public.integracao_chaves values (i.id,v); else perform vault.update_secret(v,trim(p_chave)); end if;
  update public.integracoes set tem_chave=true, alterado_em=now() where id=i.id; end $$;

-- 4. Ações do serviço. Ninguém chama direto: só `servidor_whatsapp`, abaixo.
create function public.whatsapp_ler_chaves(p_canal uuid) returns text language sql stable security definer set search_path='' as
$$ select public.ler_chave(id) from public.integracoes where canal_id=p_canal and tipo='whatsapp' $$;

create function public.whatsapp_guardar_chaves(p_canal uuid, p_provedor text, p_id_externo text, p_chaves text) returns void language plpgsql security definer set search_path='' as $$
declare e text; i uuid; v uuid; begin
  select empresa_id into e from public.canais where id=p_canal for no key update;
  select id into i from public.integracoes where canal_id=p_canal and tipo='whatsapp';
  if i is null then insert into public.integracoes(empresa_id,tipo,nome,canal_id) values (e,'whatsapp',p_provedor,p_canal) returning id into i; end if;
  select cofre_id into v from public.integracao_chaves where integracao_id=i;
  -- Dois "Conectar" ao mesmo tempo: vale o primeiro acesso criado.
  if v is not null and exists(select 1 from public.integracoes where id=i and id_externo is distinct from p_id_externo) then raise exception 'Este número já está sendo conectado'; end if;
  if v is null then insert into public.integracao_chaves values (i,vault.create_secret(p_chaves,'integracao_'||i)); else perform vault.update_secret(v,p_chaves); end if;
  update public.integracoes set nome=p_provedor, id_externo=p_id_externo, tem_chave=true, alterado_em=now() where id=i; end $$;

create function public.whatsapp_conexao(p_canal uuid, p_situacao text, p_numero text default null, p_motivo text default null) returns void language plpgsql security definer set search_path='' as $$ begin
  -- A tela consulta a cada 5 segundos: só grava quando muda, para não encher a auditoria.
  update public.canais set situacao=p_situacao, numero=coalesce(p_numero,numero) where id=p_canal and (situacao,numero) is distinct from (p_situacao,coalesce(p_numero,numero));
  update public.integracoes i set situacao=n.s, ultimo_erro=p_motivo, alterado_em=now() from (select case p_situacao when 'ligado' then 'ligada' when 'erro' then 'erro' else 'desligada' end s) n
    where i.canal_id=p_canal and i.tipo='whatsapp' and (i.situacao,i.ultimo_erro) is distinct from (n.s,p_motivo); end $$;

create function public.whatsapp_receber(p_canal uuid, p_id_externo text, p_conversa_externa text, p_direcao text, p_tipo text, p_texto text, p_telefone text, p_nome text, p_enviada_em timestamptz,
  p_arquivo_nome text default null, p_origem text default null, p_rastreio uuid default null) returns table(id uuid, nova boolean) language plpgsql security definer set search_path='' as $$
#variable_conflict use_column
declare e text; m uuid; c uuid; v uuid; begin
  -- Um aviso por vez em cada canal: avisos juntos não criam contato nem conversa em dobro.
  select empresa_id into e from public.canais where id=p_canal for no key update;
  select x.id into m from public.mensagens x where x.canal_id=p_canal and x.id_externo=p_id_externo;
  if m is null and p_direcao='saida' then
    select x.id into m from public.mensagens x where x.canal_id=p_canal and x.direcao='saida' and x.id=p_rastreio for update; end if;
  if m is not null then
    -- O WhatsApp devolveu uma mensagem que já temos. Se era nossa e esperava confirmação, ela saiu.
    update public.mensagens x set id_externo=p_id_externo, situacao='enviada', erro=null where x.id=m and x.direcao='saida' and (x.situacao='na_fila' or (x.situacao='falhou' and x.id_externo is null));
    return query select m, false; return; end if;

  select x.contato_id into c from public.conversas x where x.canal_id=p_canal and x.id_externo=p_conversa_externa order by x.criado_em desc limit 1;
  if c is null then select x.id into c from public.contatos x where x.empresa_id=e and x.telefone_chave=public.chave_telefone(p_telefone); end if;
  if c is null then
    insert into public.contatos(empresa_id,nome,telefone,origem) values (e,coalesce(nullif(trim(p_nome),''),p_telefone,'Contato do WhatsApp'),p_telefone,p_origem) on conflict (empresa_id,telefone_chave) do nothing returning contatos.id into c;
    if c is null then select x.id into c from public.contatos x where x.empresa_id=e and x.telefone_chave=public.chave_telefone(p_telefone); end if; end if;

  select x.id into v from public.conversas x where x.canal_id=p_canal and x.contato_id=c and x.situacao<>'encerrada' for update;
  if v is null then insert into public.conversas(empresa_id,canal_id,contato_id,id_externo) values (e,p_canal,c,p_conversa_externa) returning conversas.id into v;
  else update public.conversas x set id_externo=p_conversa_externa where x.id=v and x.id_externo is distinct from p_conversa_externa; end if;

  insert into public.mensagens(conversa_id,direcao,tipo,texto,arquivo_nome,situacao,id_externo,criado_em)
    values (v,p_direcao,p_tipo,coalesce(p_texto,'['||p_tipo||']'),p_arquivo_nome,case p_direcao when 'entrada' then 'recebida' else 'enviada' end,p_id_externo,least(p_enviada_em,now())) returning mensagens.id into m;
  return query select m, true; end $$;

create function public.whatsapp_anexar(p_canal uuid, p_mensagem uuid, p_tipo text) returns text language sql security definer set search_path='' as $$
  update public.mensagens set arquivo=p_canal||'/recebido/'||id, arquivo_tipo=p_tipo where id=p_mensagem and canal_id=p_canal and id_externo is not null returning arquivo $$;

-- A situação só anda para a frente. Falha só vale enquanto a mensagem não foi entregue.
create function public.whatsapp_avanca(p_de text, p_para text) returns boolean language sql immutable set search_path='' as
$$ select array_position(array['na_fila','enviada','falhou','entregue','lida'],p_para) > array_position(array['na_fila','enviada','falhou','entregue','lida'],p_de) $$;

create function public.whatsapp_situacao(p_canal uuid, p_ids text[], p_situacao text, p_erro text default null, p_rastreio uuid default null) returns int language plpgsql security definer set search_path='' as $$
declare achadas int; begin
  perform 1 from public.canais where id=p_canal for no key update;
  -- O mesmo envio pode já estar gravado por um aviso que não dizia que era nosso.
  delete from public.mensagens where canal_id=p_canal and id_externo=any(p_ids) and id<>p_rastreio and direcao='saida' and autor is null
    and exists(select 1 from public.mensagens where id=p_rastreio and canal_id=p_canal and id_externo is null);
  update public.mensagens set id_externo=coalesce(id_externo,case when cardinality(p_ids)=1 then p_ids[1] end), situacao=case when public.whatsapp_avanca(situacao,p_situacao) then p_situacao else situacao end,
      erro=case when public.whatsapp_avanca(situacao,p_situacao) then case when p_situacao='falhou' then p_erro end else erro end
    where canal_id=p_canal and direcao='saida' and (id_externo=any(p_ids) or (id_externo is null and id=p_rastreio));
  get diagnostics achadas = row_count; return achadas; end $$;

create function public.whatsapp_reservar(p_mensagem uuid) returns table(canal_id uuid, destino text, tipo text, texto text, arquivo text, arquivo_nome text) language sql security definer set search_path='' as $$
  update public.mensagens m set reservada_em=now(), erro=null from public.conversas c join public.contatos k on k.id=c.contato_id
    where m.id=p_mensagem and c.id=m.conversa_id and m.direcao='saida' and m.situacao='na_fila' and m.reservada_em is null and m.id_externo is null
    returning m.canal_id, coalesce(c.id_externo,k.telefone_chave), m.tipo, m.texto, m.arquivo, m.arquivo_nome $$;

create function public.whatsapp_concluir(p_mensagem uuid, p_situacao text, p_id_externo text default null, p_erro text default null, p_liberar boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare c uuid; begin
  select canal_id into c from public.mensagens where id=p_mensagem;
  perform 1 from public.canais where id=c for no key update;
  -- O aviso do próprio envio pode chegar antes, sem dizer que era nosso: fica só a mensagem de quem escreveu.
  delete from public.mensagens where canal_id=c and id_externo=p_id_externo and id<>p_mensagem and direcao='saida' and autor is null;
  update public.mensagens set id_externo=coalesce(id_externo,p_id_externo), reservada_em=case when p_liberar then null else reservada_em end,
      erro=case when situacao='na_fila' then p_erro else erro end, situacao=case when public.whatsapp_avanca(situacao,p_situacao) then p_situacao else situacao end where id=p_mensagem; end $$;

-- 5. A única porta do serviço
create function public.servidor_whatsapp(p_acao text, p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c uuid; m uuid := (p->>'p_mensagem')::uuid;
  -- o rastreio volta de fora: só vale se tiver a forma de um id nosso
  r uuid := case when p->>'p_rastreio' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then (p->>'p_rastreio')::uuid end; begin
  if public.sou_servidor('whatsapp') is not true then raise exception 'Sem permissão'; end if;
  if p_acao in ('reservar','concluir') then select canal_id into c from public.mensagens where id=m; else c := (p->>'p_canal')::uuid; end if;
  if not exists(select 1 from public.canais where id=c and tipo='whatsapp_qr') then raise exception 'Canal não encontrado'; end if;
  case p_acao
    when 'ler_chaves' then return to_jsonb(public.whatsapp_ler_chaves(c));
    when 'guardar_chaves' then perform public.whatsapp_guardar_chaves(c,p->>'p_provedor',p->>'p_id_externo',p->>'p_chaves');
    when 'conexao' then perform public.whatsapp_conexao(c,p->>'p_situacao',p->>'p_numero',p->>'p_motivo');
    when 'receber' then return (select jsonb_agg(x) from public.whatsapp_receber(c,p->>'p_id_externo',p->>'p_conversa_externa',p->>'p_direcao',p->>'p_tipo',p->>'p_texto',p->>'p_telefone',p->>'p_nome',
      (p->>'p_enviada_em')::timestamptz,p->>'p_arquivo_nome',p->>'p_origem',r) x);
    when 'anexar' then return to_jsonb(public.whatsapp_anexar(c,m,p->>'p_tipo'));
    when 'situacao' then return to_jsonb(public.whatsapp_situacao(c,array(select jsonb_array_elements_text(p->'p_ids')),p->>'p_situacao',p->>'p_erro',r));
    when 'reservar' then return (select jsonb_agg(x) from public.whatsapp_reservar(m) x);
    when 'concluir' then perform public.whatsapp_concluir(m,p->>'p_situacao',p->>'p_id_externo',p->>'p_erro',coalesce((p->>'p_liberar')::boolean,false));
    else raise exception 'Ação desconhecida'; end case;
  return null; end $$;

-- 6. O Supabase libera função nova para todo mundo: fecha tudo e abre só o necessário.
do $$ declare f regprocedure; begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and (proname like 'whatsapp\_%' or proname in ('servidor_whatsapp','sou_servidor','tg_mensagem_nova')) loop
  execute format('revoke execute on function %s from public, anon, authenticated',f); end loop; end $$;
grant execute on function public.servidor_whatsapp(text,jsonb), public.sou_servidor(text) to authenticated;

-- 7. Arquivos: espaço privado, até 20 MB. Só a conta técnica entra; a tela recebe links temporários do serviço.
insert into storage.buckets(id,name,public,file_size_limit) values ('whatsapp','whatsapp',false,20000000);
create policy whatsapp_le on storage.objects for select to authenticated using (bucket_id='whatsapp' and public.sou_servidor('whatsapp'));
create policy whatsapp_grava on storage.objects for insert to authenticated with check (bucket_id='whatsapp' and public.sou_servidor('whatsapp'));
create policy whatsapp_troca on storage.objects for update to authenticated using (bucket_id='whatsapp' and public.sou_servidor('whatsapp')) with check (bucket_id='whatsapp' and public.sou_servidor('whatsapp'));
