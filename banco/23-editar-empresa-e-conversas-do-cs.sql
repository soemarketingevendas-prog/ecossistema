-- Editar, desativar e excluir empresa do grupo, e leitura das conversas dos clientes pelo CS. Rode depois do 22.

-- As sete têm cor e logo oficiais no sistema e não saem pela tela.
create function public.empresa_original(p_empresa text) returns boolean language sql immutable set search_path='' as
$$ select p_empresa in ('via-direta','soe','soe-sales','studio-ufo','viagemads','elevauto','elevare') $$;

-- Cor nula mantém a atual. Logo nula mantém; vazia tira.
-- shortcut: a logo fica na própria tabela, com até 60 mil letras; levar para o Storage se passar de umas 20 empresas.
create function public.editar_empresa_do_grupo(p_empresa text, p_nome text, p_cor text default null, p_logo text default null) returns void language plpgsql security definer set search_path='' as $$
declare n text := regexp_replace(trim(coalesce(p_nome,'')),'\s+',' ','g'); begin
  if public.sou_super() is not true then raise exception 'Só o diretor do grupo edita empresa do grupo'; end if;
  perform 1 from public.empresas where id=p_empresa and tipo='propria' for update; if not found then raise exception 'Empresa do grupo não encontrada'; end if;
  if length(n) not between 2 and 60 then raise exception 'O nome precisa ter de 2 a 60 letras'; end if;
  if public.empresa_original(p_empresa) and (p_cor is not null or p_logo is not null) then raise exception 'Esta empresa usa a cor e a logo oficiais'; end if;
  if p_cor is not null and p_cor !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Escolha a cor'; end if;
  if coalesce(p_logo,'')<>'' and (length(p_logo)>60000 or p_logo !~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$') then raise exception 'Use uma imagem PNG, JPG ou WebP menor'; end if;
  if exists(select 1 from public.marcas m join public.empresas e on e.marca_id=m.id where e.id<>p_empresa and e.tipo='propria' and lower(m.nome)=lower(n)) then raise exception 'Já existe uma empresa do grupo com este nome'; end if;
  update public.marcas set nome=n, cor_destaque=coalesce(p_cor,cor_destaque), logo_url=case when p_logo is null then logo_url else nullif(p_logo,'') end where id=(select marca_id from public.empresas where id=p_empresa);
  update public.empresas set nome=n where id=p_empresa;
  update public.empresas set nome='Padrão '||n where tipo='padrao' and marca_id=(select marca_id from public.empresas where id=p_empresa); end $$;

create function public.ativar_empresa_do_grupo(p_empresa text, p_ativa boolean) returns void language plpgsql security definer set search_path='' as $$ declare c int; begin
  if public.sou_super() is not true then raise exception 'Só o diretor do grupo ativa ou desativa empresa do grupo'; end if;
  if p_ativa is null then raise exception 'Informe se a empresa fica ativa'; end if;
  perform 1 from public.empresas where id=p_empresa and tipo='propria' for update; if not found then raise exception 'Empresa do grupo não encontrada'; end if;
  if public.empresa_original(p_empresa) then raise exception 'Esta empresa não pode ser desativada'; end if;
  -- Sem a empresa dona, o cliente dela apareceria na tela inicial do grupo.
  select count(*) into c from public.empresas e join public.empresas d on d.marca_id=e.marca_id where d.id=p_empresa and e.tipo='cliente' and e.ativa;
  if not p_ativa and c>0 then raise exception 'Suspenda antes os clientes ativos desta empresa em Clientes e CRMs: %',c; end if;
  update public.empresas set ativa=p_ativa where id=p_empresa; end $$;

create function public.excluir_empresa_do_grupo(p_empresa text, p_nome text) returns void language plpgsql security definer set search_path='' as $$ declare e public.empresas; begin
  if public.sou_super() is not true then raise exception 'Só o diretor do grupo exclui empresa do grupo'; end if;
  select * into e from public.empresas where id=p_empresa and tipo='propria' for update; if e.id is null then raise exception 'Empresa do grupo não encontrada'; end if;
  if public.empresa_original(p_empresa) then raise exception 'Esta empresa não pode ser excluída'; end if;
  if lower(trim(coalesce(p_nome,'')))<>lower(e.nome) then raise exception 'Digite o nome da empresa para confirmar'; end if;
  -- Contato, venda, tarefa, conversa, reunião e cliente não têm exclusão em cascata: o próprio banco recusa, e nada é apagado.
  begin
    delete from public.acessos where empresa_id=p_empresa;
    delete from public.empresas where marca_id=e.marca_id and tipo in ('propria','padrao');
    delete from public.marcas where id=e.marca_id;
  exception when foreign_key_violation then raise exception 'Esta empresa já tem clientes, vendas ou outros registros. Desative em vez de excluir'; end; end $$;

-- A imagem inteira não entra no histórico.
create or replace function public.tg_auditoria() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb := to_jsonb(coalesce(new,old)); begin
  insert into public.auditoria(empresa_id,tabela,registro,acao,autor,antes,depois) values (case when tg_table_name='empresas' then j->>'id' else coalesce(j->>'empresa_id',public.empresa_do_instrutor((j->>'instrutor_id')::uuid),public.empresa_do_funil((j->>'funil_id')::uuid)) end,
    tg_table_name,coalesce(j->>'id',j->>'instrutor_id',j->>'contato_id',j->>'modulo_id'),tg_op,public.meu_email(),
    case when tg_op<>'INSERT' then to_jsonb(old)-'chave_pix'-'logo_url' end, case when tg_op<>'DELETE' then to_jsonb(new)-'chave_pix'-'logo_url' end); return null; end $$;

-- Igual ao 20, menos a logo nas linhas de cliente: ela se repetiria a cada um.
create or replace function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[], setores text[], cargo text, nivel text, area text, departamentos jsonb) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',case when e.tipo='propria' then m.logo_url end,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem), a.setores, c.nome, c.nivel, c.area,
    coalesce((select jsonb_object_agg(d.key,d.v) from (select key, min(value) v from (select * from jsonb_each_text(a.departamentos) union all select * from jsonb_each_text(coalesce(c.departamentos,'{}'))) t group by key) d),'{}')
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa and e.tipo<>'padrao' join public.marcas m on m.id=e.marca_id left join public.cargos c on c.id=a.cargo_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;

-- Quem já comprou nas empresas em que a pessoa é do CS. Uma lista por consulta, em vez de uma busca por conversa.
create function public.clientes_do_cs() returns table(empresa_id text, contato_id uuid) language sql stable security definer set search_path='' as $$
  select e.id, c.contato_id from public.empresas e cross join lateral public.compras_da(e.id) c where e.tipo='propria' and e.ativa and public.pode_mod(e.id,'conversas','cs') $$;
create policy cs_le on public.conversas for select to authenticated using ((empresa_id,contato_id) in (select x.empresa_id, x.contato_id from public.clientes_do_cs() x));

do $$ declare f text; begin
  foreach f in array array['empresa_original(text)','editar_empresa_do_grupo(text,text,text,text)','ativar_empresa_do_grupo(text,boolean)','excluir_empresa_do_grupo(text,text)','clientes_do_cs()'] loop
    execute format('revoke all on function public.%s from public, anon',f); execute format('grant execute on function public.%s to authenticated',f); end loop; end $$;
