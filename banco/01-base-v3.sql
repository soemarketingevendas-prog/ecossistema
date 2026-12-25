-- Base v3 para um banco vazio: igual ao arquivo do Neto, sem o começo que apagava a v1 e sem a cópia do acesso de super.
create extension if not exists btree_gist with schema extensions;
create type public.perfil as enum ('super','gestor_crm','admin','comercial','suporte','financeiro','instrutor','aluno');

-- 1 e 2. Marca (visual) e empresa (dona dos dados)
create table public.marcas (id text primary key, nome text not null, ativa boolean not null default true, gerencia_crm boolean not null default false,
  logo_url text, cor_principal text, cor_destaque text, cor_texto_destaque text, fonte text, endereco text unique,
  check (coalesce(cor_principal,'#000000') ~ '^#[0-9a-fA-F]{6}$' and coalesce(cor_destaque,'#000000') ~ '^#[0-9a-fA-F]{6}$' and coalesce(cor_texto_destaque,'#000000') ~ '^#[0-9a-fA-F]{6}$'));
create unique index uma_gestora on public.marcas(gerencia_crm) where gerencia_crm;
create table public.empresas (id text primary key default gen_random_uuid()::text, marca_id text not null references public.marcas, nome text not null check (trim(nome)<>''),
  tipo text not null default 'cliente' check (tipo in ('propria','cliente')), ativa boolean not null default true, criado_em timestamptz not null default now());
create unique index uma_propria_por_marca on public.empresas(marca_id) where tipo='propria';

-- 3. Módulos ligados por empresa
create table public.modulos (id text primary key, nome text not null, descricao text, ordem int not null, pronto boolean not null default false);
create table public.empresa_modulos (empresa_id text not null references public.empresas on delete cascade, modulo_id text not null references public.modulos, ativo boolean not null default false,
  alterado_por text, alterado_em timestamptz not null default now(), primary key (empresa_id, modulo_id));

-- 4. Contatos
create table public.contatos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, nome text not null check (trim(nome)<>''),
  telefone text, telefone_chave text, email text, cidade text, bairro text, origem text, responsavel text, observacao text, campos jsonb not null default '{}',
  criado_em timestamptz not null default now(), unique (id, empresa_id), unique (empresa_id, telefone_chave));
create table public.etiquetas (id uuid primary key default gen_random_uuid(), empresa_id text references public.empresas on delete cascade, nome text not null, grupo text, cor text, unique nulls not distinct (empresa_id, nome), unique (id, empresa_id));
create table public.contato_etiquetas (empresa_id text not null, contato_id uuid not null, etiqueta_id uuid not null, primary key (contato_id, etiqueta_id),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade, foreign key (etiqueta_id, empresa_id) references public.etiquetas(id, empresa_id) on delete cascade);
create table public.campos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade, alvo text not null check (alvo in ('contato','negocio')),
  chave text not null check (chave ~ '^[a-z0-9_]+$'), nome text not null, tipo text not null default 'texto' check (tipo in ('texto','numero','data','sim_nao','lista')), opcoes text[], ordem int not null default 0, unique (empresa_id, alvo, chave));

-- 5. Funis e negócios. Funil, etiqueta e setor sem empresa são os modelos prontos
create table public.funis (id uuid primary key default gen_random_uuid(), empresa_id text references public.empresas on delete cascade, modelo text, nome text not null, ordem int not null default 0, ativo boolean not null default true,
  recusa_repetido boolean not null default false, valor_por_produtos boolean not null default false, unique nulls not distinct (empresa_id, nome), unique (id, empresa_id));
create table public.funil_etapas (id uuid primary key default gen_random_uuid(), funil_id uuid not null references public.funis on delete cascade, chave text, nome text not null, ordem int not null,
  tipo text not null default 'aberta' check (tipo in ('aberta','ganho','perdido')), chance int check (chance between 0 and 100), exige_data boolean not null default false, automatica boolean not null default false,
  avisa_anuncios boolean not null default false, unique (funil_id, chave), unique (id, funil_id));
create table public.funil_checklist (id uuid primary key default gen_random_uuid(), funil_id uuid not null references public.funis on delete cascade, texto text not null, ordem int not null default 0, unique (id, funil_id));
create table public.produtos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, nome text not null, preco numeric(12,2) not null default 0 check (preco>=0), ativo boolean not null default true, unique (id, empresa_id));
create table public.negocios (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, contato_id uuid not null, funil_id uuid not null, etapa_id uuid not null,
  titulo text not null, valor numeric(12,2) not null default 0 check (valor>=0), prioridade text not null default 'media' check (prioridade in ('baixa','media','alta','urgente')), responsavel text,
  situacao text not null default 'aberto' check (situacao in ('aberto','ganho','perdido')), motivo_perda text, proximo_contato timestamptz, campos jsonb not null default '{}',
  etapa_desde timestamptz not null default now(), fechado_em timestamptz, criado_em timestamptz not null default now(), unique (id, empresa_id), unique (id, funil_id), unique (id, contato_id),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id), foreign key (funil_id, empresa_id) references public.funis(id, empresa_id), foreign key (etapa_id, funil_id) references public.funil_etapas(id, funil_id));
create index on public.negocios(empresa_id, funil_id, etapa_id); create index on public.negocios(contato_id);
create table public.negocio_historico (id uuid primary key default gen_random_uuid(), negocio_id uuid not null references public.negocios on delete cascade, tipo text not null default 'nota' check (tipo in ('nota','etapa','venda')),
  texto text not null check (trim(texto)<>''), autor text, criado_em timestamptz not null default now());
create index on public.negocio_historico(negocio_id);
create table public.negocio_etiquetas (empresa_id text not null, negocio_id uuid not null, etiqueta_id uuid not null, primary key (negocio_id, etiqueta_id),
  foreign key (negocio_id, empresa_id) references public.negocios(id, empresa_id) on delete cascade, foreign key (etiqueta_id, empresa_id) references public.etiquetas(id, empresa_id) on delete cascade);
create table public.negocio_produtos (empresa_id text not null, negocio_id uuid not null, produto_id uuid not null, quantidade numeric(10,2) not null default 1 check (quantidade>0), preco numeric(12,2) not null check (preco>=0), primary key (negocio_id, produto_id),
  foreign key (negocio_id, empresa_id) references public.negocios(id, empresa_id) on delete cascade, foreign key (produto_id, empresa_id) references public.produtos(id, empresa_id));
create table public.negocio_checklist (negocio_id uuid not null, funil_id uuid not null, item_id uuid not null, feito_por text, feito_em timestamptz not null default now(), primary key (negocio_id, item_id),
  foreign key (negocio_id, funil_id) references public.negocios(id, funil_id) on delete cascade, foreign key (item_id, funil_id) references public.funil_checklist(id, funil_id) on delete cascade);
create table public.tarefas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, contato_id uuid, negocio_id uuid, titulo text not null check (trim(titulo)<>''), vence_em timestamptz, responsavel text not null, feita_em timestamptz, criado_em timestamptz not null default now(),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade, foreign key (negocio_id, empresa_id) references public.negocios(id, empresa_id) on delete cascade);

-- 7. Setores, canais, conversas e integrações
create table public.setores (id uuid primary key default gen_random_uuid(), empresa_id text references public.empresas on delete cascade, nome text not null, ativo boolean not null default true, unique nulls not distinct (empresa_id, nome), unique (id, empresa_id));
create table public.setor_membros (setor_id uuid not null references public.setores on delete cascade, email text not null check (email=lower(email)), primary key (setor_id, email));
create table public.canais (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, tipo text not null check (tipo in ('whatsapp_qr','whatsapp_oficial','instagram','messenger','site')), nome text not null,
  numero text, situacao text not null default 'desligado' check (situacao in ('desligado','conectando','ligado','erro')), criado_em timestamptz not null default now(), unique (id, empresa_id));
create table public.conversas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, canal_id uuid not null, contato_id uuid not null, setor_id uuid, atendente text,
  situacao text not null default 'pendente' check (situacao in ('aberta','pendente','encerrada')), nao_lidas int not null default 0, ultima_mensagem_em timestamptz, encerrada_em timestamptz, criado_em timestamptz not null default now(), unique (id, empresa_id),
  foreign key (canal_id, empresa_id) references public.canais(id, empresa_id), foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id), foreign key (setor_id, empresa_id) references public.setores(id, empresa_id));
create index on public.conversas(empresa_id, situacao, ultima_mensagem_em desc); create unique index uma_conversa_viva on public.conversas(canal_id, contato_id) where situacao<>'encerrada';
create table public.mensagens (id uuid primary key default gen_random_uuid(), conversa_id uuid not null references public.conversas on delete cascade, direcao text not null check (direcao in ('entrada','saida','interna')), autor text,
  tipo text not null default 'texto' check (tipo in ('texto','imagem','audio','video','arquivo','modelo')), texto text, arquivo text, situacao text not null default 'na_fila' check (situacao in ('na_fila','enviada','entregue','lida','falhou','recebida','interna')),
  id_externo text, criado_em timestamptz not null default now(), unique (conversa_id, id_externo), check (coalesce(texto,arquivo) is not null));
create index on public.mensagens(conversa_id, criado_em);
create table public.conversa_transferencias (id uuid primary key default gen_random_uuid(), conversa_id uuid not null references public.conversas on delete cascade, de_setor uuid, de_atendente text, para_setor uuid, para_atendente text,
  motivo text not null check (trim(motivo)<>''), autor text, criado_em timestamptz not null default now());
create table public.modelos_mensagem (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, canal_id uuid, nome text not null, idioma text not null default 'pt_BR', corpo text not null,
  situacao text not null default 'rascunho' check (situacao in ('rascunho','em_analise','aprovado','recusado')), foreign key (canal_id, empresa_id) references public.canais(id, empresa_id) on delete cascade, unique (empresa_id, nome, idioma));
create table public.integracoes (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, tipo text not null, nome text not null, canal_id uuid, situacao text not null default 'desligada' check (situacao in ('desligada','ligada','erro')),
  tem_chave boolean not null default false, ultimo_erro text, alterado_em timestamptz not null default now(), foreign key (canal_id, empresa_id) references public.canais(id, empresa_id));
create table public.integracao_chaves (integracao_id uuid primary key references public.integracoes on delete cascade, cofre_id uuid not null);

-- 8. Agenda geral (a agenda de aulas da Via Direta segue separada, com regras próprias)
create table public.agendas (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, nome text not null, ativa boolean not null default true, unique (id, empresa_id));
create table public.profissionais (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, nome text not null, email text, ativo boolean not null default true, unique (id, empresa_id));
create table public.profissional_horarios (id uuid primary key default gen_random_uuid(), profissional_id uuid not null references public.profissionais on delete cascade, dia_semana int not null check (dia_semana between 0 and 6), inicio time not null, fim time not null, check (fim>inicio));
create table public.servicos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, nome text not null, duracao_min int not null default 60 check (duracao_min>0), preco numeric(12,2) check (preco>=0), ativo boolean not null default true, unique (id, empresa_id));
create table public.agendamentos (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas, agenda_id uuid not null, profissional_id uuid not null, servico_id uuid, contato_id uuid not null, negocio_id uuid,
  inicio timestamptz not null, fim timestamptz not null, situacao text not null default 'marcado' check (situacao in ('marcado','confirmado','realizado','faltou','cancelado')), observacao text, criado_por text, criado_em timestamptz not null default now(), check (fim>inicio),
  foreign key (agenda_id, empresa_id) references public.agendas(id, empresa_id), foreign key (profissional_id, empresa_id) references public.profissionais(id, empresa_id), foreign key (servico_id, empresa_id) references public.servicos(id, empresa_id),
  foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id), foreign key (negocio_id, contato_id) references public.negocios(id, contato_id),
  constraint profissional_livre exclude using gist (profissional_id with =, tstzrange(inicio,fim) with &&) where (situacao in ('marcado','confirmado')));

-- Módulo da Via Direta
create table public.instrutores (
  id uuid primary key default gen_random_uuid(), empresa_id text not null default 'via-direta' references public.empresas,
  nome text not null, foto_url text, cidade text not null, bairros text[] not null default '{}', categorias text[] not null default '{}',
  etapa text not null default 'interessado' check (etapa in ('interessado','triagem','documentos','aprovado','ativo','suspenso','inativo')),
  entrevista_ok boolean not null default false, antecedencia_horas int not null default 24, nota numeric(2,1), criado_em timestamptz not null default now());
create table public.instrutor_contato (instrutor_id uuid primary key references public.instrutores on delete cascade, telefone text, email text, cpf_cnpj text, endereco text);
create table public.instrutor_pagamento (instrutor_id uuid primary key references public.instrutores on delete cascade, chave_pix text not null);
create table public.instrutor_documentos (
  id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  tipo text not null check (tipo in ('autorizacao_detran','cnh','antecedentes','identificacao','endereco','contrato','curso_atualizacao')),
  arquivo text, validade date, conferido boolean not null default false, conferido_por text, conferido_em timestamptz, unique(instrutor_id,tipo));
create table public.veiculos (
  id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  tipo text not null check (tipo in ('carro','moto')), modelo text not null, ano int not null, placa text,
  cambio text check (cambio in ('manual','automatico')), proprietario text, duplo_comando boolean not null default false,
  crlv_validade date, crlv_ok boolean not null default false, faixa_ok boolean not null default false, estado_ok boolean not null default false, seguro_ok boolean not null default false);
create table public.disponibilidade (id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  dia_semana int not null check (dia_semana between 0 and 6), inicio time not null, fim time not null, check (fim > inicio));
create table public.bloqueios (id uuid primary key default gen_random_uuid(), instrutor_id uuid not null references public.instrutores on delete cascade,
  inicio timestamptz not null, fim timestamptz not null, tipo text not null default 'particular' check (tipo in ('particular','folga','google')), anotacao text, check (fim > inicio));

-- ficha do aluno: só os dados de habilitação; nome e telefone ficam no contato
create table public.alunos (contato_id uuid primary key references public.contatos on delete cascade, empresa_id text not null default 'via-direta' references public.empresas,
  categoria text check (categoria in ('A','B','A+B')), cambio text check (cambio in ('manual','automatico','tanto_faz')), modelos text, horarios text, licenca_aprendizagem boolean not null default false, foreign key (contato_id, empresa_id) references public.contatos(id, empresa_id) on delete cascade);

create table public.tabela_pacotes (id uuid primary key default gen_random_uuid(), empresa_id text not null default 'via-direta' references public.empresas,
  nome text not null, aulas int not null check (aulas>0), preco numeric(10,2) not null check (preco>=0), validade_meses int not null default 6, ativo boolean not null default true);
create table public.regras_repasse (id uuid primary key default gen_random_uuid(), empresa_id text not null default 'via-direta' references public.empresas,
  percentual_instrutor numeric(5,2) not null check (percentual_instrutor between 0 and 100), vigente_desde timestamptz not null default now());
create table public.pacotes (
  id uuid primary key default gen_random_uuid(), empresa_id text not null default 'via-direta' references public.empresas,
  contato_id uuid not null references public.contatos, negocio_id uuid not null, instrutor_id uuid not null references public.instrutores, tabela_id uuid not null references public.tabela_pacotes,
  aulas int not null, preco_total numeric(10,2) not null, forma text not null check (forma in ('pix','cartao')),
  status text not null default 'aguardando' check (status in ('aguardando','pago','cancelado','estornado')), cobranca_id text, pago_em timestamptz, valido_ate date,
  vendido_por text, criado_em timestamptz not null default now(), foreign key (negocio_id, contato_id) references public.negocios(id, contato_id));
create table public.pacote_repasse (pacote_id uuid primary key references public.pacotes on delete cascade, percentual_instrutor numeric(5,2) not null, valor_aula_instrutor numeric(10,2) not null);

create table public.aulas (
  id uuid primary key default gen_random_uuid(), pacote_id uuid not null references public.pacotes, instrutor_id uuid not null references public.instrutores,
  contato_id uuid not null references public.contatos, inicio timestamptz not null, fim timestamptz not null, local text not null,
  status text not null default 'agendada' check (status in ('agendada','confirmada','aguardando_validacao','concluida','divergente','falta_aluno','falta_instrutor','cancelada','cancelada_tardia')),
  motivo text, excecao_por text, concluida_em timestamptz, criado_em timestamptz not null default now(), check (fim > inicio),
  constraint sem_conflito exclude using gist (instrutor_id with =, tstzrange(inicio,fim) with &&) where (status in ('agendada','confirmada','aguardando_validacao')));
create table public.validacoes (id uuid primary key default gen_random_uuid(), aula_id uuid not null references public.aulas on delete cascade,
  lado text not null check (lado in ('aluno','instrutor')), aconteceu boolean not null, observacao text, autor text not null, criado_em timestamptz not null default now(), unique(aula_id,lado));

create table public.repasses (id uuid primary key default gen_random_uuid(), empresa_id text not null default 'via-direta' references public.empresas, instrutor_id uuid not null references public.instrutores,
  segunda date not null, valor numeric(10,2) not null default 0, status text not null default 'aberto' check (status in ('aberto','aprovado','pago')),
  aprovado_por text, aprovado_em timestamptz, pago_em timestamptz, comprovante text, unique(instrutor_id,segunda));
create table public.repasse_itens (aula_id uuid primary key references public.aulas, repasse_id uuid not null references public.repasses on delete cascade, valor numeric(10,2) not null);

create table public.procura_sem_instrutor (id uuid primary key default gen_random_uuid(), empresa_id text not null default 'via-direta' references public.empresas,
  contato_id uuid references public.contatos on delete set null, cidade text not null, categoria text, cambio text, criado_em timestamptz not null default now());

-- 6. Acessos por empresa
create table public.acessos (id uuid primary key default gen_random_uuid(), email text not null check (email=lower(email)), perfil public.perfil not null, empresa_id text references public.empresas,
  instrutor_id uuid references public.instrutores on delete cascade, contato_id uuid references public.contatos on delete cascade, ativo boolean not null default true, criado_em timestamptz not null default now(),
  check ((perfil in ('super','gestor_crm')) = (empresa_id is null)), check ((perfil='instrutor') = (instrutor_id is not null)), check ((perfil='aluno') = (contato_id is not null)));
create unique index on public.acessos (email, coalesce(empresa_id,''), perfil);
create table public.acessos_suporte (id uuid primary key default gen_random_uuid(), empresa_id text not null references public.empresas on delete cascade, pedido_por text not null, motivo text not null check (trim(motivo)<>''), pedido_em timestamptz not null default now(),
  liberado_por text, liberado_em timestamptz, vale_ate timestamptz);
create table public.auditoria (id bigint generated always as identity primary key, empresa_id text, tabela text not null, registro text, acao text not null, autor text, antes jsonb, depois jsonb, criado_em timestamptz not null default now());

create function public.normalizar(t text) returns text language sql immutable set search_path='' as
$$ select regexp_replace(translate(lower(trim(t)),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc'),'\s+',' ','g') $$;
-- mesmo celular com ou sem +55 e com ou sem o nono dígito vira a mesma chave
create function public.chave_telefone(t text) returns text language sql immutable set search_path='' as $$
  select case when d='' then null when length(d)=12 and d like '55%' and substr(d,5,1) in ('6','7','8','9') then substr(d,1,4)||'9'||substr(d,5) else d end
  from (select case when length(n) in (10,11) and trim(t) not like '+%' then '55'||n else n end d from (select regexp_replace(coalesce(t,''),'\D','','g') n) a) b $$;

-- quem sou eu: só vale e-mail confirmado
create function public.meu_email() returns text language sql stable security definer set search_path='' as
$$ select lower(email) from auth.users where id = auth.uid() and email_confirmed_at is not null $$;
create function public.sou_super() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where email=public.meu_email() and ativo and perfil='super') $$;
create function public.sou_gestor() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where email=public.meu_email() and ativo and perfil in ('super','gestor_crm')) $$;
-- o super entra em tudo das marcas do grupo, mas não lê dados de cliente final
create function public.pode(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo
    and ((a.perfil='super' and e.tipo='propria') or (a.empresa_id=p_empresa and a.perfil=any(p_perfis)))) $$;
create function public.modulo_ligado(p_empresa text, p_modulo text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.empresa_modulos m join public.empresas e on e.id=m.empresa_id and e.ativa where m.empresa_id=p_empresa and m.modulo_id=p_modulo and m.ativo) $$;
create function public.pode_mod(p_empresa text, p_modulo text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select public.pode(p_empresa, variadic p_perfis) and public.modulo_ligado(p_empresa,p_modulo) $$;
create function public.pode_aulas(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select public.pode(p_empresa, variadic p_perfis) and public.modulo_ligado(p_empresa,'aulas') $$;
-- configurar (funis, etiquetas, setores, módulos) é diferente de ler contatos e conversas
create function public.configura(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.sou_gestor() or (p_empresa is not null and public.pode(p_empresa,'admin')) $$;
create function public.em_suporte(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.sou_gestor() and exists(select 1 from public.acessos_suporte s where s.empresa_id=p_empresa and s.pedido_por=public.meu_email() and s.liberado_em is not null and s.vale_ate>now()) $$;
create function public.sou_da_empresa(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=a.empresa_id and e.ativa where a.email=public.meu_email() and a.ativo and a.empresa_id=p_empresa) $$;
create function public.sou_equipe(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select public.pode(p_empresa,'admin','comercial','suporte','financeiro') $$;
create function public.meu_instrutor() returns uuid language sql stable security definer set search_path='' as
$$ select instrutor_id from public.acessos where email=public.meu_email() and ativo and perfil='instrutor' and public.modulo_ligado(empresa_id,'aulas') limit 1 $$;
create function public.meu_contato() returns uuid language sql stable security definer set search_path='' as
$$ select contato_id from public.acessos where email=public.meu_email() and ativo and perfil='aluno' and public.modulo_ligado(empresa_id,'aulas') limit 1 $$;
create function public.empresa_do_instrutor(p uuid) returns text language sql stable security definer set search_path='' as $$ select empresa_id from public.instrutores where id=p $$;
create function public.empresa_do_funil(p uuid) returns text language sql stable security definer set search_path='' as $$ select empresa_id from public.funis where id=p $$;
create function public.empresa_do_setor(p uuid) returns text language sql stable security definer set search_path='' as $$ select empresa_id from public.setores where id=p $$;
create function public.empresa_do_profissional(p uuid) returns text language sql stable security definer set search_path='' as $$ select empresa_id from public.profissionais where id=p $$;
create function public.ve_contato(p_empresa text, p_responsavel text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and (public.pode(p_empresa,'admin','suporte','financeiro') or public.em_suporte(p_empresa) or (public.pode(p_empresa,'comercial') and (p_responsavel is null or p_responsavel=public.meu_email()))) $$;
create function public.muda_contato(p_empresa text, p_responsavel text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and (public.pode(p_empresa,'admin','suporte') or (public.pode(p_empresa,'comercial') and p_responsavel=public.meu_email())) $$;
create function public.ve_conversa(p_empresa text, p_setor uuid, p_atendente text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'conversas') and (public.pode(p_empresa,'admin','suporte') or public.em_suporte(p_empresa)
    or (public.pode(p_empresa,'comercial','financeiro') and (p_atendente=public.meu_email() or (p_atendente is null and (p_setor is null or exists(select 1 from public.setor_membros m where m.setor_id=p_setor and m.email=public.meu_email())))))) $$;

create function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[]) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',m.logo_url,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem)
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa join public.marcas m on m.id=e.marca_id
  where a.email=public.meu_email() and a.ativo order by e.tipo desc, e.nome $$;

-- modelos prontos viram cópia da empresa
create function public.criar_funil(p_empresa text, p_modelo text, p_nome text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare m public.funis; r uuid; begin
  if public.configura(p_empresa) is not true then raise exception 'Sem permissão'; end if;
  select * into m from public.funis where empresa_id is null and modelo=p_modelo; if m.id is null then raise exception 'Modelo não encontrado'; end if;
  insert into public.funis(empresa_id,modelo,nome,ordem,recusa_repetido,valor_por_produtos) values (p_empresa,m.modelo,coalesce(nullif(trim(p_nome),''),m.nome),m.ordem,m.recusa_repetido,m.valor_por_produtos) returning id into r;
  insert into public.funil_etapas(funil_id,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios) select r,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios from public.funil_etapas where funil_id=m.id;
  insert into public.funil_checklist(funil_id,texto,ordem) select r,texto,ordem from public.funil_checklist where funil_id=m.id; return r; end $$;
create function public.tg_empresa_nova() returns trigger language plpgsql security definer set search_path='' as $$ begin
  insert into public.setores(empresa_id,nome) select new.id,nome from public.setores where empresa_id is null;
  insert into public.etiquetas(empresa_id,nome,grupo,cor) select new.id,nome,grupo,cor from public.etiquetas where empresa_id is null;
  insert into public.empresa_modulos(empresa_id,modulo_id,ativo) select new.id,id,false from public.modulos; return null; end $$;
create trigger empresa_nova after insert on public.empresas for each row execute function public.tg_empresa_nova();
create function public.criar_empresa_cliente(p_marca text, p_nome text, p_modulos text[], p_admin_email text, p_modelo text default 'venda') returns text language plpgsql security definer set search_path='' as $$
declare r text; em text := lower(trim(p_admin_email)); begin
  if not public.sou_gestor() then raise exception 'Só quem gerencia o CRM cria empresa'; end if;
  if em is null or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Informe o e-mail do administrador da empresa'; end if;
  if em=public.meu_email() then raise exception 'O administrador precisa ser alguém da empresa cliente'; end if;
  if exists(select 1 from unnest(p_modulos) x where x not in (select id from public.modulos)) then raise exception 'Módulo não encontrado'; end if;
  insert into public.empresas(marca_id,nome,tipo) values (p_marca,trim(p_nome),'cliente') returning id into r;
  update public.empresa_modulos set ativo=true where empresa_id=r and modulo_id=any(p_modulos);
  insert into public.acessos(email,perfil,empresa_id) values (em,'admin',r); perform public.criar_funil(r,p_modelo); return r; end $$;
create function public.tg_modulo() returns trigger language plpgsql security definer set search_path='' as $$ begin new.alterado_por:=public.meu_email(); new.alterado_em:=now(); return new; end $$;
create trigger modulo_quem before update on public.empresa_modulos for each row execute function public.tg_modulo();
create function public.pedir_suporte(p_empresa text, p_motivo text) returns uuid language plpgsql security definer set search_path='' as $$ declare r uuid; begin
  if not public.sou_gestor() then raise exception 'Sem permissão'; end if; if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  insert into public.acessos_suporte(empresa_id,pedido_por,motivo) values (p_empresa,public.meu_email(),trim(p_motivo)) returning id into r; return r; end $$;
create function public.liberar_suporte(p_pedido uuid, p_horas int default 24) returns timestamptz language plpgsql security definer set search_path='' as $$ declare s public.acessos_suporte; begin
  select * into s from public.acessos_suporte where id=p_pedido for update;
  if s.id is null or not exists(select 1 from public.acessos where email=public.meu_email() and ativo and perfil='admin' and empresa_id=s.empresa_id) or s.pedido_por=public.meu_email() then raise exception 'Só o administrador da empresa libera'; end if;
  if s.liberado_em is not null then raise exception 'Este pedido já foi liberado'; end if;
  if p_horas is null or p_horas not between 1 and 72 then raise exception 'Escolha de 1 a 72 horas'; end if;
  update public.acessos_suporte set liberado_por=public.meu_email(), liberado_em=now(), vale_ate=now()+make_interval(hours=>p_horas) where id=s.id returning vale_ate into s.vale_ate; return s.vale_ate; end $$;
create function public.encerrar_suporte(p_pedido uuid) returns void language plpgsql security definer set search_path='' as $$ begin
  update public.acessos_suporte s set vale_ate=now() where id=p_pedido and vale_ate>now() and (s.pedido_por=public.meu_email() or exists(select 1 from public.acessos where email=public.meu_email() and ativo and perfil='admin' and empresa_id=s.empresa_id));
  if not found then raise exception 'Nenhum acesso aberto para encerrar'; end if; end $$;

-- contatos e negócios
create function public.tg_contato() returns trigger language plpgsql security definer set search_path='' as $$ declare k text; begin
  new.telefone_chave := public.chave_telefone(new.telefone); new.email := nullif(lower(trim(new.email)),''); new.responsavel := lower(new.responsavel);
  if tg_op='UPDATE' and new.empresa_id<>old.empresa_id then raise exception 'O contato não troca de empresa'; end if;
  if tg_op='INSERT' or new.campos is distinct from old.campos then select x into k from jsonb_object_keys(new.campos) x where not exists(select 1 from public.campos c where c.empresa_id=new.empresa_id and c.alvo='contato' and c.chave=x) limit 1;
    if k is not null then raise exception 'Campo não cadastrado: %', k; end if; end if; return new; end $$;
create trigger contato_ajusta before insert or update on public.contatos for each row execute function public.tg_contato();
create function public.salvar_contato(p_empresa text, p_nome text, p_telefone text default null, p_email text default null, p_cidade text default null, p_bairro text default null, p_origem text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare c public.contatos; r uuid; eu text := public.meu_email(); begin
  if not public.pode_mod(p_empresa,'crm','admin','comercial','suporte') then raise exception 'Sem permissão'; end if;
  if coalesce(trim(p_nome),'')='' then raise exception 'Informe o nome'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_empresa||coalesce(public.chave_telefone(p_telefone),''),0));
  select * into c from public.contatos where empresa_id=p_empresa and telefone_chave=public.chave_telefone(p_telefone);
  if c.id is not null then
    if c.responsavel is not null and c.responsavel<>eu and not public.pode(p_empresa,'admin','suporte') then raise exception 'Este telefone já está com outra pessoa da equipe'; end if;
    update public.contatos set responsavel=coalesce(responsavel,case when public.pode(p_empresa,'admin','suporte') then null else eu end), email=coalesce(email,p_email), cidade=coalesce(cidade,p_cidade), bairro=coalesce(bairro,p_bairro), origem=coalesce(origem,p_origem) where id=c.id; return c.id; end if;
  insert into public.contatos(empresa_id,nome,telefone,email,cidade,bairro,origem,responsavel) values (p_empresa,trim(p_nome),nullif(trim(p_telefone),''),p_email,p_cidade,p_bairro,p_origem,eu) returning id into r; return r; end $$;
create function public.abrir_negocio(p_contato uuid, p_funil uuid default null, p_titulo text default null, p_valor numeric default 0) returns uuid language plpgsql security definer set search_path='' as $$
declare c public.contatos; f uuid; e uuid; r uuid; begin
  select * into c from public.contatos where id=p_contato;
  if c.id is null or public.muda_contato(c.empresa_id,c.responsavel) is not true then raise exception 'Sem permissão'; end if;
  select id into f from public.funis where empresa_id=c.empresa_id and ativo and (p_funil is null or id=p_funil) order by ordem, nome limit 1; if f is null then raise exception 'Funil não encontrado'; end if;
  select id into e from public.funil_etapas where funil_id=f and tipo='aberta' and not automatica order by ordem limit 1;
  insert into public.negocios(empresa_id,contato_id,funil_id,etapa_id,titulo,valor,responsavel) values (c.empresa_id,c.id,f,e,coalesce(nullif(trim(p_titulo),''),c.nome),coalesce(p_valor,0),coalesce(c.responsavel,public.meu_email())) returning id into r; return r; end $$;
create function public.tg_negocio() returns trigger language plpgsql security definer set search_path='' as $$ declare e public.funil_etapas; f public.funis; k text; begin
  select * into e from public.funil_etapas where id=new.etapa_id; select * into f from public.funis where id=new.funil_id; new.responsavel := lower(new.responsavel);
  if tg_op='UPDATE' and (new.empresa_id<>old.empresa_id or new.contato_id<>old.contato_id) then raise exception 'O negócio não troca de contato'; end if;
  if tg_op='INSERT' or new.campos is distinct from old.campos then select x into k from jsonb_object_keys(new.campos) x where not exists(select 1 from public.campos c where c.empresa_id=new.empresa_id and c.alvo='negocio' and c.chave=x) limit 1;
    if k is not null then raise exception 'Campo não cadastrado: %', k; end if; end if;
  if e.tipo='perdido' and coalesce(trim(new.motivo_perda),'')='' then raise exception 'Informe o motivo da perda'; end if;
  if e.tipo<>'perdido' then new.motivo_perda := null; end if;
  if e.exige_data and new.proximo_contato is null then raise exception 'Informe a data para retomar'; end if;
  new.situacao := case e.tipo when 'aberta' then 'aberto' else e.tipo end;
  if tg_op='INSERT' or new.etapa_id is distinct from old.etapa_id then new.etapa_desde := now(); else new.etapa_desde := old.etapa_desde; end if;
  if new.situacao='aberto' then new.fechado_em := null; elsif tg_op='INSERT' or old.situacao<>new.situacao then new.fechado_em := now(); else new.fechado_em := old.fechado_em; end if;
  if f.recusa_repetido and new.situacao='aberto' and (tg_op='INSERT' or old.situacao<>'aberto' or old.funil_id<>new.funil_id) then
    perform pg_advisory_xact_lock(hashtextextended(new.contato_id::text||new.funil_id::text,0));
    if exists(select 1 from public.negocios n where n.contato_id=new.contato_id and n.funil_id=new.funil_id and n.situacao='aberto' and n.id<>new.id) then raise exception 'Este contato já tem um negócio aberto neste funil'; end if; end if;
  if f.valor_por_produtos and tg_op='UPDATE' then new.valor := coalesce((select sum(quantidade*preco) from public.negocio_produtos where negocio_id=new.id),0); end if;
  return new; end $$;
create trigger negocio_regras before insert or update on public.negocios for each row execute function public.tg_negocio();
-- só vale para quem mexe direto na tela: venda, pagamento e aula mudam a etapa pelas funções
create function public.tg_negocio_tela() returns trigger language plpgsql set search_path='' as $$ declare e public.funil_etapas; a public.funil_etapas; begin
  if current_user<>'authenticated' then return new; end if;
  select * into e from public.funil_etapas where id=new.etapa_id;
  if tg_op='INSERT' then if e.automatica or e.tipo<>'aberta' then raise exception 'O negócio começa em uma etapa aberta'; end if; return new; end if;
  if new.etapa_id is not distinct from old.etapa_id then return new; end if;
  select * into a from public.funil_etapas where id=old.etapa_id;
  if e.automatica or (a.automatica and a.tipo='ganho' and e.tipo<>'ganho') then raise exception 'Esta etapa muda sozinha pela venda, pelo pagamento ou pela aula'; end if;
  if e.tipo='ganho' and a.tipo<>'ganho' and exists(select 1 from public.funil_checklist k where k.funil_id=new.funil_id and not exists(select 1 from public.negocio_checklist x where x.negocio_id=new.id and x.item_id=k.id)) then raise exception 'Complete o checklist antes de marcar como ganho'; end if;
  return new; end $$;
create trigger negocio_tela before insert or update on public.negocios for each row execute function public.tg_negocio_tela();
create function public.tg_negocio_historico() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.etapa_id is distinct from old.etapa_id then insert into public.negocio_historico(negocio_id,tipo,texto,autor) values (new.id,'etapa',(select nome from public.funil_etapas where id=old.etapa_id)||' para '||(select nome from public.funil_etapas where id=new.etapa_id)||coalesce(': '||new.motivo_perda,''),public.meu_email()); end if; return null; end $$;
create trigger negocio_historia after update on public.negocios for each row execute function public.tg_negocio_historico();
create function public.tg_negocio_produtos() returns trigger language plpgsql security definer set search_path='' as $$ begin
  update public.negocios n set valor=valor from public.funis f where n.id=coalesce(new.negocio_id,old.negocio_id) and f.id=n.funil_id and f.valor_por_produtos; return null; end $$;
create trigger produtos_somam after insert or update or delete on public.negocio_produtos for each row execute function public.tg_negocio_produtos();
create function public.tg_checklist() returns trigger language plpgsql security definer set search_path='' as $$ begin new.feito_por:=public.meu_email(); new.feito_em:=now(); return new; end $$;
create trigger checklist_quem before insert on public.negocio_checklist for each row execute function public.tg_checklist();
-- todo funil precisa dizer o que conta como ganho e como perdido (confere no fim da gravação)
create function public.tg_funil_completo() returns trigger language plpgsql security definer set search_path='' as $$ declare f uuid; begin
  if tg_table_name='funis' then f := new.id; else f := coalesce(new.funil_id,old.funil_id); end if;
  if exists(select 1 from public.funis where id=f) and (select count(distinct tipo) from public.funil_etapas where funil_id=f)<3 then raise exception 'O funil precisa de uma etapa aberta, uma de ganho e uma de perdido'; end if; return null; end $$;
create constraint trigger funil_completo after insert on public.funis deferrable initially deferred for each row execute function public.tg_funil_completo();
create constraint trigger etapas_completas after insert or update or delete on public.funil_etapas deferrable initially deferred for each row execute function public.tg_funil_completo();
create function public.mover_automatico(p_negocio uuid, p_chave text, p_de text[] default null) returns void language sql security definer set search_path='' as $$
  update public.negocios n set etapa_id=e.id from public.funil_etapas e, public.funil_etapas a where n.id=p_negocio and e.funil_id=n.funil_id and e.chave=p_chave and a.id=n.etapa_id and e.id<>a.id and (p_de is null or a.chave=any(p_de)) $$;

-- conversas
create function public.tg_mensagem() returns trigger language plpgsql security definer set search_path='' as $$ begin
  update public.conversas set ultima_mensagem_em=greatest(coalesce(ultima_mensagem_em,new.criado_em),new.criado_em), nao_lidas=case when new.direcao='entrada' then nao_lidas+1 else nao_lidas end where id=new.conversa_id and new.direcao<>'interna'; return null; end $$;
create trigger mensagem_conta after insert on public.mensagens for each row execute function public.tg_mensagem();
create function public.equipe_ativa(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where empresa_id=p_empresa and email=lower(p_email) and ativo and perfil in ('admin','comercial','suporte','financeiro')) $$;
create function public.assumir_conversa(p_conversa uuid) returns void language plpgsql security definer set search_path='' as $$ declare c public.conversas; begin
  select * into c from public.conversas where id=p_conversa for update;
  if c.id is null or not public.pode(c.empresa_id,'admin','comercial','suporte','financeiro') or public.ve_conversa(c.empresa_id,c.setor_id,c.atendente) is not true then raise exception 'Sem permissão'; end if;
  if c.situacao='encerrada' then raise exception 'Conversa encerrada'; end if;
  if c.atendente is not null and c.atendente<>public.meu_email() then raise exception 'Esta conversa já está com outra pessoa'; end if;
  update public.conversas set atendente=public.meu_email(), situacao='aberta', nao_lidas=0 where id=c.id; end $$;
create function public.transferir_conversa(p_conversa uuid, p_setor uuid, p_atendente text, p_motivo text) returns void language plpgsql security definer set search_path='' as $$ declare c public.conversas; begin
  select * into c from public.conversas where id=p_conversa for update;
  if c.id is null or not public.pode(c.empresa_id,'admin','comercial','suporte','financeiro') or public.ve_conversa(c.empresa_id,c.setor_id,c.atendente) is not true then raise exception 'Sem permissão'; end if;
  if c.situacao='encerrada' then raise exception 'Conversa encerrada'; end if; if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  if p_setor is null and p_atendente is null then raise exception 'Escolha o setor ou a pessoa'; end if;
  if p_setor is not null and not exists(select 1 from public.setores where id=p_setor and empresa_id=c.empresa_id and ativo) then raise exception 'Setor não encontrado'; end if;
  if p_atendente is not null and not public.equipe_ativa(c.empresa_id,p_atendente) then raise exception 'Esta pessoa não atende nesta empresa'; end if;
  insert into public.conversa_transferencias(conversa_id,de_setor,de_atendente,para_setor,para_atendente,motivo,autor) values (c.id,c.setor_id,c.atendente,coalesce(p_setor,c.setor_id),lower(p_atendente),trim(p_motivo),public.meu_email());
  update public.conversas set setor_id=coalesce(p_setor,setor_id), atendente=lower(p_atendente), situacao=case when p_atendente is null then 'pendente' else 'aberta' end where id=c.id; end $$;
create function public.encerrar_conversa(p_conversa uuid) returns void language plpgsql security definer set search_path='' as $$ declare c public.conversas; begin
  select * into c from public.conversas where id=p_conversa for update;
  if c.id is null or (public.pode_mod(c.empresa_id,'conversas','admin','suporte') or (public.pode_mod(c.empresa_id,'conversas','comercial','financeiro') and c.atendente=public.meu_email())) is not true then raise exception 'Sem permissão'; end if;
  update public.conversas set situacao='encerrada', encerrada_em=now(), nao_lidas=0 where id=c.id and situacao<>'encerrada'; end $$;
-- a chave entra e nunca mais sai para a tela: só as funções do servidor leem
create function public.guardar_chave(p_integracao uuid, p_chave text) returns void language plpgsql security definer set search_path='' as $$ declare i public.integracoes; v uuid; begin
  select * into i from public.integracoes where id=p_integracao for update;
  if i.id is null or not (public.pode(i.empresa_id,'admin') or public.sou_gestor()) then raise exception 'Sem permissão'; end if; if coalesce(trim(p_chave),'')='' then raise exception 'Informe a chave'; end if;
  select cofre_id into v from public.integracao_chaves where integracao_id=i.id;
  if v is null then v := vault.create_secret(trim(p_chave),'integracao_'||i.id); insert into public.integracao_chaves values (i.id,v); else perform vault.update_secret(v,trim(p_chave)); end if;
  update public.integracoes set tem_chave=true, alterado_em=now() where id=i.id; end $$;
create function public.ler_chave(p_integracao uuid) returns text language sql stable security definer set search_path='' as
$$ select s.decrypted_secret from public.integracao_chaves k join vault.decrypted_secrets s on s.id=k.cofre_id where k.integracao_id=p_integracao $$;

-- agenda geral
create function public.marcar_horario(p_agenda uuid, p_profissional uuid, p_contato uuid, p_inicio timestamptz, p_fim timestamptz default null, p_servico uuid default null, p_negocio uuid default null, p_obs text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.agendas; c public.contatos; f timestamptz; r uuid; li timestamp := p_inicio at time zone 'America/Sao_Paulo'; lf timestamp; begin
  select * into a from public.agendas where id=p_agenda and ativa; select * into c from public.contatos where id=p_contato;
  if a.id is null or c.id is null or a.empresa_id<>c.empresa_id or not public.pode_mod(a.empresa_id,'agenda','admin','comercial','suporte') or public.ve_contato(c.empresa_id,c.responsavel) is not true then raise exception 'Sem permissão'; end if;
  if not exists(select 1 from public.profissionais where id=p_profissional and empresa_id=a.empresa_id and ativo) then raise exception 'Profissional não encontrado'; end if;
  f := coalesce(p_fim, p_inicio + make_interval(mins=>coalesce((select duracao_min from public.servicos where id=p_servico and empresa_id=a.empresa_id and ativo),60))); lf := f at time zone 'America/Sao_Paulo';
  if p_inicio is null or p_inicio<=now() then raise exception 'Escolha um horário futuro'; end if;
  if li::date<>lf::date or not exists(select 1 from public.profissional_horarios h where h.profissional_id=p_profissional and h.dia_semana=extract(dow from li) and h.inicio<=li::time and h.fim>=lf::time) then raise exception 'Fora do horário do profissional'; end if;
  insert into public.agendamentos(empresa_id,agenda_id,profissional_id,servico_id,contato_id,negocio_id,inicio,fim,observacao,criado_por) values (a.empresa_id,a.id,p_profissional,p_servico,c.id,p_negocio,p_inicio,f,p_obs,public.meu_email()) returning id into r; return r;
exception when exclusion_violation then raise exception 'Horário ocupado'; end $$;

-- instrutor só é aprovado com tudo conferido
create function public.pendencias_instrutor(p uuid) returns text[] language sql stable security definer set search_path='' as $$
  select array_remove(array(select 'documento:'||t from unnest(array['autorizacao_detran','cnh','antecedentes','identificacao','endereco','contrato']) t
      where not exists(select 1 from public.instrutor_documentos d where d.instrutor_id=p and d.tipo=t and d.conferido and (d.validade is null or d.validade >= current_date) and (t not in ('autorizacao_detran','cnh') or d.validade is not null)))
    || case when exists(select 1 from public.instrutor_pagamento where instrutor_id=p) then null else 'chave_pix' end
    || case when (select entrevista_ok from public.instrutores where id=p) then null else 'entrevista' end
    || case when exists(select 1 from public.veiculos v where v.instrutor_id=p and v.crlv_ok and v.faixa_ok and v.estado_ok and v.seguro_ok and (v.crlv_validade is null or v.crlv_validade>=current_date)
         and extract(year from current_date)-v.ano <= case v.tipo when 'moto' then 8 else 12 end) then null else 'veiculo' end, null)
  where public.meu_instrutor()=p or public.pode_aulas(public.empresa_do_instrutor(p),'admin','suporte','comercial','financeiro') $$;
create function public.tg_instrutor() returns trigger language plpgsql security definer set search_path='' as $$
declare f text[]; begin
  if new.etapa in ('aprovado','ativo') and (tg_op='INSERT' or old.etapa not in ('aprovado','ativo')) then
    if not public.pode_aulas(new.empresa_id,'admin') then raise exception 'Só o administrador aprova instrutor'; end if;
    f := public.pendencias_instrutor(new.id);
    if new.entrevista_ok then f := array_remove(f,'entrevista'); end if;
    if coalesce(cardinality(f),1) > 0 then raise exception 'Faltam itens: %', array_to_string(f,', '); end if;
  end if; return new; end $$;
create trigger instrutor_aprovacao before insert or update on public.instrutores for each row execute function public.tg_instrutor();
create function public.tg_documento() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if tg_op='UPDATE' and old.conferido and (new.arquivo is distinct from old.arquivo or new.validade is distinct from old.validade) then new.conferido := false; end if;
  if not new.conferido then new.conferido_por:=null; new.conferido_em:=null;
  elsif tg_op='INSERT' or not old.conferido then new.conferido_por:=public.meu_email(); new.conferido_em:=now(); end if;
  return new; end $$;
create trigger documento_conferido before insert or update on public.instrutor_documentos for each row execute function public.tg_documento();

-- o comercial capta o instrutor já com telefone, sem passar a ler dados pessoais
create function public.cadastrar_instrutor(p_nome text, p_cidade text, p_bairros text[], p_categorias text[], p_telefone text, p_email text default null) returns uuid
language plpgsql security definer set search_path='' as $$ declare r uuid; begin
  if not public.pode_aulas('via-direta','admin','comercial','suporte') then raise exception 'Sem permissão'; end if;
  if coalesce(trim(p_nome),'')='' or coalesce(trim(p_cidade),'')='' or coalesce(trim(p_telefone),'')='' then raise exception 'Informe nome, cidade e telefone'; end if;
  insert into public.instrutores(nome,cidade,bairros,categorias) values (trim(p_nome),trim(p_cidade),coalesce(p_bairros,'{}'),coalesce(p_categorias,'{}')) returning id into r;
  insert into public.instrutor_contato(instrutor_id,telefone,email) values (r,trim(p_telefone),nullif(lower(trim(p_email)),'')); return r; end $$;

create function public.proximo_livre(p_instrutor uuid) returns timestamptz language sql stable security definer set search_path='' as $$
  select min(s.t) from public.instrutores i
    join public.disponibilidade d on d.instrutor_id=i.id
    cross join lateral generate_series(0,20) n
    cross join lateral (select (now() at time zone 'America/Sao_Paulo')::date + n as dia) x
    cross join lateral generate_series(x.dia+d.inicio, x.dia+d.fim-interval '1 hour', interval '1 hour') h
    cross join lateral (select h at time zone 'America/Sao_Paulo' as t) s
  where i.id=p_instrutor and public.pode_aulas(i.empresa_id,'admin','comercial','suporte') and extract(dow from x.dia)=d.dia_semana
    and s.t >= now()+make_interval(hours=>i.antecedencia_horas)
    and not exists(select 1 from public.bloqueios b where b.instrutor_id=i.id and b.inicio<s.t+interval '1 hour' and b.fim>s.t)
    and not exists(select 1 from public.aulas a where a.instrutor_id=i.id and a.status in ('agendada','confirmada','aguardando_validacao') and a.inicio<s.t+interval '1 hour' and a.fim>s.t) $$;

create function public.agenda_ocupada(p_instrutor uuid, p_de timestamptz, p_ate timestamptz) returns table(inicio timestamptz, fim timestamptz)
language sql stable security definer set search_path='' as $$
  select x.inicio,x.fim from (select b.inicio,b.fim from public.bloqueios b where b.instrutor_id=p_instrutor
    union all select a.inicio,a.fim from public.aulas a where a.instrutor_id=p_instrutor and a.status in ('agendada','confirmada','aguardando_validacao','concluida')) x
  where x.inicio<p_ate and x.fim>p_de and (public.meu_instrutor()=p_instrutor or public.pode_aulas(public.empresa_do_instrutor(p_instrutor),'admin','comercial','suporte')) order by 1 $$;

create function public.buscar_instrutores(p_cidade text, p_categoria text, p_cambio text default 'tanto_faz', p_bairro text default null)
returns table(id uuid, nome text, foto_url text, cidade text, bairros text[], categorias text[], nota numeric, veiculos jsonb, no_bairro boolean, antecedencia_horas int, proximo_livre timestamptz)
language sql stable security definer set search_path='' as $$
  select i.id,i.nome,i.foto_url,i.cidade,i.bairros,i.categorias,i.nota,
    (select jsonb_agg(jsonb_build_object('tipo',v.tipo,'modelo',v.modelo,'ano',v.ano,'cambio',v.cambio,'duplo_comando',v.duplo_comando)) from public.veiculos v where v.instrutor_id=i.id),
    exists(select 1 from unnest(i.bairros) b where public.normalizar(b)=public.normalizar(p_bairro)), i.antecedencia_horas, public.proximo_livre(i.id)
  from public.instrutores i
  where public.pode_aulas('via-direta','admin','comercial','suporte') and i.empresa_id='via-direta' and i.etapa in ('aprovado','ativo') and public.normalizar(i.cidade)=public.normalizar(p_cidade)
    and string_to_array(p_categoria,'+') <@ i.categorias
    and (p_cambio='tanto_faz' or p_categoria='A' or exists(select 1 from public.veiculos v where v.instrutor_id=i.id and v.tipo='carro' and v.cambio=p_cambio))
    and cardinality(public.pendencias_instrutor(i.id))=0
  order by 9 desc, 11 nulls last, i.nota desc nulls last, i.nome $$;

create function public.instrutores_com_pendencia() returns table(instrutor_id uuid, nome text, faltam text[]) language sql stable security definer set search_path='' as $$
  select i.id,i.nome,p.f from public.instrutores i cross join lateral (select public.pendencias_instrutor(i.id) f) p
  where i.empresa_id='via-direta' and i.etapa<>'inativo' and public.pode_aulas('via-direta','admin','comercial','suporte','financeiro') and cardinality(p.f)>0 order by i.nome $$;

-- cadastro do aluno em um passo: contato, ficha e negócio no funil da Via Direta
create function public.cadastrar_aluno(p_nome text, p_telefone text, p_email text default null, p_cidade text default null, p_bairro text default null, p_origem text default null, p_categoria text default null, p_cambio text default null,
  p_modelos text default null, p_horarios text default null, p_licenca boolean default false, p_observacao text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid; f uuid; begin
  if not public.pode_aulas('via-direta','admin','comercial') then raise exception 'Sem permissão'; end if;
  c := public.salvar_contato('via-direta',p_nome,p_telefone,p_email,p_cidade,p_bairro,p_origem);
  if coalesce(trim(p_observacao),'')<>'' then update public.contatos set observacao=trim(p_observacao) where id=c; end if;
  insert into public.alunos(contato_id,categoria,cambio,modelos,horarios,licenca_aprendizagem) values (c,p_categoria,p_cambio,p_modelos,p_horarios,coalesce(p_licenca,false))
    on conflict (contato_id) do update set categoria=coalesce(excluded.categoria,alunos.categoria), cambio=coalesce(excluded.cambio,alunos.cambio), modelos=coalesce(excluded.modelos,alunos.modelos), horarios=coalesce(excluded.horarios,alunos.horarios), licenca_aprendizagem=alunos.licenca_aprendizagem or excluded.licenca_aprendizagem;
  select id into f from public.funis where empresa_id='via-direta' and modelo='via_direta' and ativo order by ordem limit 1;
  return public.abrir_negocio(c,f); end $$;

-- venda: preço sempre vem da tabela da central
create function public.vender_pacote(p_negocio uuid, p_instrutor uuid, p_tabela uuid, p_forma text) returns uuid language plpgsql security definer set search_path='' as $$
declare t public.tabela_pacotes; l public.negocios; i public.instrutores; pc numeric; r uuid; begin
  select * into l from public.negocios where id=p_negocio for update; select * into i from public.instrutores where id=p_instrutor; select * into t from public.tabela_pacotes where id=p_tabela and ativo;
  if l.id is null or i.id is null or t.id is null or l.empresa_id<>i.empresa_id or t.empresa_id<>l.empresa_id then raise exception 'Venda inválida'; end if;
  if not public.pode_aulas(l.empresa_id,'admin','comercial') then raise exception 'Sem permissão'; end if;
  if not public.pode_aulas(l.empresa_id,'admin') and l.responsavel is distinct from public.meu_email() then raise exception 'Este aluno é de outro vendedor'; end if;
  if l.situacao<>'aberto' or exists(select 1 from public.pacotes where negocio_id=l.id and status in ('aguardando','pago')) then raise exception 'Este negócio já tem uma venda ou está fechado'; end if;
  if i.etapa not in ('aprovado','ativo') or coalesce(cardinality(public.pendencias_instrutor(i.id)),1)>0 then raise exception 'Instrutor com pendência'; end if;
  select percentual_instrutor into pc from public.regras_repasse where empresa_id=l.empresa_id and vigente_desde<=now() order by vigente_desde desc limit 1;
  if pc is null then raise exception 'Falta a regra de repasse'; end if;
  insert into public.pacotes(empresa_id,contato_id,negocio_id,instrutor_id,tabela_id,aulas,preco_total,forma,vendido_por) values (l.empresa_id,l.contato_id,l.id,i.id,t.id,t.aulas,t.preco,p_forma,public.meu_email()) returning id into r;
  insert into public.pacote_repasse values (r,pc,round(t.preco/t.aulas*pc/100,2));
  update public.negocios set valor=t.preco where id=l.id; perform public.mover_automatico(l.id,'aguardando_pagamento'); return r; end $$;
create function public.confirmar_pagamento(p_pacote uuid, p_cobranca text default null) returns void language plpgsql security definer set search_path='' as $$
declare p public.pacotes; begin select * into p from public.pacotes where id=p_pacote for update;
  if p.id is null or not public.pode_aulas(p.empresa_id,'admin','financeiro') then raise exception 'Sem permissão'; end if;
  if p.status<>'aguardando' then raise exception 'Pacote não está aguardando pagamento'; end if;
  update public.pacotes set status='pago', pago_em=now(), cobranca_id=coalesce(p_cobranca,cobranca_id),
    valido_ate=((now() at time zone 'America/Sao_Paulo')::date + make_interval(months=>(select validade_meses from public.tabela_pacotes where id=p.tabela_id)))::date where id=p.id;
  perform public.mover_automatico(p.negocio_id,'pago'); end $$;
create function public.saldo_pacote(p uuid) returns int language sql stable security definer set search_path='' as $$
  select k.aulas - (select count(*) from public.aulas a where a.pacote_id=k.id and a.status not in ('cancelada','falta_instrutor'))::int from public.pacotes k
  where k.id=p and (k.contato_id=public.meu_contato() or k.instrutor_id=public.meu_instrutor() or public.pode_aulas(k.empresa_id,'admin','comercial','suporte','financeiro')) $$;

create function public.propor_aula(p_pacote uuid, p_inicio timestamptz, p_fim timestamptz, p_local text) returns uuid language plpgsql security definer set search_path='' as $$
declare k public.pacotes; i public.instrutores; r uuid; li timestamp := p_inicio at time zone 'America/Sao_Paulo'; lf timestamp := p_fim at time zone 'America/Sao_Paulo'; begin
  select * into k from public.pacotes where id=p_pacote for update;
  if k.id is null or not public.pode_aulas(k.empresa_id,'admin','comercial','suporte') then raise exception 'Sem permissão'; end if;
  select * into i from public.instrutores where id=k.instrutor_id for update;
  if k.status<>'pago' or k.valido_ate < li::date then raise exception 'Pacote não está pago ou venceu'; end if;
  if not coalesce((select licenca_aprendizagem from public.alunos where contato_id=k.contato_id),false) then raise exception 'Falta a licença de aprendizagem do aluno'; end if;
  if i.etapa not in ('aprovado','ativo') or coalesce(cardinality(public.pendencias_instrutor(i.id)),1)>0 then raise exception 'Instrutor com pendência'; end if;
  if coalesce(public.saldo_pacote(k.id),0) < 1 then raise exception 'Pacote sem saldo de aulas'; end if;
  if p_inicio < now() + make_interval(hours=>i.antecedencia_horas) then raise exception 'Antes da antecedência mínima do instrutor'; end if;
  if li::date<>lf::date or not exists(select 1 from public.disponibilidade d where d.instrutor_id=i.id and d.dia_semana=extract(dow from li) and d.inicio<=li::time and d.fim>=lf::time) then raise exception 'Fora dos horários do instrutor'; end if;
  if exists(select 1 from public.bloqueios b where b.instrutor_id=i.id and b.inicio<p_fim and b.fim>p_inicio) then raise exception 'Horário ocupado'; end if;
  insert into public.aulas(pacote_id,instrutor_id,contato_id,inicio,fim,local) values (k.id,k.instrutor_id,k.contato_id,p_inicio,p_fim,p_local) returning id into r;
  perform public.mover_automatico(k.negocio_id,'em_aulas',array['pago']); return r;
exception when exclusion_violation then raise exception 'Horário ocupado'; end $$;
create function public.responder_aula(p_aula uuid, p_aceita boolean, p_motivo text default null) returns void language plpgsql security definer set search_path='' as $$ begin
  update public.aulas set status=case when p_aceita then 'confirmada' else 'cancelada' end, motivo=p_motivo where id=p_aula and status='agendada' and inicio>now() and instrutor_id=public.meu_instrutor();
  if not found then raise exception 'Aula não está aguardando sua confirmação'; end if; end $$;
create function public.cancelar_aula(p_aula uuid, p_motivo text, p_excecao boolean default false) returns text language plpgsql security definer set search_path='' as $$
declare a public.aulas; m text; equipe boolean; s text; begin
  select * into a from public.aulas where id=p_aula for update; select empresa_id into m from public.pacotes where id=a.pacote_id;
  equipe := public.pode_aulas(m,'admin','suporte');
  if a.id is null or (equipe or a.contato_id=public.meu_contato() or a.instrutor_id=public.meu_instrutor()) is not true then raise exception 'Sem permissão'; end if;
  if not (a.status='agendada' or (a.status='confirmada' and a.inicio>now())) then raise exception 'Esta aula não pode mais ser cancelada'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  if p_excecao and not equipe then raise exception 'Só o suporte aprova exceção'; end if;
  s := case when a.instrutor_id=public.meu_instrutor() or a.status='agendada' or p_excecao or a.inicio-now() >= interval '24 hours' then 'cancelada' else 'cancelada_tardia' end;
  update public.aulas set status=s, motivo=p_motivo, excecao_por=case when p_excecao then public.meu_email() end where id=a.id; return s; end $$;
create function public.registrar_ocorrencia(p_aula uuid, p_status text, p_motivo text) returns void language plpgsql security definer set search_path='' as $$
declare a public.aulas; begin select * into a from public.aulas where id=p_aula for update;
  if a.id is null or not public.pode_aulas((select empresa_id from public.pacotes where id=a.pacote_id),'admin','suporte') then raise exception 'Sem permissão'; end if;
  if p_status not in ('falta_aluno','falta_instrutor','concluida') or a.fim>now() or a.status not in ('confirmada','aguardando_validacao','divergente') then raise exception 'Mudança não permitida'; end if;
  if p_status='concluida' and (a.status<>'divergente' or not public.pode_aulas((select empresa_id from public.pacotes where id=a.pacote_id),'admin')) then raise exception 'Só o administrador conclui uma aula divergente'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  update public.aulas set status=p_status, motivo=p_motivo, concluida_em=case when p_status='concluida' then now() end where id=a.id; end $$;
create function public.validar_aula(p_aula uuid, p_aconteceu boolean, p_obs text default null) returns text language plpgsql security definer set search_path='' as $$
declare a public.aulas; v_lado text; s text; begin
  select * into a from public.aulas where id=p_aula for update;
  v_lado := case when a.instrutor_id=public.meu_instrutor() then 'instrutor' when a.contato_id=public.meu_contato() then 'aluno' end;
  if v_lado is null then raise exception 'Sem permissão'; end if;
  if a.fim>now() then raise exception 'A aula ainda não terminou'; end if;
  if a.status not in ('confirmada','aguardando_validacao') then raise exception 'Esta aula não está aguardando validação'; end if;
  insert into public.validacoes(aula_id,lado,aconteceu,observacao,autor) values (a.id,v_lado,p_aconteceu,p_obs,public.meu_email());
  s := case when exists(select 1 from public.validacoes where aula_id=a.id and not aconteceu) then 'divergente'
    when (select count(*) from public.validacoes where aula_id=a.id)=2 then 'concluida' else 'aguardando_validacao' end;
  update public.aulas set status=s, concluida_em=case when s='concluida' then now() end where id=a.id; return s;
exception when unique_violation then raise exception 'Você já respondeu esta aula'; end $$;
create function public.minhas_aulas() returns table(id uuid, inicio timestamptz, fim timestamptz, local text, status text, com_quem text, categoria text, ja_respondi boolean)
language sql stable security definer set search_path='' as $$
  select a.id,a.inicio,a.fim,a.local,a.status, case when a.instrutor_id=public.meu_instrutor() then l.nome else i.nome end, s.categoria,
    exists(select 1 from public.validacoes v where v.aula_id=a.id and v.lado = case when a.instrutor_id=public.meu_instrutor() then 'instrutor' else 'aluno' end)
  from public.aulas a join public.contatos l on l.id=a.contato_id left join public.alunos s on s.contato_id=l.id join public.instrutores i on i.id=a.instrutor_id
  where a.instrutor_id=public.meu_instrutor() or a.contato_id=public.meu_contato() order by a.inicio $$;

-- fecha segunda, paga terça; aula nunca entra duas vezes
create function public.fechar_semana(p_segunda date) returns int language plpgsql security definer set search_path='' as $$
declare n int; corte timestamptz := p_segunda::timestamp at time zone 'America/Sao_Paulo'; begin
  if not public.pode_aulas('via-direta','admin','financeiro') then raise exception 'Sem permissão'; end if;
  if extract(isodow from p_segunda)<>1 or corte>now() then raise exception 'Escolha uma segunda-feira que já chegou'; end if;
  perform pg_advisory_xact_lock(hashtext('fechar_semana'));
  insert into public.repasses(instrutor_id,segunda) select distinct a.instrutor_id,p_segunda from public.aulas a
    where a.status='concluida' and a.concluida_em<corte and not exists(select 1 from public.repasse_itens x where x.aula_id=a.id) on conflict do nothing;
  insert into public.repasse_itens(aula_id,repasse_id,valor) select a.id,r.id,pr.valor_aula_instrutor from public.aulas a
    join public.repasses r on r.instrutor_id=a.instrutor_id and r.segunda=p_segunda and r.status='aberto' join public.pacote_repasse pr on pr.pacote_id=a.pacote_id
    where a.status='concluida' and a.concluida_em<corte on conflict do nothing;
  get diagnostics n = row_count;
  update public.repasses r set valor=coalesce((select sum(valor) from public.repasse_itens where repasse_id=r.id),0) where r.segunda=p_segunda and r.status='aberto'; return n; end $$;
create function public.avancar_repasse(p_repasse uuid, p_comprovante text default null) returns text language plpgsql security definer set search_path='' as $$
declare r public.repasses; begin select * into r from public.repasses where id=p_repasse for update;
  if r.id is null or not public.pode_aulas(r.empresa_id,'admin','financeiro') then raise exception 'Sem permissão'; end if;
  if r.status='aberto' then update public.repasses set status='aprovado',aprovado_por=public.meu_email(),aprovado_em=now() where id=r.id; return 'aprovado';
  elsif r.status='aprovado' then if coalesce(trim(p_comprovante),'')='' then raise exception 'Informe o comprovante'; end if;
    update public.repasses set status='pago',pago_em=now(),comprovante=p_comprovante where id=r.id; return 'pago'; end if;
  raise exception 'Repasse já pago'; end $$;

create function public.cancelar_venda(p_pacote uuid, p_motivo text) returns void language plpgsql security definer set search_path='' as $$
declare k public.pacotes; begin select * into k from public.pacotes where id=p_pacote for update;
  if k.id is null or not (public.pode_aulas(k.empresa_id,'admin') or (public.pode_aulas(k.empresa_id,'comercial') and k.vendido_por=public.meu_email())) then raise exception 'Sem permissão'; end if;
  if k.status<>'aguardando' then raise exception 'Só dá para desfazer venda que ainda não foi paga'; end if;
  if coalesce(trim(p_motivo),'')='' then raise exception 'Informe o motivo'; end if;
  update public.pacotes set status='cancelado' where id=k.id;
  perform public.mover_automatico(k.negocio_id,'proposta',array['aguardando_pagamento']);
  insert into public.negocio_historico(negocio_id,tipo,texto,autor) values (k.negocio_id,'venda','Venda desfeita: '||trim(p_motivo),public.meu_email()); end $$;


create function public.tg_acesso() returns trigger language plpgsql security definer set search_path='' as $$ begin
  if new.instrutor_id is not null and (select empresa_id from public.instrutores where id=new.instrutor_id) is distinct from new.empresa_id
    or new.contato_id is not null and (select empresa_id from public.contatos where id=new.contato_id) is distinct from new.empresa_id then raise exception 'Cadastro de outra empresa'; end if; return new; end $$;
create trigger acesso_empresa before insert or update on public.acessos for each row execute function public.tg_acesso();
create function public.tg_auditoria() returns trigger language plpgsql security definer set search_path='' as $$
declare j jsonb := to_jsonb(coalesce(new,old)); begin
  insert into public.auditoria(empresa_id,tabela,registro,acao,autor,antes,depois) values (case when tg_table_name='empresas' then j->>'id' else coalesce(j->>'empresa_id',public.empresa_do_instrutor((j->>'instrutor_id')::uuid),public.empresa_do_funil((j->>'funil_id')::uuid)) end,
    tg_table_name,coalesce(j->>'id',j->>'instrutor_id',j->>'contato_id',j->>'modulo_id'),tg_op,public.meu_email(),
    case when tg_op<>'INSERT' then to_jsonb(old)-'chave_pix' end, case when tg_op<>'DELETE' then to_jsonb(new)-'chave_pix' end); return null; end $$;
do $$ declare t text; begin
  foreach t in array array['marcas','empresas','empresa_modulos','contatos','negocios','alunos','funis','funil_etapas','canais','integracoes','agendamentos','acessos_suporte','instrutores','instrutor_pagamento','instrutor_documentos','veiculos','acessos','tabela_pacotes','regras_repasse','pacotes','aulas','repasses'] loop
    execute format('create trigger auditar after insert or update or delete on public.%I for each row execute function public.tg_auditoria()',t); end loop;
  for t in select tablename from pg_tables where schemaname='public' loop execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from anon, authenticated',t); end loop; end $$;

-- quem vê e quem muda
create policy ve on public.marcas for select to authenticated using (public.sou_gestor() or exists(select 1 from public.empresas e where e.marca_id=marcas.id and public.sou_da_empresa(e.id)));
create policy muda on public.marcas for update to authenticated using (public.sou_super()) with check (public.sou_super());
create policy ve on public.empresas for select to authenticated using (public.sou_gestor() or public.sou_da_empresa(id));
create policy muda on public.empresas for update to authenticated using (public.sou_super() or (public.sou_gestor() and tipo='cliente')) with check (public.sou_super() or (public.sou_gestor() and tipo='cliente'));
create policy ve on public.modulos for select to authenticated using (true);
create policy ve on public.empresa_modulos for select to authenticated using (public.sou_gestor() or public.sou_da_empresa(empresa_id));
create policy muda on public.empresa_modulos for update to authenticated using (public.sou_gestor()) with check (public.sou_gestor());
create policy ve on public.acessos for select to authenticated using (email=public.meu_email() or public.sou_gestor() or public.pode(empresa_id,'admin'));
create policy super_inclui on public.acessos for insert to authenticated with check (public.sou_super() and (empresa_id is null or public.pode(empresa_id,'admin') or email<>public.meu_email()));
create policy super_muda on public.acessos for update to authenticated using (public.sou_super()) with check (public.sou_super() and (empresa_id is null or public.pode(empresa_id,'admin') or email<>public.meu_email()));
create policy gestor_inclui on public.acessos for insert to authenticated with check (public.sou_gestor() and perfil='admin' and email<>public.meu_email() and exists(select 1 from public.empresas e where e.id=empresa_id and e.tipo='cliente'));
create policy gestor_muda on public.acessos for update to authenticated using (public.sou_gestor() and perfil='admin' and exists(select 1 from public.empresas e where e.id=empresa_id and e.tipo='cliente'))
  with check (public.sou_gestor() and perfil='admin' and email<>public.meu_email() and exists(select 1 from public.empresas e where e.id=empresa_id and e.tipo='cliente'));
create policy admin_inclui on public.acessos for insert to authenticated with check (public.pode(empresa_id,'admin') and perfil not in ('super','gestor_crm','admin'));
create policy admin_muda on public.acessos for update to authenticated using (public.pode(empresa_id,'admin') and perfil not in ('super','gestor_crm','admin')) with check (public.pode(empresa_id,'admin') and perfil not in ('super','gestor_crm','admin'));
create policy ve on public.acessos_suporte for select to authenticated using (pedido_por=public.meu_email() or public.sou_super() or public.pode(empresa_id,'admin'));

create policy ve on public.contatos for select to authenticated using (public.ve_contato(empresa_id,responsavel));
create policy inclui on public.contatos for insert to authenticated with check (public.muda_contato(empresa_id,responsavel));
create policy muda on public.contatos for update to authenticated using (public.ve_contato(empresa_id,responsavel)) with check (public.muda_contato(empresa_id,responsavel));
create policy ve on public.negocios for select to authenticated using (public.ve_contato(empresa_id,responsavel));
create policy inclui on public.negocios for insert to authenticated with check (public.muda_contato(empresa_id,responsavel) and exists(select 1 from public.contatos c where c.id=contato_id));
create policy muda on public.negocios for update to authenticated using (public.ve_contato(empresa_id,responsavel)) with check (public.muda_contato(empresa_id,responsavel));
-- os itens abaixo seguem quem enxerga o contato ou o negócio
create policy ve on public.negocio_historico for select to authenticated using (exists(select 1 from public.negocios n where n.id=negocio_id));
create policy inclui on public.negocio_historico for insert to authenticated with check (tipo='nota' and autor=public.meu_email() and exists(select 1 from public.negocios n where n.id=negocio_id and public.muda_contato(n.empresa_id,n.responsavel)));
create policy ve on public.contato_etiquetas for select to authenticated using (exists(select 1 from public.contatos c where c.id=contato_id));
create policy muda on public.contato_etiquetas for all to authenticated using (exists(select 1 from public.contatos c where c.id=contato_id and public.muda_contato(c.empresa_id,c.responsavel))) with check (exists(select 1 from public.contatos c where c.id=contato_id and public.muda_contato(c.empresa_id,c.responsavel)));
do $$ declare t text; begin foreach t in array array['negocio_etiquetas','negocio_produtos','negocio_checklist'] loop
  execute format('create policy ve on public.%I for select to authenticated using (exists(select 1 from public.negocios n where n.id=negocio_id))',t);
  execute format('create policy muda on public.%I for all to authenticated using (exists(select 1 from public.negocios n where n.id=negocio_id and public.muda_contato(n.empresa_id,n.responsavel))) with check (exists(select 1 from public.negocios n where n.id=negocio_id and public.muda_contato(n.empresa_id,n.responsavel)))',t); end loop; end $$;
create policy cuida on public.tarefas for all to authenticated using (public.pode_mod(empresa_id,'crm','admin') or (public.pode_mod(empresa_id,'crm','comercial','suporte','financeiro') and responsavel=public.meu_email())) with check (public.pode_mod(empresa_id,'crm','admin') or (public.pode_mod(empresa_id,'crm','comercial','suporte','financeiro') and responsavel=public.meu_email()));
-- configuração: a equipe lê, o administrador e a SOE Sales mudam
do $$ declare t text; begin
  foreach t in array array['campos','produtos','agendas','profissionais','servicos','canais'] loop
    execute format('create policy ve on public.%I for select to authenticated using (public.sou_equipe(empresa_id) or public.sou_gestor())',t);
    execute format('create policy cuida on public.%I for all to authenticated using (public.configura(empresa_id)) with check (public.configura(empresa_id))',t); end loop;
  foreach t in array array['etiquetas','funis','setores'] loop
    execute format('create policy ve on public.%I for select to authenticated using (empresa_id is null or public.sou_equipe(empresa_id) or public.sou_gestor())',t);
    execute format('create policy cuida on public.%I for all to authenticated using (public.configura(empresa_id)) with check (public.configura(empresa_id))',t); end loop;
  foreach t in array array['funil_etapas','funil_checklist'] loop
    execute format('create policy ve on public.%I for select to authenticated using (exists(select 1 from public.funis f where f.id=funil_id))',t);
    execute format('create policy cuida on public.%I for all to authenticated using (public.configura(public.empresa_do_funil(funil_id))) with check (public.configura(public.empresa_do_funil(funil_id)))',t); end loop; end $$;
create policy ve on public.setor_membros for select to authenticated using (public.sou_equipe(public.empresa_do_setor(setor_id)) or public.sou_gestor());
create policy cuida on public.setor_membros for all to authenticated using (public.configura(public.empresa_do_setor(setor_id))) with check (public.configura(public.empresa_do_setor(setor_id)) and public.equipe_ativa(public.empresa_do_setor(setor_id),email));
create policy ve on public.profissional_horarios for select to authenticated using (public.sou_equipe(public.empresa_do_profissional(profissional_id)) or public.sou_gestor());
create policy cuida on public.profissional_horarios for all to authenticated using (public.configura(public.empresa_do_profissional(profissional_id))) with check (public.configura(public.empresa_do_profissional(profissional_id)));
create policy ve on public.modelos_mensagem for select to authenticated using (public.sou_equipe(empresa_id) or public.sou_gestor());
create policy inclui on public.modelos_mensagem for insert to authenticated with check (public.configura(empresa_id) and situacao='rascunho');
create policy muda on public.modelos_mensagem for update to authenticated using (public.configura(empresa_id) and situacao='rascunho') with check (public.configura(empresa_id) and situacao='rascunho');
create policy ve on public.integracoes for select to authenticated using (public.configura(empresa_id));
create policy inclui on public.integracoes for insert to authenticated with check (public.configura(empresa_id) and situacao='desligada' and not tem_chave);
create policy apaga on public.integracoes for delete to authenticated using (public.configura(empresa_id));
create policy ve on public.conversas for select to authenticated using (public.ve_conversa(empresa_id,setor_id,atendente));
create policy ve on public.mensagens for select to authenticated using (exists(select 1 from public.conversas c where c.id=conversa_id));
create policy escreve on public.mensagens for insert to authenticated with check (autor=public.meu_email() and id_externo is null and ((direcao='saida' and situacao='na_fila') or (direcao='interna' and situacao='interna'))
  and exists(select 1 from public.conversas c where c.id=conversa_id and c.situacao<>'encerrada' and (c.atendente=public.meu_email() or public.pode(c.empresa_id,'admin','suporte'))));
create policy ve on public.conversa_transferencias for select to authenticated using (exists(select 1 from public.conversas c where c.id=conversa_id));
create policy ve on public.agendamentos for select to authenticated using (public.pode_mod(empresa_id,'agenda','admin','comercial','suporte','financeiro'));
create policy muda on public.agendamentos for update to authenticated using (public.pode_mod(empresa_id,'agenda','admin','comercial','suporte')) with check (public.pode_mod(empresa_id,'agenda','admin','comercial','suporte'));
create policy ve on public.auditoria for select to authenticated using (public.pode(empresa_id,'admin') or (public.sou_super() and empresa_id is null));
create policy ve on public.alunos for select to authenticated using (public.modulo_ligado(empresa_id,'aulas') and exists(select 1 from public.contatos c where c.id=contato_id));
create policy muda on public.alunos for all to authenticated using (public.modulo_ligado(empresa_id,'aulas') and exists(select 1 from public.contatos c where c.id=contato_id and public.muda_contato(c.empresa_id,c.responsavel)))
  with check (public.modulo_ligado(empresa_id,'aulas') and exists(select 1 from public.contatos c where c.id=contato_id and public.muda_contato(c.empresa_id,c.responsavel)));
create policy ve on public.instrutores for select to authenticated using (public.pode_aulas(empresa_id,'admin','comercial','suporte','financeiro') or id=public.meu_instrutor() or id in (select p.instrutor_id from public.pacotes p where p.contato_id=public.meu_contato()));
create policy inclui on public.instrutores for insert to authenticated with check (public.pode_aulas(empresa_id,'admin','comercial','suporte'));
create policy muda on public.instrutores for update to authenticated using (public.pode_aulas(empresa_id,'admin','suporte')) with check (public.pode_aulas(empresa_id,'admin','suporte'));
create policy cuida on public.instrutor_contato for all to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte')) with check (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte'));
create policy meu_contato on public.instrutor_contato for select to authenticated using (instrutor_id=public.meu_instrutor());
create policy cuida on public.instrutor_pagamento for all to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','financeiro')) with check (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','financeiro'));
create policy meu_pagamento on public.instrutor_pagamento for select to authenticated using (instrutor_id=public.meu_instrutor());
create policy cuida on public.instrutor_documentos for all to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte')) with check (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte'));
create policy meus on public.instrutor_documentos for select to authenticated using (instrutor_id=public.meu_instrutor());
create policy cuida on public.veiculos for all to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte')) with check (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte'));
create policy ve on public.veiculos for select to authenticated using (instrutor_id=public.meu_instrutor() or public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'comercial'));
create policy minha on public.disponibilidade for all to authenticated using (instrutor_id=public.meu_instrutor() or public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte')) with check (instrutor_id=public.meu_instrutor() or public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte'));
create policy ve on public.disponibilidade for select to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'comercial'));
create policy meus on public.bloqueios for all to authenticated using (instrutor_id=public.meu_instrutor()) with check (instrutor_id=public.meu_instrutor());
create policy ve on public.tabela_pacotes for select to authenticated using (public.pode_aulas(empresa_id,'comercial','suporte','financeiro'));
create policy cuida on public.tabela_pacotes for all to authenticated using (public.pode_aulas(empresa_id,'admin')) with check (public.pode_aulas(empresa_id,'admin'));
create policy ve on public.regras_repasse for select to authenticated using (public.pode_aulas(empresa_id,'admin','financeiro'));
create policy inclui on public.regras_repasse for insert to authenticated with check (public.pode_aulas(empresa_id,'admin'));
create policy ve on public.pacotes for select to authenticated using (public.pode_aulas(empresa_id,'admin','suporte','financeiro') or (public.pode_aulas(empresa_id,'comercial') and vendido_por=public.meu_email()) or contato_id=public.meu_contato());
create policy ve on public.pacote_repasse for select to authenticated using (exists(select 1 from public.pacotes p where p.id=pacote_id and public.pode_aulas(p.empresa_id,'admin','financeiro')));
create policy ve on public.aulas for select to authenticated using (instrutor_id=public.meu_instrutor() or contato_id=public.meu_contato() or public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'admin','suporte','financeiro')
  or (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'comercial') and exists(select 1 from public.pacotes p where p.id=pacote_id and p.vendido_por=public.meu_email())));
create policy ve on public.validacoes for select to authenticated using (autor=public.meu_email() or exists(select 1 from public.aulas a where a.id=aula_id and public.pode_aulas(public.empresa_do_instrutor(a.instrutor_id),'admin','suporte','financeiro')));
create policy ve on public.repasses for select to authenticated using (instrutor_id=public.meu_instrutor() or public.pode_aulas(empresa_id,'admin','financeiro'));
create policy ve on public.repasse_itens for select to authenticated using (exists(select 1 from public.repasses r where r.id=repasse_id and (r.instrutor_id=public.meu_instrutor() or public.pode_aulas(r.empresa_id,'admin','financeiro'))));
create policy cuida on public.procura_sem_instrutor for all to authenticated using (public.pode_aulas(empresa_id,'admin','comercial','suporte')) with check (public.pode_aulas(empresa_id,'admin','comercial','suporte'));

grant select,insert,update,delete on all tables in schema public to authenticated;
revoke all on public.integracao_chaves from authenticated;
revoke update on public.agendamentos, public.marcas, public.empresas, public.empresa_modulos from authenticated;
grant update (situacao, observacao) on public.agendamentos to authenticated;
grant update (nome, logo_url, cor_principal, cor_destaque, cor_texto_destaque, fonte, endereco, ativa) on public.marcas to authenticated;
grant update (nome, ativa) on public.empresas to authenticated;
grant update (ativo) on public.empresa_modulos to authenticated;
do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p where p.pronamespace='public'::regnamespace and not exists(select 1 from pg_depend d where d.objid=p.oid and d.deptype='e') loop
  execute format('revoke execute on function %s from public, anon',f); execute format('grant execute on function %s to authenticated',f); end loop; end $$;
revoke execute on function public.mover_automatico(uuid,text,text[]), public.ler_chave(uuid) from authenticated;
do $$ begin if exists(select 1 from pg_roles where rolname='service_role') then execute 'grant all on all tables in schema public to service_role'; execute 'grant execute on all functions in schema public to service_role'; end if; end $$;

-- marcas, empresas e módulos do grupo
insert into public.modulos(id,nome,descricao,ordem,pronto) values ('crm','CRM','Contatos, negócios, funis e tarefas',1,true),('conversas','Conversas','WhatsApp e outros canais, com setores e transferência',2,false),('agenda','Agenda','Profissionais, serviços e horários',3,false),
  ('followup','Follow-up','Mensagens automáticas de acompanhamento',4,false),('anuncios','Anúncios','Resultado das contas de anúncio',5,false),('aulas','Aulas','Instrutores, pacotes, aulas e repasse da Via Direta',6,true);
insert into public.setores(empresa_id,nome) values (null,'Comercial'),(null,'Financeiro'),(null,'Implantação');
insert into public.etiquetas(empresa_id,nome,grupo,cor) values (null,'Quente','Temperatura','#B3261E'),(null,'Morno','Temperatura','#9A5B00'),(null,'Frio','Temperatura','#2F6FDE');
with f as (insert into public.funis(modelo,nome,ordem) values ('venda','Venda',1),('prospeccao','Prospecção',2),('via_direta','Via Direta',3) returning id,modelo)
insert into public.funil_etapas(funil_id,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios) select f.id,x.chave,x.nome,x.ordem,x.tipo,x.chance::int,x.exige_data,x.automatica,x.avisa from f join (values
  ('venda','novo','Novo lead',1,'aberta',null::int,false,false,false),('venda','sem_resposta','Nunca respondeu',2,'aberta',null::int,false,false,false),('venda','contato','Contato e qualificação',3,'aberta',null::int,false,false,false),
  ('venda','diagnostico','Diagnóstico agendado',4,'aberta',null::int,false,false,true),('venda','proposta_agendar','Proposta a agendar',5,'aberta',null::int,false,false,false),('venda','proposta_agendada','Proposta agendada',6,'aberta',null::int,false,false,false),
  ('venda','decisao','Em decisão',7,'aberta',null::int,false,false,false),('venda','aceite','Aceite e dados',8,'aberta',null::int,false,false,false),('venda','contrato','Contrato',9,'aberta',null::int,false,false,false),('venda','retomar','Retomar no futuro',10,'aberta',null::int,true,false,false),
  ('venda','ganho','Venda finalizada',11,'ganho',null::int,false,false,true),('venda','perdido','Venda perdida',12,'perdido',null::int,false,false,false),
  ('prospeccao','novo','A contatar',1,'aberta',null,false,false,false),('prospeccao','sem_resposta','Nunca respondeu',2,'aberta',null,false,false,false),('prospeccao','contato','Em contato',3,'aberta',null,false,false,false),('prospeccao','retomar','Retomar no futuro',4,'aberta',null,true,false,false),
  ('prospeccao','ganho','Qualificado',5,'ganho',null,false,false,false),('prospeccao','perdido','Sem interesse',6,'perdido',null,false,false,false),
  ('via_direta','novo','Novo',1,'aberta',null,false,false,false),('via_direta','atendimento','Em atendimento',2,'aberta',null,false,false,false),('via_direta','proposta','Proposta',3,'aberta',null,false,false,false),('via_direta','aguardando_pagamento','Aguardando pagamento',4,'aberta',null,false,true,false),
  ('via_direta','pago','Pago',5,'ganho',null,false,true,true),('via_direta','em_aulas','Em aulas',6,'ganho',null,false,true,false),('via_direta','concluido','Concluído',7,'ganho',null,false,false,false),('via_direta','nova_categoria','Nova categoria',8,'ganho',null,false,false,false),('via_direta','perdido','Perdido',9,'perdido',null,false,false,false)
) x(modelo,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa) on x.modelo=f.modelo;
insert into public.marcas(id,nome,gerencia_crm,cor_principal,cor_destaque,cor_texto_destaque) values ('via-direta','Via Direta',false,'#101c32','#59e1ce','#101c32'),('soe','SOE',false,'#111111','#c1e700','#111111'),('soe-sales','SOE Sales',true,'#1a32f0','#1a32f0','#ffffff'),('studio-ufo','Studio UFO',false,'#111111','#111111','#ffffff'),('viagemads','ViagemAds',false,'#031f41','#ff6f00','#031f41');
insert into public.empresas(id,marca_id,nome,tipo) select id,id,nome,'propria' from public.marcas;
update public.empresa_modulos set ativo=true where modulo_id='crm' or (modulo_id='aulas' and empresa_id='via-direta');
do $$ begin
  insert into public.funis(empresa_id,modelo,nome,ordem,recusa_repetido,valor_por_produtos) select x.id,m.modelo,m.nome,m.ordem,m.recusa_repetido,m.valor_por_produtos from public.empresas x join public.funis m on m.empresa_id is null
    and ((x.id='via-direta' and m.modelo='via_direta') or (x.id<>'via-direta' and m.modelo in ('venda','prospeccao')));
  insert into public.funil_etapas(funil_id,chave,nome,ordem,tipo,chance,exige_data,automatica,avisa_anuncios) select n.id,t.chave,t.nome,t.ordem,t.tipo,t.chance,t.exige_data,t.automatica,t.avisa_anuncios
    from public.funis n join public.funis m on m.empresa_id is null and m.modelo=n.modelo join public.funil_etapas t on t.funil_id=m.id where n.empresa_id is not null; end $$;
insert into public.tabela_pacotes(nome,aulas,preco) values ('Essencial',2,220),('Mais pedido',5,500),('Completo',10,900);
insert into public.regras_repasse(percentual_instrutor) values (75);
