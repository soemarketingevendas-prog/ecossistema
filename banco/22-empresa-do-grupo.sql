-- Empresa nova do grupo pela tela de entrada. Só soma: uma função, sem tabela, regra ou cargo novo. Rode depois do 20.
create function public.criar_empresa_do_grupo(p_nome text, p_cor text) returns text language plpgsql security definer set search_path='' as $$
declare n text := regexp_replace(trim(coalesce(p_nome,'')),'\s+',' ','g'); r text; d text; begin
  if public.sou_super() is not true then raise exception 'Só o diretor do grupo cria empresa do grupo'; end if;
  if length(n) not between 2 and 60 then raise exception 'O nome precisa ter de 2 a 60 letras'; end if;
  if coalesce(p_cor,'') !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Escolha a cor'; end if;
  -- O id vai no endereço da empresa: só letras sem acento, números e traço.
  r := trim(both '-' from regexp_replace(translate(lower(n),'áàâãäéèêëíìîïóòôõöúùûüçñ','aaaaaeeeeiiiiooooouuuucn'),'[^a-z0-9]+','-','g'));
  if r in ('','ecossistema','rota') then raise exception 'Escolha outro nome'; end if;
  if exists(select 1 from public.marcas where lower(nome)=lower(n)) then raise exception 'Já existe uma empresa do grupo com este nome'; end if;
  insert into public.marcas(id,nome,cor_destaque) values (r,n,p_cor) on conflict (id) do nothing;
  if not found then raise exception 'Já existe uma empresa do grupo com este nome'; end if;
  insert into public.empresas(id,marca_id,nome,tipo) values (r,r,n,'propria');
  insert into public.empresas(marca_id,nome,tipo) values (r,'Padrão '||n,'padrao') returning id into d;
  update public.empresa_modulos set ativo=true where empresa_id=r and modulo_id='crm';
  perform public.criar_funil(r,'venda'); perform public.criar_funil(r,'prospeccao'); perform public.criar_funil(d,'venda');
  return r; end $$;
revoke all on function public.criar_empresa_do_grupo(text,text) from public, anon;
grant execute on function public.criar_empresa_do_grupo(text,text) to authenticated;
