# Separar grupo (ROTA) e empresa — plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Acessos e Registros passam a existir dentro de cada empresa, o seletor deixa de misturar grupo, empresas e clientes, e entrar numa empresa abre Indicadores.

**Architecture:** As regras de menu (quem vê o quê, o que o seletor lista, de que empresa é um endereço) ficam em funções puras em `regras/`, testadas sozinhas. As telas de Acessos e Registros ganham uma propriedade opcional `empresa`; sem ela são as do grupo. As rotas `/marca/$marcaId/acessos` e `/registros` entram pela rota genérica `$tela` que já existe.

**Tech Stack:** TanStack Start/Router, React, Supabase direto do navegador sob RLS, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-26-grupo-e-empresa-design.md`

## Global Constraints

- Nenhuma mudança no banco (`banco/`, `supabase/`). As regras do banco continuam decidindo.
- Ramo `grupo-e-empresa`. Nada em `main`, nada em `producao`, sem push sem o Neto pedir.
- Permissão na tela só por `useAcesso()` (`ve`, `dirige`, `temModulo`). Rótulos em português.
- Escrita no banco só por `executar()`.
- Donos das pastas (`AGENTS.md`): `regras/`, `src/lib/` e os testes delas são do Claude; `telas/`, `src/components/`, `src/routes/` e os testes delas são do Antigravity. Cada tarefa abaixo diz o dono.
- Item de menu só para tela que existe. Não criar Onboarding, Configurações nem "Empresas".
- Commits com `git -c user.name="soemarketingevendas-prog" -c user.email="373232600+soemarketingevendas-prog@users.noreply.github.com"` (a máquina não tem autor configurado).

## Review Focus

1. Endereço digitado à mão `/marca/<cliente>/acessos` (empresa `tipo: "cliente"`): deve dar "sem permissão", mesmo para o Diretor do grupo. → teste na Tarefa 1 (`veAcessosDa`).
2. Pessoa com uma empresa só e sem página inicial do grupo: nem seletor nem "← ROTA". → teste na Tarefa 3.
3. Diretor de duas empresas em `/marca/soe/acessos`: o formulário não pode gravar em `soe-sales`. → teste na Tarefa 1 (`destinosDoAcesso`).
4. Equipe de cliente com duas unidades e nenhuma empresa do grupo: o seletor ainda lista as duas. → teste na Tarefa 1 (`opcoesDeTroca`).
5. Erro acontecido em `/marca/soe/registros`: deve ser registrado como departamento "tecnologia" da SOE, não sem departamento. → teste na Tarefa 1 (`lugarDe`).

---

### Task 1: Regras de menu, seletor e acessos por empresa (dono: Claude)

**Files:**
- Modify: `src/modulos/crm/regras/menu.ts`
- Create: `src/modulos/base/regras/navegacao.ts`
- Create: `src/modulos/base/regras/acessos.ts`
- Modify: `src/lib/registrar-erro.ts`
- Modify: `src/lib/acesso.tsx`
- Test: `src/test/navegacao.test.ts` (novo)

**Interfaces:**
- Em `src/lib/acesso.tsx`: o tipo `Empresa` ganha `marca: string | null` (o `id` dentro de `LinhaAcesso.marca`), preenchido em `montarAcesso`. Hoje a empresa não guarda de que marca é.
- Produces (em `navegacao.ts`):
  - `export const GRUPO = "ecossistema"`
  - `empresaDoCaminho(path: string): string` — `/marca/X/...` → `X`; `/inicio`, `/geral`, `/acessos`, `/registros` → `GRUPO`; o resto → `VIA`. Sem o segundo parâmetro.
  - `veAcessosDa(empresa: string, a: Acesso): boolean` — empresa é `propria` e `a.dirige(empresa)`.
  - `veRegistrosDa(empresa: string, a: Acesso): boolean` — empresa é `propria` e `a.ve(empresa, "admin", "gestor_crm")`.
  - `veAcessosDoGrupo(a: Acesso): boolean` — alguma empresa passa em `veAcessosDa`.
  - `veRegistrosDoGrupo(a: Acesso): boolean` — alguma empresa passa em `veRegistrosDa`.
  - `opcoesDeTroca(atual: string, empresas: Empresa[]): { grupo: Empresa[]; clientes: Empresa[] }` — `grupo`: as `propria`, em `porOrdemDoGrupo`. `clientes`: as `cliente` cuja `marca` é igual à `marca` da empresa `atual`, por nome; vazio quando `atual` é `GRUPO`. Exceção: se a pessoa não tem nenhuma `propria`, `clientes` traz todas as dela.
- Produces (em `base/regras/acessos.ts`):
  - `linhasDaEmpresa<T extends { empresa_id: string | null }>(linhas: T[], empresa: string): T[]` — as com `empresa_id === empresa` ou `null`.
  - `destinosDoAcesso(p: { doGrupo: boolean; precisaVinculo: boolean; empresa: string; selecionadas: string[]; fixa?: string }): (string | null)[]` — com `fixa`, sempre `[fixa]`; sem, a lógica de hoje (`[null]`, `[empresa]` ou `selecionadas`).
- Em `menu.ts`: a tela `relatorios` vai para a primeira posição de `TELAS` com `rotulo: "Indicadores"`. `telasDaVia` não muda.
- Em `registrar-erro.ts`: a linha de "tecnologia" passa a casar `acessos` e `registros` também dentro de `/marca/...`.

- [ ] **Step 1: Escrever os testes que falham** em `src/test/navegacao.test.ts`, montando o acesso com `montarAcesso(email, linhas)` como em `src/test/app-routing.test.tsx`:

```ts
it("endereços do grupo e da empresa", () => {
  expect(empresaDoCaminho("/acessos")).toBe(GRUPO);
  expect(empresaDoCaminho("/registros")).toBe(GRUPO);
  expect(empresaDoCaminho("/marca/soe-sales/acessos")).toBe("soe-sales");
  expect(empresaDoCaminho("/marca/via-direta/registros")).toBe("via-direta");
  expect(empresaDoCaminho("/painel")).toBe("via-direta");
});
it("Acessos e Registros da empresa só em empresa do grupo", () => {
  // super com uma própria (soe-sales) e uma cliente (auto-escola-exemplo)
  expect(veAcessosDa("soe-sales", a)).toBe(true);
  expect(veAcessosDa("auto-escola-exemplo", a)).toBe(false);
  expect(veRegistrosDa("auto-escola-exemplo", a)).toBe(false);
});
it("gestor comercial não vê Acessos nem Registros da empresa", …toBe(false) nos dois);
it("seletor: clientes só dentro da empresa dona", () => {
  expect(opcoesDeTroca(GRUPO, empresas).clientes).toEqual([]);
  expect(opcoesDeTroca("soe", empresas).clientes).toEqual([]);
  expect(opcoesDeTroca("soe-sales", empresas).clientes.map((e) => e.id)).toEqual(["auto-escola-exemplo", "cfc-modelo"]);
  expect(opcoesDeTroca("auto-escola-exemplo", empresas).clientes).toHaveLength(2);
  expect(opcoesDeTroca("soe-sales", empresas).grupo.every((e) => e.tipo === "propria")).toBe(true);
});
it("equipe de cliente sem empresa do grupo continua trocando de unidade", …clientes com as duas, grupo vazio);
it("Indicadores é a primeira tela de quem pode ver relatórios", () => {
  expect(telasDa("soe", diretor)[0]).toMatchObject({ tela: "relatorios", rotulo: "Indicadores" });
  expect(telasDa("soe", vendedor)[0]?.tela).toBe("pipeline");
});
it("acessos da empresa: lista e destinos", () => {
  expect(linhasDaEmpresa([{ empresa_id: "soe" }, { empresa_id: null }, { empresa_id: "soe-sales" }], "soe")).toHaveLength(2);
  expect(destinosDoAcesso({ doGrupo: true, precisaVinculo: false, empresa: "", selecionadas: ["soe-sales"], fixa: "soe" })).toEqual(["soe"]);
  expect(destinosDoAcesso({ doGrupo: true, precisaVinculo: false, empresa: "", selecionadas: [] })).toEqual([null]);
});
it("erro em Registros da empresa cai em tecnologia daquela empresa", () => {
  expect(lugarDe("/marca/soe/registros")).toEqual({ empresa: "soe", departamento: "tecnologia" });
});
```

As empresas-cliente do teste levam `marca: { id: "soe-sales" }` pelo parâmetro `extra` de `linha()`.

- [ ] **Step 2:** `npx vitest run src/test/navegacao.test.ts` → falha por função inexistente.
- [ ] **Step 3:** Implementar as funções acima. `GRUPO` e `empresaDoCaminho` saem de `src/components/app-sidebar.tsx` só na Tarefa 3; aqui nascem em `navegacao.ts`.
- [ ] **Step 4:** `npx vitest run src/test/navegacao.test.ts` → passa. `npx vitest run` inteiro: só podem falhar casos de `app-routing.test.tsx` ligados à ordem de "Indicadores" (corrigidos na Tarefa 3); anotar quais.
- [ ] **Step 5:** Commit `Regras de navegação: grupo, empresa e seletor`.

---

### Task 2: Acessos e Registros com empresa fixa (dono: Antigravity)

**Files:**
- Modify: `src/modulos/base/telas/acessos.tsx`
- Modify: `src/modulos/base/telas/registros.tsx`

**Interfaces:**
- Consumes: `veAcessosDa`, `veRegistrosDa`, `linhasDaEmpresa`, `destinosDoAcesso` (Tarefa 1).
- Produces: `Acessos(props: { empresa?: string })` e `Registros(props: { empresa?: string })`. Sem `empresa`, comportamento idêntico ao de hoje.

Com `empresa`:

**Acessos**
- Guarda: `veAcessosDa(empresa, acesso)`, senão `<SemPermissao />`.
- `minhas` vira só aquela empresa (o campo "Empresa" e as caixas de várias empresas somem por terem uma opção só, como já acontece com `empresaUnica`).
- Opções de cargo: sem os de `DO_GRUPO` (`super`, `gestor_crm`).
- Gravação: `destinosDoAcesso({ …, fixa: empresa })`.
- Lista: `linhasDaEmpresa(acessos, empresa)`. Linha com `empresa_id` nulo mostra "todas as empresas" e nenhum botão de alterar ou remover.
- Sem `<SecaoCargos />`.
- Título "Acessos" com a descrição "Quem pode entrar em <nome da empresa>."

**Registros**
- Guarda: `veRegistrosDa(empresa, acesso)`. Aba Atividades só se `ve(empresa, "admin")`.
- Filtro com `empresa` fixa; o campo "Empresa" não aparece.

Sem `empresa`, uma mudança só: o título da tela de Acessos passa a "Acessos e cargos".

- [ ] **Step 1:** Aplicar as mudanças acima nas duas telas.
- [ ] **Step 2:** `npx vitest run` e `npm run lint` → sem falha nova em relação ao fim da Tarefa 1.
- [ ] **Step 3:** Commit `Acessos e Registros aceitam empresa fixa`.

---

### Task 3: Rotas, menu lateral e seletor (dono: Antigravity)

**Files:**
- Modify: `src/routes/_authenticated/marca/$marcaId/$tela.tsx`
- Modify: `src/routes/_authenticated/marca/$marcaId/route.tsx`
- Modify: `src/components/app-sidebar.tsx`
- Modify: `src/routes/_authenticated/route.tsx` (import de `empresaDoCaminho`/`GRUPO`)
- Test: `src/test/app-routing.test.tsx`, `src/test/rotas-da-via.test.tsx`

**Interfaces:**
- Consumes: tudo de `navegacao.ts` (Tarefa 1); `Acessos`/`Registros` com `empresa` (Tarefa 2).

Mudanças:
- `$tela.tsx`: `acessos` e `registros` entram em `TELAS`. A permissão dessas duas é `veAcessosDa` / `veRegistrosDa`; das outras continua `telasDa`.
- `marca/$marcaId/route.tsx`: para a Via Direta, além de `telasDaVia`, passam `acessos` e `registros`.
- `app-sidebar.tsx`:
  - `GRUPO` e `empresaDoCaminho` passam a vir de `navegacao.ts` (reexportar para não quebrar imports).
  - Menu do grupo: `Início` (se `usaInicio`), `Acessos e cargos` → `/acessos` (se `veAcessosDoGrupo`), `Registros` → `/registros` (se `veRegistrosDoGrupo`).
  - Dentro da empresa e da Via Direta: `Acessos` → `/marca/<empresa>/acessos`, `Registros` → `/marca/<empresa>/registros`, com `veAcessosDa` / `veRegistrosDa`.
  - Seletor: opções de `opcoesDeTroca(atual, empresas)`; `grupo` primeiro, depois `clientes` sob o rótulo "Clientes da <nome da empresa dona>". Sem a opção "ROTA". Nas páginas do grupo, rótulo "Ir para empresa" e nenhum valor escolhido. Aparece quando há mais de uma opção, ou nas páginas do grupo quando há ao menos uma.
  - Link "← ROTA" → `/inicio`, acima da logo, quando `atual !== GRUPO` e `usaInicio(acesso)`.

- [ ] **Step 1: Reescrever os testes** em `app-routing.test.tsx`:
  - linha 144: os dois últimos itens passam a `{ rotulo: "Acessos", href: "/marca/soe/acessos" }` e `{ rotulo: "Registros", href: "/marca/soe/registros" }`; o primeiro item é "Indicadores".
  - linha 177: vira "em /marca/soe/acessos o menu, a logo e o item ativo são da SOE".
  - linha 245: seletor com uma empresa só não existe; o link "← ROTA" existe e aponta para `/inicio`; em `/inicio` o menu é `Início`, `Acessos e cargos`, `Registros`.
  - linha 269: `/acessos` e `/registros` contam como grupo; menu do grupo com os três itens.
  - novos: seletor em `/marca/soe` não lista cliente nem "ROTA"; em `/marca/soe-sales` lista os dois clientes; em `/inicio` o seletor tem rótulo "Ir para empresa"; vendedor com uma empresa e sem página inicial não vê seletor nem "← ROTA"; na Via Direta os links são `/marca/via-direta/acessos` e `/registros`.
  - `rotas-da-via.test.tsx`: `/marca/via-direta/acessos` não redireciona para `/painel` para quem dirige a Via Direta; redireciona para quem não dirige.
- [ ] **Step 2:** `npx vitest run src/test/app-routing.test.tsx src/test/rotas-da-via.test.tsx` → falham os casos novos.
- [ ] **Step 3:** Implementar as mudanças.
- [ ] **Step 4:** `npx vitest run` → tudo passa. `npm run lint` e `npm run build` → sem erro.
- [ ] **Step 5:** Commit `Menu separado por grupo e empresa`.

---

### Task 4: Conferir no navegador e fechar a versão (dono: Claude)

**Files:**
- Modify: `package.json` (`version` 0.10.0 → 0.11.0; `src/lib/versao.ts` lê dali)
- Modify: `docs/PENDENCIAS.md`, `docs/MANUAL.md` (menus novos)

- [ ] **Step 1:** Subir o sistema no modo de demonstração e percorrer, como Diretor do grupo: ROTA → SOE Sales → Acessos → Registros → "← ROTA" → Via Direta → Registros. Em cada passo a logo, as cores e o endereço são da empresa certa.
- [ ] **Step 2:** Repetir como diretor de uma empresa só e como vendedor.
- [ ] **Step 3:** Atualizar versão e documentos; `npx vitest run`.
- [ ] **Step 4:** Commit `Grupo e empresa separados (0.11.0)`.
