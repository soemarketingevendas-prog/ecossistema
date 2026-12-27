-- SÓ PARA O BANCO DE TESTE, NUNCA EM BANCO REAL: deixa o login de teste agir como outra pessoa. Rode depois do 24.
-- O Diretor do grupo escolhe um nível em "Ver como", e o banco inteiro passa a responder como aquela pessoa inventada.
do $$ begin if not exists(select 1 from auth.users where email='super@teste.example') then raise exception 'Este arquivo é só do banco de teste'; end if; end $$;

-- Por sessão, e não por usuário: duas pessoas com o mesmo login não trocam a tela uma da outra. Sair volta ao normal.
create table public.ver_como (sessao text primary key, email text not null, desde timestamptz not null default now());
alter table public.ver_como enable row level security;
revoke all on public.ver_como from public, anon, authenticated;

create or replace function public.meu_email() returns text language sql stable security definer set search_path='' as $$
  select coalesce((select v.email from public.ver_como v where v.sessao=nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id'), lower(u.email)) from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null $$;
-- O login de verdade, se for de Diretor do grupo.
create function public.ver_como_login() returns text language sql stable security definer set search_path='' as $$
  select lower(u.email) from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and exists(select 1 from public.acessos a where a.email=lower(u.email) and a.ativo and a.perfil='super') $$;
create function public.ver_como_opcoes() returns table(email text, perfil public.perfil, empresas text, atual boolean) language sql stable security definer set search_path='' as $$
  select a.email, a.perfil, coalesce(string_agg(e.nome,', ' order by e.nome),'todas as empresas'), a.email=public.meu_email()
  from public.acessos a left join public.empresas e on e.id=a.empresa_id
  where public.ver_como_login() is not null and a.ativo and (a.email=public.ver_como_login() or a.email like 'ver.%@teste.example' or a.email in ('instrutor@teste.example','aluno@teste.example')) group by a.email, a.perfil $$;
create function public.mudar_ver_como(p_email text) returns void language plpgsql security definer set search_path='' as $$
declare s text := nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id'; begin
  if public.ver_como_login() is null or s is null then raise exception 'Só o login de teste troca de nível'; end if;
  if not exists(select 1 from public.ver_como_opcoes() o where o.email=p_email) then raise exception 'Este nível não está na lista'; end if;
  delete from public.ver_como where sessao=s or desde<now()-interval '30 days';
  if p_email<>public.ver_como_login() then insert into public.ver_como(sessao,email) values (s,p_email); end if; end $$;
do $$ declare f text; begin
  foreach f in array array['ver_como_login()','ver_como_opcoes()','mudar_ver_como(text)'] loop
    execute format('revoke all on function public.%s from public, anon',f); execute format('grant execute on function public.%s to authenticated',f); end loop; end $$;

-- As pessoas inventadas não têm senha: só se chega a elas pelo "Ver como".
insert into public.acessos(email,perfil,empresa_id,setores,vale_ate)
  select 'ver.'||v.nome||'@teste.example', v.perfil::public.perfil, e, v.setores::text[], case when v.perfil='consultor' then now()+interval '1 year' end
  from (values ('implantador','gestor_crm',array[null::text],'{}'),('diretor','admin','{soe}','{}'),('socio','socio','{soe,studio-ufo}','{}'),
    ('gestor_comercial','gestor_comercial','{studio-ufo,soe,viagemads}','{}'),('coordenador','supervisor','{soe,soe-sales}','{sucesso,treinamento}'),
    ('comercial','comercial','{soe,soe-sales,viagemads}','{}'),('comercial_ufo','comercial','{studio-ufo}','{}'),('trafego','trafego','{viagemads,soe}','{}'),
    ('social_media','social_media','{studio-ufo,soe}','{}'),('cs','cs','{via-direta,soe,soe-sales,studio-ufo,viagemads,elevauto,elevare}','{}'),
    ('suporte','suporte','{soe-sales,via-direta}','{}'),('financeiro','financeiro','{via-direta,soe,soe-sales,studio-ufo,viagemads,elevauto,elevare}','{}'),
    ('treinador','treinador','{soe}','{}'),('estrategista','estrategista','{viagemads}','{}'),('consultor','consultor','{viagemads}','{comercial,marketing}')) v(nome,perfil,empresas,setores)
  cross join lateral unnest(v.empresas) e;

-- Quatro leads por empresa, em etapas diferentes, e o último já ganho: sem eles as telas abririam vazias.
do $$ declare r record; f uuid; c uuid; et uuid; n int; begin
  for r in select * from (values ('soe','ver.comercial@teste.example','CFC'),('viagemads','ver.comercial@teste.example','Agência'),('studio-ufo','ver.comercial_ufo@teste.example','Loja')) v(empresa,dono,tipo) loop
    select id into strict f from public.funis where empresa_id=r.empresa and modelo='venda' and ativo order by ordem limit 1;
    for n in 1..4 loop
      insert into public.contatos(empresa_id,nome,telefone,cidade,origem,responsavel) values (r.empresa,r.tipo||' Fictícia '||n,'5500'||(900000000+n),'Cidade Exemplo','Indicação',r.dono) returning id into c;
      if n<4 then select id into strict et from public.funil_etapas where funil_id=f and tipo='aberta' and not automatica and not exige_data order by ordem offset n-1 limit 1;
      else select id into strict et from public.funil_etapas where funil_id=f and tipo='ganho' limit 1; end if;
      insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,valor,responsavel) values (r.empresa,c,f,et,r.tipo||' Fictícia '||n,n*500,r.dono);
    end loop; end loop; end $$;
