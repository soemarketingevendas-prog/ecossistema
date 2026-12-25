# Cargos e acessos: plano da entrega 1

> **Para quem executa:** SUB-SKILL OBRIGATÓRIA: superpowers:subagent-driven-development ou superpowers:executing-plans, tarefa por tarefa.

**Objetivo:** liberar pessoas por cargo e por empresa, com quatro cargos novos, protegidos pelo banco.

**Como:** quatro valores novos no tipo `perfil`. `public.pode()` passa a tratar o gestor comercial como vendedor, e poucas regras ampliam a visão dele. Tráfego, estrategista e consultor entram, mas ainda não leem dados: cada entrega abre o que é deles. A tela só espelha o banco.

**Ferramentas:** React, TanStack Router, Supabase (RLS), Vitest.

**Desenho:** `docs/superpowers/specs/2026-12-25-distribuicao-de-tarefas-design.md`

## Regras para todas as tarefas

- Ramo `cargos-e-acessos`, em worktree própria. Nada no `main`, nada enviado ao GitHub.
- Não editar `supabase/migrations/`, `drizzle/`, `src/integrations/supabase/client*` nem ler `.env`.
- Não editar SQL que já rodou. Rodar SQL no Supabase de teste só com o sim do Neto (tarefa 7).
- Na worktree, sem `npx`: `node <raiz>/node_modules/vitest/vitest.mjs run`, `.../vite/bin/vite.js build` e `.../eslint/bin/eslint.js` só nos arquivos mudados.
- Telas e menu são do Antigravity: `agy --mode accept-edits --print-timeout 15m -p "..."`, com "Não use o terminal".
- Commits terminam com `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.
- Nomes na tela: Diretor do grupo, Implantador, Diretor da empresa, Gestor comercial, Executivo comercial, Atendimento e CS, Financeiro, Gestor de tráfego, Estrategista, Consultor externo, Instrutor, Aluno.

## Pontos para a revisão

1. Consultor com prazo vencido e a página aberta: o banco nega na hora. (tarefas 2 e 7)
2. Pessoa com dois cargos na mesma empresa: vale a soma. (tarefa 3)
3. Uma das empresas escolhidas já tem aquele acesso: nada é gravado e a tela mostra o erro. (tarefa 4)
4. Gestor de tráfego só da Via Direta: vê uma página que explica, não "sem permissão". (tarefa 5)
5. Diretor que não é da Via Direta: consegue abrir Acessos e só vê a empresa dele. (tarefas 4 e 5)

---

### Tarefa 1: ramo de trabalho com tudo junto (estrutura)

**Produz:** ramo `cargos-e-acessos` com a agenda, o WhatsApp, a ROTA e o banco de teste.

- [ ] Criar a worktree `.claude/worktrees/cargos-e-acessos` a partir de `agenda-comercial` (851edf2 ou mais novo).
- [ ] Juntar `banco-de-teste`. Conflitos já conhecidos: `docs/MANUAL.md` e `docs/PENDENCIAS.md` (manter os dois textos) e `package.json` (versão `0.7.0`).
- [ ] Juntar `banco-whatsapp` só se a outra conversa já tiver salvado o trabalho dela. Se não, seguir: os arquivos `07` a `09` não dependem dele.
- [ ] Há dois arquivos `05` feitos em conversas diferentes: `05-whatsapp.sql` e `05-reunioes.sql`. Passar o de reuniões para `06-reunioes.sql`, sem mudar o conteúdo. Ele precisa vir antes do `08`. Se ainda não estiver salvo no ramo da agenda, esperar.
- [ ] Copiar para `docs/superpowers/` o desenho e este plano.
- [ ] Rodar a suíte e o build. Esperado: tudo passa. Commit.

### Tarefa 2: regras no banco (banco)

**Arquivos:** criar `banco/07-cargos.sql`, `banco/08-regras-dos-cargos.sql`, `banco/09-cargos-ficticios.sql`; mudar `banco/README.md` e `src/integrations/supabase/types.ts`.

**Produz:** perfis `gestor_comercial`, `trafego`, `estrategista`, `consultor`; coluna `acessos.vale_ate timestamptz`, obrigatória para consultor e proibida para os outros.

O SQL abaixo já rodou inteiro num Postgres descartável, sobre os arquivos `01` a `04` e a tabela de reuniões. São dois arquivos porque o Postgres recusa usar um perfil novo na mesma transação que o criou.

- [ ] Criar `banco/07-cargos.sql`:

```sql
-- Cargos novos. Rode sozinho e antes do 08: o Postgres só aceita usar um perfil depois que ele foi gravado.
alter type public.perfil add value if not exists 'gestor_comercial';
alter type public.perfil add value if not exists 'trafego';
alter type public.perfil add value if not exists 'estrategista';
alter type public.perfil add value if not exists 'consultor';
```

- [ ] Criar `banco/08-regras-dos-cargos.sql`:

```sql
-- O que cada cargo novo pode. Rode depois do 07.
-- Tráfego, estrategista e consultor só enxergam a empresa: cada entrega abre o que é deles.
alter table public.acessos add column vale_ate timestamptz, add constraint consultor_tem_prazo check ((perfil='consultor') = (vale_ate is not null));

-- O gestor comercial pode tudo o que o vendedor pode; o que vai além está nas regras abaixo.
create or replace function public.pode(p_empresa text, variadic p_perfis public.perfil[]) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=p_empresa and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now())
    and ((a.perfil='super' and e.tipo='propria') or (a.empresa_id=p_empresa and (a.perfil=any(p_perfis) or (a.perfil='gestor_comercial' and 'comercial'=any(p_perfis)))))) $$;
create or replace function public.sou_da_empresa(p_empresa text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos a join public.empresas e on e.id=a.empresa_id and e.ativa where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) and a.empresa_id=p_empresa) $$;
create or replace function public.minhas_empresas() returns table(empresa_id text, nome text, tipo text, perfil public.perfil, marca jsonb, modulos text[]) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,e.tipo,a.perfil, jsonb_build_object('id',m.id,'nome',m.nome,'logo',m.logo_url,'cor_principal',m.cor_principal,'cor_destaque',m.cor_destaque,'cor_texto_destaque',m.cor_texto_destaque,'fonte',m.fonte),
    array(select x.modulo_id from public.empresa_modulos x join public.modulos k on k.id=x.modulo_id where x.empresa_id=e.id and x.ativo order by k.ordem)
  from public.acessos a join public.empresas e on (a.empresa_id=e.id or a.empresa_id is null) and e.ativa join public.marcas m on m.id=e.marca_id
  where a.email=public.meu_email() and a.ativo and (a.vale_ate is null or a.vale_ate>now()) order by e.tipo desc, e.nome $$;
create or replace function public.equipe_ativa(p_empresa text, p_email text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.acessos where empresa_id=p_empresa and email=lower(p_email) and ativo and perfil in ('admin','gestor_comercial','comercial','suporte','financeiro')) $$;

-- Carteira, tarefas e vendas de todos os vendedores
create or replace function public.ve_contato(p_empresa text, p_responsavel text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and (public.pode(p_empresa,'admin','gestor_comercial','suporte','financeiro') or public.em_suporte(p_empresa) or (public.pode(p_empresa,'comercial') and (p_responsavel is null or p_responsavel=public.meu_email()))) $$;
create or replace function public.muda_contato(p_empresa text, p_responsavel text) returns boolean language sql stable security definer set search_path='' as $$
  select public.modulo_ligado(p_empresa,'crm') and (public.pode(p_empresa,'admin','gestor_comercial','suporte') or (public.pode(p_empresa,'comercial') and p_responsavel=public.meu_email())) $$;
create policy gestor_comercial_cuida on public.tarefas for all to authenticated using (public.pode_mod(empresa_id,'crm','gestor_comercial')) with check (public.pode_mod(empresa_id,'crm','gestor_comercial'));
create policy gestor_comercial_ve on public.pacotes for select to authenticated using (public.pode_aulas(empresa_id,'gestor_comercial'));
create policy gestor_comercial_ve on public.aulas for select to authenticated using (public.pode_aulas(public.empresa_do_instrutor(instrutor_id),'gestor_comercial'));
-- Para escolher o responsável, ele precisa ver quem vende. Só isso: não libera nem muda acesso.
create policy gestor_comercial_ve on public.acessos for select to authenticated using (perfil in ('comercial','gestor_comercial') and public.pode(empresa_id,'gestor_comercial'));
create policy gestor_comercial_cuida on public.reunioes for all to authenticated using (public.pode_mod(empresa_id,'crm','gestor_comercial')) with check (public.pode_mod(empresa_id,'crm','gestor_comercial'));
```

- [ ] Criar `banco/09-cargos-ficticios.sql`, só para o banco de teste. Uma pessoa por cargo novo na `via-direta`, em `auth.users` e `auth.identities`, no formato do `04`, com e-mail `<perfil>@teste.example`; consultor vale 30 dias. Mais `vencido@teste.example`, consultor com prazo de ontem, e `comercial2@teste.example`, comercial. A senha copia `encrypted_password` de `admin@teste.example`: nenhuma senha no arquivo.
- [ ] Ensaiar `01` a `04`, reuniões e `07` a `09` no Postgres descartável (PGlite, fora do projeto). Esperado, na Via Direta:

| | contatos | aulas | vendas | repasses | empresa |
| --- | --- | --- | --- | --- | --- |
| gestor_comercial | 5 | 7 | 2 | 0 | 1 |
| comercial2 | 0 | 0 | 0 | 0 | 1 |
| trafego, estrategista, consultor | 0 | 0 | 0 | 0 | 1 |
| vencido | 0 | 0 | 0 | 0 | 0 |

- [ ] Em `types.ts`, somar os quatro perfis nos dois lugares do enum e `vale_ate: string | null` em `acessos` (opcional em Insert e Update).
- [ ] No README, somar as três linhas na tabela e o aviso de rodar `07` sozinho. Commit.

### Tarefa 3: acesso, nomes e demonstração (backend)

**Arquivos:** mudar `src/lib/acesso.tsx`, `src/lib/rotulos.ts`, `src/modulos/crm/regras/menu.ts`, `src/modulos/crm/dados/agenda.ts`, `src/demonstracao/banco.ts`; criar `src/test/cargos.test.ts`.

**Produz:** `pode(empresa, "comercial")` verdadeiro para `gestor_comercial`; `CARGOS_EM_PREPARACAO: Perfil[]` em `src/lib/acesso.tsx`, com `trafego`, `estrategista` e `consultor`; nomes novos em `ROTULO_PERFIL`.

- [ ] Escrever o teste e ver falhar:

```ts
const linha = (perfil: Perfil, empresa_id = "soe-sales") =>
  ({ empresa_id, nome: empresa_id, tipo: "propria", perfil, marca: null, modulos: ["crm", "conversas"] }) as LinhaAcesso;
const de = (...p: Perfil[]) => montarAcesso("a@exemplo.com", p.map((x) => linha(x)));
const telas = (a: Acesso) => telasDa("soe-sales", a).map((t) => t.tela);

it("gestor comercial faz o que o vendedor faz, sem financeiro nem conexões", () => {
  const a = de("gestor_comercial");
  expect(a.pode("soe-sales", "comercial")).toBe(true);
  expect(a.pode("soe-sales", "financeiro")).toBe(false);
  expect(a.pode("soe-sales", "admin")).toBe(false);
  expect(telas(a)).toContain("relatorios");
  expect(telas(a)).not.toContain("conexoes");
});
it("vendedor não vira gestor", () => {
  expect(de("comercial").pode("soe-sales", "gestor_comercial")).toBe(false);
  expect(telas(de("comercial"))).not.toContain("relatorios");
});
it.each(CARGOS_EM_PREPARACAO)("%s ainda não abre nenhuma tela do CRM", (p) => {
  expect(telas(de(p))).toEqual([]);
});
it("dois cargos na mesma empresa somam", () => {
  const a = de("trafego", "financeiro");
  expect(a.pode("soe-sales", "financeiro")).toBe(true);
  expect(a.empresas).toHaveLength(1);
});
it("todo perfil do banco tem nome", () => {
  for (const p of Constants.public.Enums.perfil) expect(ROTULO_PERFIL[p]).toBeTruthy();
});
```

- [ ] Em `montarAcesso`, espelhar a regra de `public.pode()`: `gestor_comercial` passa quando a lista pede `comercial`.
- [ ] Trocar os nomes em `ROTULO_PERFIL`. "Relatórios" aceita `admin` e `gestor_comercial`. Em `useAgendaDa`, `veTodos = pode(empresa, "admin", "gestor_comercial")`.
- [ ] Na demonstração: aceitar os quatro perfis em `?perfil=`, incluir uma pessoa de cada cargo em `acessos` (consultor com `vale_ate`), `vale_ate: null` nas demais, e SOE Sales também para `gestor_comercial`.
- [ ] Rodar o teste, depois a suíte. Commit.

### Tarefa 4: telas (frontend, pelo Antigravity)

**Arquivos:** mudar `src/modulos/base/telas/acessos.tsx`, `src/modulos/aulas/telas/painel.tsx`, `src/modulos/crm/telas/detalhe-negocio.tsx`, `src/modulos/crm/telas/funil.tsx`, `src/modulos/crm/telas/empresa/oportunidade.tsx`; criar `src/modulos/base/testes/acessos-tela.test.tsx`.

**Usa:** `CARGOS_EM_PREPARACAO`, `ROTULO_PERFIL`, `acessos.vale_ate`, `instanteSP(data, "23:59")`.

- [ ] Escrever os testes e ver falhar, com estes nomes:
  - `"libera a mesma pessoa em duas empresas numa gravação só"`: um único `insert`, com duas linhas.
  - `"consultor só é liberado com data final"`: Liberar fica desligado sem data; com data, grava `vale_ate` às 23:59 de São Paulo.
  - `"outros cargos gravam vale_ate nulo"`.
  - `"consultor vencido aparece como Vencido e pode ganhar nova data"`.
  - `"diretor de outra empresa abre a tela e só escolhe a empresa dele"`.
  - `"vendedor não abre a tela"`.
- [ ] Acessos: "Perfil" vira "Cargo". Empresas viram caixas de marcar, uma ou mais; instrutor e aluno continuam com uma só. Consultor mostra "Vale até", de hoje em diante. Na lista, consultor mostra a data e o botão "Mudar data". Quem abre: quem for `admin` em alguma empresa do grupo.
- [ ] Painel: quem só tem cargo de `CARGOS_EM_PREPARACAO` na Via Direta vê "Seu acesso está liberado. As telas do seu cargo ainda estão em preparação."
- [ ] Funil, ficha da venda e oportunidade: onde a edição pede `"admin", "suporte"`, somar `"gestor_comercial"`. "Passar para outro vendedor" aparece para `admin` e `gestor_comercial`. Mudar o funil em si continua só do `admin`.
- [ ] Rodar os testes. Commit.

### Tarefa 5: menu e entrada (navegação, pelo Antigravity)

**Arquivos:** mudar `src/components/app-sidebar.tsx` e `src/test/app-routing.test.tsx`; `docs/ROTA.md` (estrutura).

- [ ] Testes: `"diretor da SOE vê Acessos no menu da empresa dele"`, `"gestor comercial não vê Acessos, Repasses nem Conexões"`, `"em /acessos, quem não é da Via Direta continua vendo o menu da própria empresa"`.
- [ ] Mostrar "Acessos" no menu de cada empresa onde a pessoa é `admin`. Em `/acessos`, sem acesso à Via Direta, a empresa atual é a primeira da pessoa.
- [ ] Atualizar os perfis em "Acessos e caminhos" no `docs/ROTA.md`. Rodar a suíte. Commit.

### Tarefa 6: prova e revisão (engenharia, segurança, revisor)

- [ ] Suíte completa, build e lint dos arquivos mudados. Esperado: tudo passa.
- [ ] Abrir a demonstração com cada cargo (`?perfil=`), no computador e no celular.
- [ ] `rota-seguranca` confere o SQL e o espelho na tela. `rota-revisor` confere contra o desenho. Corrigir o que for grave.
- [ ] Atualizar `docs/MANUAL.md` e `docs/PENDENCIAS.md` (produto). Commit.

### Tarefa 7: banco de teste (banco, **só com o sim do Neto**)

- [ ] Em `banco/conferir.mjs`, somar os cargos novos e provar: a tabela da tarefa 2; vendedor não libera acesso; gestor comercial troca o responsável e não confirma pagamento; consultor não renova o próprio prazo; `vencido` não recebe nenhuma empresa.
- [ ] Mostrar ao Neto o que será rodado e esperar o sim.
- [ ] Rodar o de reuniões, se ainda não rodou; depois `07`, `08` e `09`, um por vez. Rodar `node banco/conferir.mjs`. Esperado: `Tudo certo.` Commit.

## Fica para depois

- Telas de tráfego, indicadores e Universidade: entregas 2, 3 e 5.
- Cadastro de pessoa com nome e foto: hoje a pessoa é o e-mail dela.
- Convite por e-mail: depende da conta de e-mail (Resend).
