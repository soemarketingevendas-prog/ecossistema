# Página inicial com números por cargo: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** cada pessoa da equipe entra em `/inicio` e vê os números do cargo dela, com a lista por trás de cada um.

**Architecture:** regras puras decidem departamentos e contas; uma camada de dados lê as tabelas sob RLS;
a tela só mostra. Tráfego e estrategista recebem totais de uma função do banco, nunca linhas de cliente.

**Tech Stack:** React, TanStack Router e Query, Supabase, Tailwind, Vitest. Nenhuma dependência nova.

**Spec:** [desenho](../specs/2026-12-25-pagina-inicial-design.md)

## Global Constraints

- Ramo `pagina-inicial`, em worktree própria, a partir de `cargos-e-acessos`. Sem commit no `main`, sem push.
- Telas, menu e testes de tela: Antigravity. Dados, regras, banco e documentos: Claude Code.
- Nada roda no Supabase sem um novo sim do Neto. Não ler nem mostrar `.env`.
- Datas só por `src/lib/formato.ts`; dinheiro por `fmtReais`; cargos por `ROTULO_PERFIL`.
- Número sem dado real mostra exatamente "Ainda não ligado".
- As contas são as da tabela "A conta de cada número" do desenho.

## Review Focus

1. Pessoa com cargos diferentes em duas empresas: cada departamento soma só as empresas em que o cargo o libera (tarefa 1).
2. Mais de 1000 negócios: o número não pode parar em 1000 (tarefa 2).
3. Uma consulta falha: aquele departamento mostra o erro e os outros continuam (tarefa 4).
4. Período sem nenhum lead: conversão mostra "—", não "NaN%" nem erro (tarefa 1).
5. Estrategista: nenhum nome, telefone, e-mail ou responsável chega ao navegador (tarefas 2 e 3).

---

### Tarefa 1: Regras (Claude Code)

**Files:** Create `src/modulos/base/regras/inicio.ts`; Test `src/modulos/base/testes/inicio.test.ts`

**Produces:**

```ts
export type Depto = "comercial" | "marketing" | "financeiro" | "operacao" | "atendimento" | "implantacao";
export const NOME_DEPTO: Record<Depto, string>;
export interface Item { titulo: string; detalhe: string; quando: string }
/** valor null = "Ainda não ligado"; itens null = a pessoa vê só o total. */
export interface Numero { id: string; nome: string; valor: string | null; nota: string; itens: Item[] | null }
export interface Barra { nome: string; total: number; texto: string }
export interface Lead { id: string; nome: string; criado_em: string; situacao: string; responsavel: string | null; origem: string | null; etapa: string; ordem: number; etapa_desde: string; ultimo_registro: string | null; proximo_contato: string | null; empresa: string }
export interface Venda { negocio_id: string; nome: string; valor: number; em: string; empresa: string }
export interface Reuniao { titulo: string; inicio: string; responsavel: string }
export interface Totais { leads: number; vendas: number; faturamento: number; compraram: number; parados: number; reunioes: number; origens: Barra[]; etapas: Barra[] }
export interface ClienteNovo { id: string; nome: string; passos: { nome: string; feito: boolean }[] }

export function periodo(dias: number, agora: Date): { de: Date; ate: Date; antes: Date };
export function deptosNa(empresa: string, a: Acesso): Depto[];
export function empresasDo(depto: Depto, a: Acesso, escolhida: string | null): Empresa[];
export function soTotais(empresa: string, a: Acesso): boolean;
export function soMeus(empresas: Empresa[], a: Acesso): boolean;
export function parado(l: Lead, agora: Date): boolean;
export function somar(leads: Lead[], vendas: Venda[], reunioes: Reuniao[], de: Date, ate: Date): Totais;
export function juntar(t: Totais[]): Totais;
export function comparar(agora: number, antes: number): string;
export function passosDe(c: { modulos: boolean; funil: boolean; diretor: boolean; equipe: boolean; whatsapp: boolean }): ClienteNovo["passos"];
```

`deptosNa` usa só `perfis(empresa)` e `tipo === "propria"`; `gestor_crm` e `super` ganham `implantacao`,
que não depende de empresa escolhida. Quem tem `trafego` ou `estrategista` e também um cargo que lê as
linhas na mesma empresa usa as linhas: `soTotais` devolve `false`.

- [ ] **Passo 1: testes que falham**, com estes nomes e valores:

| Teste | Confere |
| --- | --- |
| `cada cargo vê os departamentos do desenho` | os dez cargos, um a um, contra a tabela do desenho |
| `cargos diferentes em duas empresas não se misturam` | `comercial` na SOE e `financeiro` na SOE Sales: `empresasDo("comercial")` = SOE, `empresasDo("financeiro")` = SOE Sales |
| `empresa cliente não entra na página do grupo` | `admin` numa empresa `cliente` → `[]` |
| `período de 7 dias começa à meia-noite de São Paulo` | agora `2026-12-25T02:00:00Z` → `de` = `2026-12-18T03:00:00.000Z`, `antes` = `2026-12-11T03:00:00.000Z` |
| `parado conta de 5 dias em diante` | último registro há 5 dias → `true`; há 4 dias e 23 horas → `false` |
| `próximo contato marcado para a frente não é parado` | registro há 10 dias, contato amanhã → `false`; contato ontem → `true` |
| `ganho e perdido nunca são parados` | `false` nos dois |
| `conversão olha os leads do período, não as vendas` | 2 leads no período, 1 comprou, mais 3 vendas de leads antigos → `compraram` 1, `vendas` 4 |
| `juntar soma empresas e as origens de mesmo nome` | "Indicação" 2 + 3 → 5 |
| `comparar explica a diferença` | `(12,10)` → "+20% que no período anterior"; `(5,0)` → "sem comparação com o período anterior"; `(5,5)` → "igual ao período anterior" |
| `cliente só fica pronto com os cinco passos` | quatro feitos → um passo com `feito: false` |

- [ ] **Passo 2:** `node <raiz>/node_modules/vitest/vitest.mjs run src/modulos/base/testes/inicio.test.ts` → falha: módulo não existe
- [ ] **Passo 3:** escrever `inicio.ts`
- [ ] **Passo 4:** mesmo comando → 11 passam
- [ ] **Passo 5:** commit "Início: regras dos números por cargo"

### Tarefa 2: Totais no banco (Claude Code)

**Files:** Create `banco/10-totais.sql`, `banco/11-implantacao-ficticia.sql`; Modify `banco/README.md`,
`banco/conferir.mjs`, `src/integrations/supabase/types.ts`

**Produces:** `totais_da_empresa(p_empresa text, p_de timestamptz, p_ate timestamptz)` → linhas
`(grupo text, nome text, total bigint, valor numeric)`.

- [ ] **Passo 1:** `10-totais.sql`, exatamente:

```sql
-- Totais para tráfego e estrategista: contam sem mostrar nome, telefone, e-mail nem responsável.
-- Para desfazer: drop function public.totais_da_empresa(text, timestamptz, timestamptz);
create function public.totais_da_empresa(p_empresa text, p_de timestamptz, p_ate timestamptz)
returns table(grupo text, nome text, total bigint, valor numeric) language plpgsql stable security definer set search_path='' as $$
declare tudo boolean := public.pode_mod(p_empresa,'crm','estrategista'); begin
  if (tudo or public.pode_mod(p_empresa,'crm','trafego')) is not true then raise exception 'Sem permissão'; end if;
  if p_de is null or p_ate is null or p_ate<=p_de then raise exception 'Informe o período'; end if;
  return query with l as (
    select n.id, n.situacao, n.criado_em, n.proximo_contato, coalesce(nullif(trim(c.origem),''),'Sem origem') origem, e.nome etapa, e.ordem,
      greatest(n.criado_em, n.etapa_desde, (select max(h.criado_em) from public.negocio_historico h where h.negocio_id=n.id)) ultimo
    from public.negocios n join public.contatos c on c.id=n.contato_id join public.funil_etapas e on e.id=n.etapa_id where n.empresa_id=p_empresa
  ), v as (
    select p.negocio_id, p.preco_total preco, p.pago_em em from public.pacotes p where p.empresa_id=p_empresa and p.status='pago' and public.modulo_ligado(p_empresa,'aulas')
    union all select n.id, n.valor, n.fechado_em from public.negocios n where n.empresa_id=p_empresa and n.situacao='ganho' and not public.modulo_ligado(p_empresa,'aulas')
  ), novos as (select * from l where l.criado_em>=p_de and l.criado_em<p_ate), r as (
    select 'leads' g, '' n, count(*) t, null::numeric s from novos
    union all select 'origem', novos.origem, count(*), null from novos group by novos.origem
    union all select 'etapa', novos.etapa, count(*), min(novos.ordem) from novos group by novos.etapa
    union all select 'compraram', '', count(*), null from novos where exists(select 1 from v where v.negocio_id=novos.id)
    union all select 'vendas', '', count(*), coalesce(sum(v.preco),0) from v where v.em>=p_de and v.em<p_ate
    union all select 'parados', '', count(*), null from l where l.situacao='aberto' and l.ultimo<=now()-interval '5 days' and (l.proximo_contato is null or l.proximo_contato<=now())
    union all select 'reunioes', '', count(*), null from public.reunioes u where u.empresa_id=p_empresa and u.inicio>=p_de and u.inicio<p_ate
  ) select r.g, r.n, r.t, r.s from r where tudo or r.g in ('leads','origem'); end $$;
revoke all on function public.totais_da_empresa(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.totais_da_empresa(text, timestamptz, timestamptz) to authenticated;
```

- [ ] **Passo 2:** `11-implantacao-ficticia.sql`, só para teste: `gestor_crm@teste.example` com `perfil='gestor_crm'` e
  `empresa_id` nulo (senha copiada como no `09`); duas empresas `cliente` da marca `soe-sales`:
  "Auto Escola Exemplo" com os cinco passos e "CFC Modelo" só com módulo e funil; um pedido em
  `acessos_suporte` para a "CFC Modelo", sem liberação.
- [ ] **Passo 3: ensaio** no Postgres descartável (o mesmo da entrega 1, fora do projeto), com 01 a 11 na ordem. Esperado:

| Quem chama | Resultado |
| --- | --- |
| estrategista, na própria empresa; diretor do grupo | todos os grupos |
| tráfego, na própria empresa | só `leads` e `origem` |
| estrategista, em outra empresa | "Sem permissão" |
| diretor da empresa, gestor comercial, vendedor, financeiro, atendimento, consultor, consultor vencido, instrutor, aluno | "Sem permissão" |
| sem entrar | "permission denied" |
| período invertido ou nulo | "Informe o período" |

  Os totais do estrategista precisam ser iguais aos que `somar` (tarefa 1) calcula com as linhas do diretor.
- [ ] **Passo 4:** pôr as mesmas provas no `conferir.mjs`, mais: o implantador lê as duas empresas clientes e
  zero contatos, negócios e conversas
- [ ] **Passo 5:** `node --check banco/conferir.mjs`; commit "Banco: totais sem dados de cliente e implantação fictícia"

### Tarefa 3: Leitura dos dados (Claude Code)

**Files:** Create `src/lib/ler-tudo.ts`, `src/modulos/base/dados/inicio.ts`; Modify
`src/modulos/aulas/dados/indicadores.ts` (passa a importar `lerTudo`), `src/demonstracao/banco.ts`; Test
`src/modulos/base/testes/inicio-dados.test.ts`

**Consumes:** tudo da tarefa 1; `totais_da_empresa` da tarefa 2; `grupoDaAula`.

**Produces:**

```ts
export interface Quadro { numeros: Numero[]; barras: { titulo: string; linhas: Barra[] }[]; clientes?: ClienteNovo[] }
/** Uma consulta por departamento: se um falha, os outros continuam. */
export function useQuadro(depto: Depto, escolhida: string | null, dias: number): UseQueryResult<Quadro>;
```

- `lerTudo` sai de `indicadores.ts` sem mudar o corpo.
- Executivo comercial: filtrar `responsavel` e `vendido_por` pelo e-mail dele. O banco também entrega os
  leads sem dono, que não são dele.
- Empresa sem o módulo `crm` não é consultada. Operação e Financeiro só consultam empresa com `aulas`;
  Atendimento, só com `conversas`.
- Primeira resposta: ler `entrada:mensagens(criado_em)` e `saida:mensagens(criado_em)`, cada uma filtrada pela
  direção, em ordem e com limite 1. Saída antes da entrada não conta.
- Com `soTotais`, chamar só a função do banco (período e período anterior) e devolver `itens: null`.
- Demonstração: incluir `gestor_crm` no `?perfil=`, dois clientes, um pedido de liberação, a função de
  totais e a SOE Sales para tráfego e estrategista.

- [ ] **Passo 1: testes que falham**, com o Supabase simulado como em `capa-tela.test.tsx`, registrando tabelas e filtros:

| Teste | Confere |
| --- | --- |
| `lê além das primeiras mil linhas` | 1000 + 5 negócios → "1005" |
| `a lista tem o mesmo tamanho do número` | para cada número contado, `itens.length` igual ao valor |
| `vendedor não conta lead sem dono` | 1 dele + 1 sem dono → "1" |
| `estrategista só chama a função de totais` | nenhuma tabela lida; todo `itens` é `null` |
| `sem lead no período a conversão é um traço` | valor "—" |
| `empresa sem CRM não é consultada` | nenhum filtro com o id dela |
| `financeiro soma só a empresa com aulas` | SOE Sales fora do Recebido |
| `erro do banco chega à tela` | a consulta rejeita com a mensagem original |

- [ ] **Passo 2:** rodar → falham. **Passo 3:** implementar. **Passo 4:** rodar → 8 passam; `tsc` sem erro
- [ ] **Passo 5:** commit "Início: leitura dos números por departamento"

### Tarefa 4: Tela e menu (Antigravity)

**Files:** Modify `src/modulos/base/telas/inicio.tsx`, `src/components/app-sidebar.tsx`,
`src/routes/_authenticated/geral.tsx`, `src/routes/auth.tsx`, `src/modulos/base/regras/capa.ts`,
`src/modulos/base/testes/capa.test.ts`, `src/test/app-routing.test.tsx`; Create `src/modulos/base/telas/quadro.tsx`,
`src/modulos/base/testes/inicio-tela.test.tsx`; Delete `src/modulos/base/telas/capa.tsx`,
`src/modulos/base/testes/capa-tela.test.tsx`

**Consumes:** `useQuadro`, `empresasDo`, `soMeus`, `NOME_DEPTO`.

- Quem só tem `instrutor` ou `aluno`, ou só empresa `cliente`, segue para `/painel`, como hoje.
- Topo "Ecossistema", cartões das empresas da pessoa, filtros Empresa (só com mais de uma) e Período, e um
  bloco por departamento. `Entrar` muda de `capa.tsx` para `inicio.tsx`.
- Número é um `<button>` com `aria-expanded`. A lista abre logo abaixo do departamento, 50 linhas por vez,
  com "Mostrar mais". Barras com o valor escrito ao lado, na cor `bg-chart-2`.
- Textos exatos: "Ainda não ligado"; "Só os seus leads e vendas."; "Ainda não ligadas, fora da soma: …";
  "Você vê só o total, sem dados de cliente."; consultor: "Seu acesso está liberado. Os números aparecem
  aqui quando o diretor escolher o que você pode ver."
- `/geral` redireciona para `/inicio`; "Painel geral" sai do menu; `primeiroDiaDoMes` sai com o teste dele.
- Menu: "Ecossistema" na troca de empresa para toda a equipe do grupo, mesmo com uma empresa só. Em
  `/inicio`, o rodapé mostra os cargos da pessoa em todas as empresas, sem repetir.
- `auth.tsx`: o botão de teste do Implantador volta a aparecer.

- [ ] **Passo 1: testes que falham**

Em `inicio-tela.test.tsx`: `cada cargo vê só os departamentos dele`, `clicar no número abre a lista e clicar de novo fecha`,
`número não ligado não é botão`, `se um departamento falha, os outros continuam`, `lista longa abre de 50 em 50`,
`estrategista vê o total e o aviso, sem nome de cliente`, `consultor vê o aviso`, `instrutor segue para as aulas dele`,
`pessoa de empresa cliente não vê a página do grupo`, `trocar a empresa muda os números`.

Em `app-routing.test.tsx`: `quem tem uma empresa só consegue voltar ao Início`, `painel geral não aparece mais no menu`.

- [ ] **Passo 2:** rodar → falham. **Passo 3:** implementar. **Passo 4:** rodar → passam; Claude Code revisa o código
- [ ] **Passo 5:** commit "Início: números por cargo no lugar do painel geral"

### Tarefa 5: Prova e revisão (Claude Code)

- [ ] Suíte em três partes paralelas, `tsc`, build e lint dos arquivos mudados → tudo passa
- [ ] Demonstração com `?perfil=` nos dez cargos, no computador e em 375 px → sem erro no console nem rolagem lateral
- [ ] `rota-seguranca` e `rota-revisor` com o diff e o Review Focus; corrigir o que for grave numa passada, com teste que falha antes
- [ ] Atualizar `docs/MANUAL.md` (0.8.0), `docs/PENDENCIAS.md`, `docs/ROTA.md` e a versão em `package.json`; commit

### Tarefa 6: Supabase de teste (só com um novo sim do Neto)

- [ ] Rodar `10` e `11`, um por vez
- [ ] `node banco/conferir.mjs` → "Tudo certo."
- [ ] Abrir `/inicio` ligado ao banco de teste, como diretor do grupo, estrategista e implantador
