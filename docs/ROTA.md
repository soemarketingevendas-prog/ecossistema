# ROTA: quem cuida de quê e por onde se entra

Plano base da equipe de agentes do Ecossistema. Para usar: `/rota` e o pedido.
`src/test/rota.test.ts` confere este mapa: pasta sem dono, pasta com dois donos ou tela do menu fora
daqui fazem o teste falhar.

## Quem cuida de quê

Vale a pasta mais específica. `*` é qualquer nome. Pasta nova ganha dono aqui antes de ser criada.
`routeTree.gen.ts` e `types.ts` são gerados: o dono os gera de novo, nunca edita à mão.

| Agente           | Executa     | Edita | Pastas                                                                                                                                                                                                                                                                                                              |
| ---------------- | ----------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| rota-estrutura   | Claude      | sim   | `AGENTS.md`, `README.md`, `DELTA_ROTA.md`, `docs/`, `.claude/`                                                                                                                                                                                                                                                      |
| rota-layout      | Antigravity | sim   | `src/styles.css`, `src/marcas/`, `src/assets/`, `src/components/`, `public/`                                                                                                                                                                                                                                        |
| rota-frontend    | Antigravity | sim   | `src/modulos/*/telas/`, `src/modulos/*/testes/*.tsx`                                                                                                                                                                                                                                                                |
| rota-navegacao   | Antigravity | sim   | `src/routes/`, `src/components/app-sidebar.tsx`, `src/test/app-routing.test.tsx`                                                                                                                                                                                                                                    |
| rota-backend     | Claude      | sim   | `src/modulos/*/dados/`, `src/modulos/*/regras/`, `src/modulos/*/testes/`, `src/lib/`, `src/hooks/`, `src/demonstracao/`, `supabase/`, `src/modules/crm-rota/`                                                                                                                                                       |
| rota-engenharia  | Claude      | sim   | `src/test/`, `src/router.tsx`, `src/server.ts`, `src/start.ts`, `src/routeTree.gen.ts`, `.gitignore`, `.prettierignore`, `.prettierrc`, `bun.lock`, `bunfig.toml`, `components.json`, `drizzle.config.ts`, `eslint.config.js`, `package.json`, `tsconfig.json`, `vercel.json`, `vite.config.ts`, `vitest.config.ts` |
| rota-banco       | Claude      | sim   | `banco/`, `src/integrations/supabase/types.ts`                                                                                                                                                                                                                                                                      |
| rota-integracoes | Claude      | sim   | `src/integracoes/`, `supabase/functions/`                                                                                                                                                                                                                                                                           |
| rota-produto     | Claude      | sim   | `docs/PENDENCIAS.md`, `docs/MANUAL.md`                                                                                                                                                                                                                                                                              |
| rota-ia          | Claude      | sim   | `src/integracoes/ia/`                                                                                                                                                                                                                                                                                               |
| rota-seguranca   | Claude      | não   |                                                                                                                                                                                                                                                                                                                     |
| rota-revisor     | Claude      | não   |                                                                                                                                                                                                                                                                                                                     |
| ninguém          |             | não   | `.env`, `drizzle/`, `supabase/migrations/`, `src/integrations/`                                                                                                                                                                                                                                                     |

## Acessos e caminhos

Isto só mostra ou esconde menus. Quem protege os dados é o banco.
O perfil `super` vê as telas das empresas do grupo, menos "Minhas aulas". Sem linha na tabela
`acessos`, a pessoa entra e vê só o aviso de acesso não liberado.

`gestor_comercial` abre tudo o que `comercial` abre, com os dados de todos os vendedores, e por isso
só aparece na tabela onde vai além. Do mesmo jeito, `socio` abre tudo o que `admin` abre
nas empresas do grupo, e `supervisor` abre o que abrem os cargos dos setores dele. A Via Direta tem o
mesmo menu das demais, menos o Pipeline (o funil dela é o `/funil`); lá, Clientes é só para `cs` e a direção.
O desenho dos funis segue a regra de Conexões.
`estrategista`, `consultor` e `gestor_crm` só usam o Início. Os nomes dos cargos na tela ficam em `src/lib/rotulos.ts`.

| Tela                      | Endereço                      | Perfis                                                                      | Módulo    |
| ------------------------- | ----------------------------- | --------------------------------------------------------------------------- | --------- |
| **Grupo**                 |                               |                                                                             |           |
| Início                    | `/inicio`                     | toda a equipe do grupo; cada cargo vê os próprios números                   |           |
| Entrada da ROTA           | `/entrada`                    | todos: login e, depois dele, as empresas da pessoa; só com a chave ligada   |           |
| Link de uma empresa       | `/entrar/<empresa>`           | todos: login só com a marca dela, sem citar a ROTA; abre direto a empresa   |           |
| Formulário de campanha    | `/f/<código>`                 | qualquer pessoa, sem login; só com a campanha ligada                        | crm       |
| Landing page de campanha  | `/p/<código>`                 | qualquer pessoa, sem login; só com a campanha ligada e com página criada    | crm       |
| Formulário de implantação | `/i/<código>`                 | quem tem o link, sem login; vale 14 dias e um envio                         |           |
| Atividades                | `/atividades`                 | quem enxerga a ROTA: as próprias, em todas as empresas                      |           |
| Meus clientes             | `/meus-clientes`              | quem cuida de cliente; também em `/marca/<empresa>/meus-clientes`           |           |
| Meus ganhos               | `/meus-ganhos`                | cada pessoa da equipe, só os dela; também em `/marca/<empresa>/meus-ganhos` |           |
| Financeiro                | `/financeiro`                 | direção do grupo e financeiro; também em `/marca/<empresa>/financeiro`      |           |
| **Via Direta**            |                               |                                                                             |           |
| Painel da central         | `/painel`                     | admin, comercial, suporte, financeiro                                       |           |
| Funil comercial           | `/funil`                      | admin, comercial, suporte                                                   | crm       |
| Encontrar instrutor       | `/encontrar-instrutor`        | admin, comercial, suporte                                                   | aulas     |
| Vendas                    | `/vendas`                     | admin, comercial, suporte, financeiro                                       | aulas     |
| Agenda do instrutor       | `/agenda`                     | admin, comercial, suporte, instrutor                                        | aulas     |
| Aulas e validação         | `/aulas`                      | admin, comercial, suporte, financeiro                                       | aulas     |
| Minhas aulas              | `/minhas-aulas`               | instrutor, aluno                                                            | aulas     |
| Repasses                  | `/repasses`                   | admin, financeiro, instrutor                                                | aulas     |
| Cadastro de instrutor     | `/instrutores`                | admin, comercial, suporte, financeiro                                       | aulas     |
| Acessos                   | `/acessos`                    | direção de qualquer empresa do grupo                                        |           |
| Registros                 | `/registros`                  | direção e implantador; coordenador de Tecnologia só vê erros                |           |
| **Demais empresas**       |                               |                                                                             |           |
| Pipeline                  | `/marca/<empresa>/pipeline`   | admin, comercial, suporte                                                   | crm       |
| Inbox                     | `/marca/<empresa>/inbox`      | admin, comercial, suporte, financeiro; cs só lê                             | conversas |
| Ligações                  | `/marca/<empresa>/ligacoes`   | admin, comercial, suporte, financeiro                                       | conversas |
| Contatos                  | `/marca/<empresa>/contatos`   | admin, comercial, suporte, financeiro                                       | crm       |
| Captação                  | `/marca/<empresa>/captacao`   | admin, gestor_comercial, trafego; só a direção muda a autorização           | crm       |
| Tráfego                   | `/marca/<empresa>/trafego`    | admin, gestor_comercial, trafego; só números, sem dado de lead              | crm       |
| Clientes                  | `/marca/<empresa>/clientes`   | admin, comercial, cs, social_media, trafego, treinador; cada um vê os seus  | crm       |
| Agenda                    | `/marca/<empresa>/agenda`     | admin, comercial, suporte, cs, social_media, trafego, treinador             | crm       |
| Atividades                | `/marca/<empresa>/tarefas`    | admin, comercial, suporte, financeiro, cs, social_media, trafego, treinador | crm       |
| Relatórios                | `/marca/<empresa>/relatorios` | admin, gestor_comercial                                                     | crm       |
| Automações                | `/marca/<empresa>/automacoes` | grupo: super e gestor_crm; cliente: admin e gestor_comercial                | conversas |
| Fluxos                    | `/marca/<empresa>/fluxos`     | grupo: super e gestor_crm; cliente: admin e gestor_comercial                | conversas |
| Conexões                  | `/marca/<empresa>/conexoes`   | grupo: super e gestor_crm; cliente: admin                                   | conversas |
| Clientes e CRMs           | `/marca/soe-sales/crms`       | direção da SOE Sales, implantador e financeiro da SOE Sales                 |           |
