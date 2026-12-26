# Cargos e setores: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cada pessoa entra e vê o painel da função dela, só nas empresas e setores em que foi cadastrada.

**Architecture:** cinco cargos novos no tipo `perfil` e uma coluna `setores` em `acessos`, usada só por supervisor e
consultor. `public.pode()` decide no banco e `montarAcesso()` espelha na tela. CS e consultor recebem dados por
função do banco, nunca as tabelas de contatos e vendas.

**Tech Stack:** Postgres (RLS), React, TanStack Router e Query, Supabase, Vitest. Nenhuma dependência nova.

**Spec:** [desenho aprovado em 26/12/2026](../specs/2026-12-25-cargos-e-setores-design.md)

## Global Constraints

- Ramo `cargos-e-setores`, a partir de `inicio-por-cargo`, em worktree própria. Sem commit no `main`, sem push.
- Telas, menu, rotas e testes de tela: Antigravity. Dados, regras, banco, demonstração e documentos: Claude Code.
- Nada roda no Supabase sem um novo sim do Neto. Não ler nem mostrar `.env`.
- Arquivo de `banco/` que já rodou não muda: tudo entra em `12`, `13` e `14`.
- Perfis novos: `socio`, `supervisor`, `cs`, `social_media`, `treinador`. Setores: `comercial`, `marketing`, `sucesso`,
  `treinamento`, `atendimento`. Supervisor aceita os quatro últimos; consultor, os dois primeiros.
- Nomes na tela: Sócio, Supervisor de setor, Sucesso do cliente (CS), Social media, Treinador comercial. `suporte` vira "Suporte".
- Número sem dado real mostra exatamente "Ainda não ligado". Datas só por `src/lib/formato.ts`.
- Testes: `node <raiz>/node_modules/vitest/vitest.mjs run <arquivo>`, nunca `npx`.

## Review Focus

1. Financeiro de empresa **cliente** não ganha nada com a mudança (tarefas 1 e 2).
2. Diretor tenta se dar outro cargo, ou trocar o e-mail de um acesso para o dele (tarefa 1).
3. Supervisor com pessoa de dois cargos no setor: a tarefa dela não aparece para ele, nem no número, nem na lista (tarefas 1 e 3).
4. CS com tarefa ligada a cliente: o nome aparece, mesmo sem poder ler `contatos` (tarefa 3).
5. Banco ainda sem a coluna `setores`: a tela abre como hoje, sem erro (tarefa 2).

---

### Tarefa 1: banco (banco)

**Files:** Create `banco/12-cargos-de-setor.sql`, `banco/13-regras-dos-setores.sql`, `banco/14-setores-ficticios.sql`;
Modify `banco/README.md`, `banco/conferir.mjs`, `src/integrations/supabase/types.ts`

**Produces:**

```
acessos.setores text[] not null default '{}'
minhas_empresas()                    -- as colunas de hoje + setores text[]
equipe_do_setor(p_empresa text)      -> (email text, setor text)
clientes_da_empresa(p_empresa text)  -> (id uuid, nome text, telefone text, email text, cidade text,
                                         primeira_compra timestamptz, ultimo_contato timestamptz)
totais_da_empresa(...)               -- mesma assinatura
```

- [ ] **Passo 1: ensaio que falha.** Fora do projeto, copiar o ensaio PGlite da entrega anterior e somar os casos da
  tabela "O que o ensaio prova", com contas do `14`. Rodar com `01` a `11` → falha: `12` não existe.
- [ ] **Passo 2:** `12`: cinco `alter type public.perfil add value if not exists`, e só isso (como o `07`, roda sozinho).
- [ ] **Passo 3:** `13`, nesta ordem:

```sql
alter table public.acessos add column setores text[] not null default '{}',
  add constraint setores_do_cargo check (case perfil
    when 'supervisor' then cardinality(setores)>0 and setores <@ array['atendimento','sucesso','marketing','treinamento']
    when 'consultor' then setores <@ array['comercial','marketing']
    else setores='{}' end);
-- Que cargos cada setor supervisiona. Estrategista fica fora: ele vê totais de vendas.
create function public.cargos_dos(p_setores text[]) returns public.perfil[] language sql immutable set search_path='' as $$
  select coalesce(array_agg(c::public.perfil),'{}') from (values ('atendimento','suporte'),('sucesso','cs'),('marketing','trafego'),
    ('marketing','social_media'),('treinamento','treinador')) v(s,c) where s=any(p_setores) $$;
```

  `pode()`: a versão do `08`, com duas opções a mais dentro do `a.empresa_id=p_empresa and (...)`:

```sql
or (e.tipo='propria' and a.perfil in ('socio','financeiro') and 'admin'=any(p_perfis))
or (e.tipo='propria' and a.perfil='supervisor' and public.cargos_dos(a.setores) && p_perfis)
```

- [ ] **Passo 4:** acessos.
  - `tg_acesso()`: manter a regra de hoje e recusar os cinco perfis novos quando a empresa não for `propria`, com
    "Este cargo é só das empresas do grupo".
  - Recriar `admin_inclui` e `admin_muda`. A mesma condição vale no `using` (linha antiga) e no `with check` (linha nova):

```sql
public.pode(empresa_id,'admin') and email<>public.meu_email() and perfil not in ('super','gestor_crm','admin','socio')
and (perfil<>'financeiro' or exists(select 1 from public.empresas e where e.id=empresa_id and e.tipo='cliente'))
```

  - As políticas do `super` e do `gestor_crm` não mudam.
  - `equipe_ativa()`: somar `socio` e o supervisor com `atendimento`, que também atendem conversas.
  - `minhas_empresas()`: `drop` e `create` com `setores` no fim; refazer `revoke` de `public, anon` e `grant` para `authenticated`.
- [ ] **Passo 5:** tarefas e reuniões, com as funções `security definer` abaixo.
  - `supervisiona(p_empresa, p_email)`: sou supervisor ativo ali; a pessoa tem ao menos um acesso ativo na empresa; e
    **todos** os acessos ativos dela ali são de `cargos_dos(meus setores)` ou supervisor com `setores <@ meus`. Quem tem
    `super` ou `gestor_crm` nunca é supervisionado.
  - `e_cliente(p_empresa, p_contato)`: tem pacote `pago` (empresa com `aulas`) ou negócio `ganho` fora do funil
    `prospeccao` (as outras). É a conta de Venda do Início.
  - Uma política `setor_cuida` em `tarefas` e outra em `reunioes`, `for all`, igual no `using` e no `with check`:
    empresa com `crm`; (`responsavel` sou eu e `pode(empresa,'cs','social_media','trafego','treinador')`) ou
    `supervisiona(empresa, responsavel)`; e o contato é nulo, ou `pode(empresa,'suporte')`, ou (`pode(empresa,'cs')` e `e_cliente`). Em `tarefas`, `negocio_id` é nulo
    ou `pode(empresa,'suporte')`: sem isso, o supervisor de Atendimento não veria as tarefas do suporte ligadas a leads.
- [ ] **Passo 6:** funções de leitura, todas `security definer`, sem acesso de `public` e `anon`.
  - `equipe_do_setor`: para quem pode `admin`, uma linha por pessoa e setor da empresa; para supervisor, ele mesmo e
    quem ele supervisiona, só nos setores dele; para os outros, vazio. Gestor comercial e executivo comercial contam como
    `comercial`; estrategista, como `comercial` e `marketing`; supervisor, como os setores dele.
  - `clientes_da_empresa`: exige `pode_mod(empresa,'crm','cs','admin')`, senão "Sem permissão". `ultimo_contato` é o
    maior entre anotação (`tipo='nota'`), tarefa feita, reunião realizada e a primeira compra: quem comprou ontem não está sem contato.
  - `totais_da_empresa`: `trafego` passa a aceitar também `social_media`. Consultor com `comercial` recebe os grupos de hoje menos
    `origem`, com o valor de `vendas` nulo; com `marketing`, recebe `leads` e `origem`. Para consultor, origem com menos de
    cinco contatos vira "Outras"; para os demais continua "mais de um". Estrategista não muda.
- [ ] **Passo 7:** `14`, no formato do `09`, na `via-direta`: `socio`, `cs`, `social_media`, `treinador`,
  `supervisor` (setores `sucesso` e `treinamento`), `parceiro` (consultor com `comercial`, 30 dias) e `dois_cargos`
  (`cs` + `comercial`); e `financeiro.cliente`, `financeiro` na empresa cliente pronta do `11`. Mais uma tarefa de `cs`,
  uma de `treinador`, uma de `dois_cargos`, uma de `admin` e uma de `suporte` ligada a um lead.
- [ ] **Passo 8:** rodar o ensaio com `01` a `14` → todos os casos passam.

**O que o ensaio prova** (Via Direta, salvo indicação):

| Quem | Confere |
| --- | --- |
| `socio`, `financeiro` | leem os mesmos totais de linhas que `admin` em `contatos`, `pacotes`, `repasses` e `acessos`; zero em `soe` |
| `socio`, `financeiro`, `admin` | cadastram `cs`; são recusados ao cadastrar ou mudar `admin`, `socio`, `financeiro` e `gestor_crm` |
| `admin` | é recusado ao cadastrar o próprio e-mail e ao trocar o e-mail de um acesso para o próprio |
| `financeiro.cliente` | não lê `acessos` de outros nem cadastra ninguém |
| `diretor.cliente` | cadastra `financeiro` na empresa dele; é recusado com `cs` e `socio` |
| `cs` | zero em `contatos`, `negocios`, `pacotes`; `clientes_da_empresa` só com quem pagou; cria tarefa para cliente; é recusado com lead |
| `supervisor` | vê as tarefas de `cs` e `treinador`; não vê as de `dois_cargos` nem `admin`; não passa tarefa para `admin`; não lê `soe` |
| `supervisor` com `setores` trocado para `atendimento` | vê a tarefa de `suporte` ligada a um lead; deixa de ver a de `cs` |
| `social_media`, `treinador` | só as próprias tarefas; recusados com contato; `clientes_da_empresa` recusa |
| `parceiro` | `vendas` com valor nulo; sem grupo `origem`; zero em `contatos`; depois do prazo, "Sem permissão" |
| `consultor` | sem setores, "Sem permissão" nos totais, como hoje |
| `gestor_comercial`, `estrategista`, `trafego`, `suporte`, `gestor_crm` | os mesmos resultados de antes do `13` nas tabelas de vendas e nos totais |

- [ ] **Passo 9:** passar os casos da tabela para `banco/conferir.mjs`, desfazendo o que gravar. Só conferir com
  `node --check`: rodar é na tarefa 6.
- [ ] **Passo 10:** em `types.ts`, somar os cinco perfis nos dois lugares, `setores` em `acessos` (opcional em
  Insert e Update) e no retorno de `minhas_empresas`. Na tarefa 6 o arquivo é gerado de novo. README com as três linhas.
- [ ] **Passo 11:** commit "Banco: cargos de setor, direção e CS sem valores"

### Tarefa 2: acesso e regras do Início (backend)

**Files:** Modify `src/lib/acesso.tsx`, `src/lib/rotulos.ts`, `src/modulos/base/regras/inicio.ts`,
`src/modulos/crm/regras/menu.ts`; Test `src/test/cargos.test.ts`, `src/modulos/base/testes/inicio.test.ts`

**Consumes:** `setores` em `minhas_empresas` (tarefa 1).

**Produces:**

```ts
// acesso.tsx
export type Setor = "comercial" | "marketing" | "sucesso" | "treinamento" | "atendimento";
export const CARGOS_DO_SETOR: Partial<Record<Setor, Perfil[]>>;          // igual a cargos_dos()
export const SETORES_DE: Partial<Record<Perfil, Setor[]>>;               // só supervisor e consultor: o que dá para escolher
export const GRUPOS_DE_CARGO: { nome: string; perfis: Perfil[] }[];      // Direção, Setor, Operação, Parceiro, Via Direta
export function podeLiberar(a: Acesso, empresa: string | null, perfil: Perfil, email: string): boolean;
// Acesso ganha:
setores: (empresa: string, perfil: Perfil) => Setor[];
// rotulos.ts
export const ROTULO_SETOR: Record<string, string>;
// regras/inicio.ts: Depto ganha "sucesso" e "treinamento"
export function deptosEmOrdem(a: Acesso): Depto[];
export function semDinheiro(empresa: string, a: Acesso): boolean;        // consultor sem outro cargo que veja valores
export interface ClienteDoCs { id: string; nome: string; primeira_compra: string; ultimo_contato: string; empresa: string }
export function semContato(c: ClienteDoCs, agora: Date): boolean;        // 30 dias ou mais
// menu.ts
export function telasDaVia(a: Acesso): ReturnType<typeof telasDa>;
```

Decisões: ordem dos departamentos: Comercial, Marketing e tráfego, Sucesso do cliente, Treinamento, Financeiro, Operação,
Atendimento, Implantação. `deptosEmOrdem` põe Financeiro em primeiro para quem é `financeiro` e não é `admin` nem `super`.
Supervisor de `atendimento` vê Atendimento e Operação. `soTotais` passa a valer também para `social_media`, supervisor de
`marketing` e consultor. `CARGOS_EM_PREPARACAO` fica com `estrategista` e `consultor`. Instrutor e aluno formam o grupo "Via Direta".

Telas: Tarefas e Agenda somam `cs`, `social_media`, `trafego`, `treinador`; tela nova `clientes`, "Clientes", para `cs` e
`admin`. Supervisor entra por `pode()`. `telasDaVia` devolve Clientes, Agenda da equipe e Tarefas para esses cargos e
`admin`; vendedor e suporte continuam com o menu de hoje.

- [ ] **Passo 1: testes que falham:**

| Teste | Confere |
| --- | --- |
| `sócio e financeiro podem o que o diretor pode, só no grupo` | `pode(e,"admin")` true em `propria`; `financeiro` em `cliente` → false |
| `supervisor pode só os cargos dos setores dele` | setores `["sucesso"]`: `cs` true, `suporte`, `treinador`, `comercial`, `admin` false |
| `supervisor de marketing não vira estrategista` | `pode(e,"estrategista")` false |
| `sem a coluna setores nada quebra` | linha sem `setores` → `setores()` = `[]` e `pode` sem erro |
| `só o diretor do grupo libera a direção e o implantador` | `podeLiberar` por cargo; próprio e-mail → false para diretor, true para `super` |
| `cada cargo vê os departamentos do desenho` | os quinze cargos da tabela do desenho, um a um |
| `financeiro abre com o departamento dele primeiro` | `financeiro` → `"financeiro"` em `[0]`; `financeiro` + `admin` → `"comercial"` |
| `consultor vê só o que foi escolhido` | `[]` → nenhum; `["marketing"]` → `["marketing"]` |
| `cliente fica sem contato com 30 dias` | 30 dias → true; 29 dias e 23 horas → false |
| `menu de cada cargo novo` | `cs` → clientes, agenda, tarefas; `treinador` → agenda, tarefas; `consultor` → nada |
| `todo perfil do banco tem nome e grupo` | os 17 perfis em `ROTULO_PERFIL` e em exatamente um grupo |

- [ ] **Passo 2:** rodar os dois arquivos → falham
- [ ] **Passo 3:** escrever. Ajustar os testes antigos que dizem que `trafego` não abre tela e que `financeiro` só vê Financeiro.
- [ ] **Passo 4:** rodar os dois → passam. Suíte completa: as falhas de tela que sobrarem são das tarefas 4 e 5; anotar quais.
- [ ] **Passo 5:** commit "Acesso: direção, supervisor e cargos novos"

### Tarefa 3: dados do Início, clientes e tarefas (backend)

**Files:** Modify `src/modulos/base/dados/inicio.ts`, `src/modulos/crm/dados/agenda.ts`, `src/modulos/crm/dados/empresa.ts`,
`src/demonstracao/banco.ts`; Test `src/modulos/base/testes/inicio-dados.test.ts`, `src/modulos/crm/testes/setores.test.ts` (novo)

**Consumes:** as funções da tarefa 1 e as regras da tarefa 2.

**Produces:**

```ts
// empresa.ts
export interface Cliente { id: string; nome: string; telefone: string | null; email: string | null; cidade: string | null; primeira_compra: string; ultimo_contato: string }
export function useClientesDa(empresa: string, ligado?: boolean): UseQueryResult<Cliente[]>;
/** Quem a pessoa pode ligar a uma tarefa. null = o cargo não liga a ninguém: o campo some. */
export function useEscolhaDeContato(empresa: string): { id: string; nome: string }[] | null;
// agenda.ts: useAgendaDa mantém o formato; veTodos também é true para supervisor
```

- [ ] **Passo 1: testes que falham:**

| Teste | Confere |
| --- | --- |
| `cs vê clientes novos, sem contato, reuniões e tarefas` | 3 clientes, 1 comprou no período, 1 há 40 dias sem contato → "1" e "1"; `lidas` sem `contatos`, `negocios`, `pacotes` |
| `lista de clientes não traz valor` | nenhum item contém "R$" |
| `operação conta só o que é dela` | `treinador` com 2 tarefas próprias e 1 de outra pessoa → "2" |
| `supervisor e direção contam o setor` | `equipe_do_setor` com 2 pessoas de `treinamento` e 1 de `sucesso` → Treinamento soma só as 2 |
| `consultor não vê faturamento` | sem o número `faturamento` nem a barra "Faturamento por empresa" |
| `estrategista e consultor não veem tarefas em Marketing` | sem o número `tarefas` |
| `entrada e treinamentos ainda não ligados` | `valor` null em `entrada` e `treinos` |
| `mais de mil clientes entram na conta` | 1.200 linhas → "1200" (ler com `lerTudo`) |
| `nome do cliente aparece na tarefa do cs` | tarefa com `contato` null e `contato_id` de cliente → nome vindo de `clientes_da_empresa` |

- [ ] **Passo 2:** rodar → falham
- [ ] **Passo 3:** escrever. Ids: `clientes_novos`, `sem_contato`, `reunioes`, `tarefas`, `entrada`, `treinos`. Reuniões contam as do
  período até agora, como no Comercial; tarefas, `feita_em` nulo. Notas de `entrada` e `treinos`: "depende da entrada do cliente".
  CRM desligado na empresa conta como "ainda não ligada", como nos outros departamentos.
- [ ] **Passo 4:** demonstração: `?perfil=` aceita os cinco novos (supervisor com `sucesso` e `treinamento`; consultor com
  `comercial`); `clientes_da_empresa`, `equipe_do_setor` e o corte do consultor espelham o `13`; uma pessoa e uma tarefa por cargo novo.
- [ ] **Passo 5:** rodar → passam. Commit "Início e CRM: dados dos cargos de setor"

### Tarefa 4: telas (frontend, pelo Antigravity)

**Files:** Modify `src/modulos/base/telas/acessos.tsx`, `src/modulos/base/telas/inicio.tsx`,
`src/modulos/crm/telas/empresa/tarefas.tsx`, `src/modulos/crm/telas/empresa/compromisso.tsx`; Create
`src/modulos/crm/telas/empresa/clientes.tsx`; Test `acessos-tela.test.tsx`, `inicio-tela.test.tsx`,
`src/modulos/crm/testes/clientes-tela.test.tsx`

**Consumes:** `GRUPOS_DE_CARGO`, `SETORES_DE`, `podeLiberar`, `ROTULO_SETOR`, `deptosEmOrdem`, `useClientesDa`, `useEscolhaDeContato`.

**Produces:** `export function Clientes({ empresa }: { empresa: string })`.

- [ ] **Passo 1: testes que falham:**
  - `"cargos aparecem em grupos e o diretor não vê os da direção"`
  - `"supervisor só é liberado com setor"`: Liberar desligado sem setor; com dois, grava `setores: ["sucesso","treinamento"]` em todas as empresas marcadas.
  - `"consultor pode ficar sem departamento e grava os escolhidos"`
  - `"outros cargos gravam setores vazio"`
  - `"quem pode liberar muda os setores depois"`: botão "Mudar setores" na linha do supervisor e do consultor; `update` só de `setores`.
  - `"sem botão de mudar em quem é da direção nem no próprio e-mail"`
  - `"financeiro vê o departamento dele primeiro"`
  - `"clientes mostra contato e compra, sem valor nem botão de editar"`
  - `"treinador cria tarefa sem o campo Contato"`
- [ ] **Passo 2:** rodar → falham
- [ ] **Passo 3:** Acessos com o rascunho da seção "Cadastro" do desenho; os setores aparecem ao lado do cargo na lista. Clientes:
  busca por nome, telefone ou cidade, e as colunas nome, e-mail, telefone, cidade, "Primeira compra" e "Último contato".
  Tarefas mostra o responsável quando ele não é a própria pessoa.
- [ ] **Passo 4:** rodar → passam. Commit "Telas: setores no cadastro, clientes do CS e Início por cargo"

### Tarefa 5: menu e caminhos (navegação, pelo Antigravity)

**Files:** Modify `src/components/app-sidebar.tsx`, `src/routes/_authenticated/marca/$marcaId/route.tsx`,
`src/routes/_authenticated/marca/$marcaId/$tela.tsx`, `src/routes/_authenticated/marca/$marcaId/index.tsx`,
`src/modulos/aulas/telas/painel.tsx`; Test `src/test/app-routing.test.tsx`; Modify `docs/ROTA.md` (estrutura)

**Consumes:** `telasDaVia`, `Clientes`.

- [ ] **Passo 1: testes que falham:**
  - `"cs entra na Via Direta e cai em Clientes"`: hoje `/marca/via-direta/*` volta para `/painel`.
  - `"vendedor em /marca/via-direta/pipeline continua indo para o painel"`
  - `"treinador não abre /marca/soe/clientes"`
  - `"sócio e financeiro veem Acessos no menu"`
  - `"consultor na Via Direta vê o aviso de acesso liberado"`
- [ ] **Passo 2:** rodar → falham
- [ ] **Passo 3:** na Via Direta, só as telas de `telasDaVia` abrem por `/marca/via-direta/`; o resto volta ao painel. `/painel`
  manda quem só tem esses cargos para a primeira tela dele. Somar os itens ao menu da Via Direta. Registrar `clientes` em `$tela.tsx`.
- [ ] **Passo 4:** atualizar "Acessos e caminhos" em `docs/ROTA.md`. Suíte completa → tudo passa. Commit "Menu: caminhos dos cargos de setor"

### Tarefa 6: prova, revisão e banco de teste

- [ ] Suíte, `tsc`, build e lint dos arquivos mudados. Ensaio `01` a `14` de novo.
- [ ] Demonstração com os cinco cargos novos, financeiro e consultor, em computador e celular (375 px): departamentos certos,
  nenhum erro no console, nenhuma rolagem lateral.
- [ ] `rota-seguranca` confere `13` e o espelho na tela; `rota-revisor` confere contra o desenho. Corrigir o que for grave, com teste.
- [ ] `docs/MANUAL.md` e `docs/PENDENCIAS.md`: cargos, cadastro por setor e "conferir com o Neto a lista de Financeiro antes de contas reais". Commit.
- [ ] **Só com o sim do Neto:** rodar `12`, depois `13`, depois `14` no Supabase de teste, um por vez; `node banco/conferir.mjs` →
  "Tudo certo."; avisos de segurança do Supabase; gerar `types.ts` de novo. Commit.

## Fica para depois

Entrada do cliente (próximo desenho), conversas para o CS, outros departamentos para o consultor e criar cargos pela tela.
O gestor comercial continua vendo as tarefas da empresa inteira, como hoje, o que inclui as dos setores novos.
