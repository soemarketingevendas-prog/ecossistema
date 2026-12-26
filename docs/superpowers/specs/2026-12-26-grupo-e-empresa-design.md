# Separar grupo (ROTA) e empresa — desenho

Data: 26/12/2026. Pedido do Neto. Primeira de cinco entregas.

## Por quê

A ROTA é o portal do grupo: visão gerencial de todas as empresas. Cada empresa é um mundo próprio.
Hoje os dois níveis se misturam:

- Dentro da SOE Sales, "Registros" volta para a ROTA e "Acessos" abre a Via Direta.
- Dentro da Via Direta, "Registros" mostra todas as empresas.
- Empresas-cliente ("Auto Escola Exemplo") aparecem no seletor ao lado das empresas do grupo.
- "ROTA" aparece como mais uma opção dentro do seletor de cada empresa.
- Ao entrar numa empresa abre o funil, não os indicadores.

Causa comum: Acessos e Registros só existem em `/acessos` e `/registros`, e `empresaDoCaminho`
(`src/components/app-sidebar.tsx`) trata como Via Direta todo caminho que não é do grupo nem `/marca/...`.

## Onde isto se encaixa

Decidido pelo Neto em 26/12/2026: o CRM próprio é construído dentro da ROTA ("forma 1"), com as
funções e o visual da SOE Sales atual (crm.soesales.com.br) e, como base de tabelas e motor, o
repositório `crmverticecompany` (MIT). Ordem das entregas:

1. **Separar grupo e empresa** (este documento).
2. Indicadores no desenho do repositório, no grupo e em cada empresa.
3. CRM na SOE Sales: fluxos, automações, campanhas, conexões, chaves.
4. Clientes e licenças: cadastro, pacote de serviços, responsáveis, onboarding.
5. Agenda com Google Meet, gravação e resumo.

Cada uma das outras quatro ganha o próprio desenho.

## Objetivo

Quem está no grupo vê só coisas do grupo. Quem está numa empresa vê só coisas daquela empresa,
e nenhum clique de menu troca de empresa sem a pessoa pedir.

## Fora desta entrega

- Módulos novos (Onboarding, Configurações, Serviços). Item de menu só aparece quando a tela existir.
- Redesenho dos indicadores (entrega 2).
- Qualquer mudança no banco. As regras do banco continuam decidindo o que cada um vê.
- Produção: vai só para o ramo e o endereço de teste.

## Não pode acontecer

- Um item de menu levar a outra empresa ou ao grupo sem ser o "voltar ao grupo".
- Alguém passar a ver pessoas ou registros que hoje não vê.
- Perder a tela de cargos (continua só no grupo, só para o Diretor do grupo).

## Formas consideradas

1. **Acessos e Registros com endereço próprio dentro da empresa** (`/marca/<empresa>/acessos` e
   `/registros`), reaproveitando as mesmas telas com a empresa fixa. **Escolhida.** A empresa passa a
   estar no endereço, que é de onde o menu, a logo e as cores já são tirados.
2. Manter os endereços únicos e passar a empresa como parâmetro (`/acessos?empresa=soe-sales`).
   Menos arquivos, mas o menu continuaria adivinhando a empresa; é a origem do defeito.
3. Lembrar a última empresa visitada. Invisível para quem usa e quebra ao abrir um link direto.

## O desenho

### Menus

| Onde | Itens |
|---|---|
| ROTA (grupo) | Início · Acessos e cargos · Registros |
| Empresa com CRM | Indicadores · Pipeline · Inbox · Ligações · Contatos · Clientes · Agenda · Tarefas · Conexões · Acessos · Registros |
| Via Direta | os itens de hoje · Acessos · Registros |

- Cada item continua aparecendo só para quem tem permissão (regras de hoje, sem alteração).
- "Indicadores" é a tela de Relatórios de hoje, renomeada e posta em primeiro. Quem pode vê-la cai
  nela ao entrar na empresa; os outros continuam caindo na primeira tela permitida.
- Via Direta continua abrindo no Painel da central.

### Endereços

| Endereço | Mostra |
|---|---|
| `/acessos` | Acessos do grupo: todas as empresas que a pessoa dirige, e os cargos |
| `/registros` | Registros do grupo: como hoje, com filtro de empresa |
| `/marca/<empresa>/acessos` | As pessoas daquela empresa. Sem a parte de cargos |
| `/marca/<empresa>/registros` | Só os registros daquela empresa. Sem filtro de empresa |

- `/acessos` passa a ser do grupo em `empresaDoCaminho`; sai o desvio que escolhia Via Direta ou a
  primeira empresa.
- Na Via Direta os dois links apontam para `/marca/via-direta/acessos` e `/registros`; a guarda de
  `/marca/$marcaId` passa a aceitar essas duas telas para a Via Direta.
- Quem pode ver cada tela dentro da empresa: as mesmas condições que hoje mostram o item no menu
  (`dirige(empresa)` para Acessos; `ve(empresa, "admin", "gestor_crm")` para Registros).
- "Acessos e cargos" no grupo aparece para quem dirige ao menos uma empresa.
- Acessos e Registros dentro da empresa valem só para empresas do grupo (`tipo === "propria"`), como hoje.
- Em Acessos da empresa:
  - quem tem acesso a todas as empresas (Diretor do grupo, Implantador) aparece na lista, marcado
    "todas as empresas", sem botão de alterar ali;
  - o formulário libera acesso só para aquela empresa: sem escolher outras empresas e sem os
    cargos de grupo. Esses continuam só em `/acessos`.
- Registros do grupo mantém as empresas-cliente no filtro, como hoje: é por ali que o Implantador
  vê os erros dos clientes.
- "Indicadores" mantém o endereço `/marca/<empresa>/relatorios`; mudam só o nome e a posição.

### Seletor de empresa

- Lista as empresas do grupo (`tipo === "propria"`).
- Empresas-cliente só aparecem dentro da empresa dona delas: estando na SOE Sales, ou num cliente
  dela, o seletor mostra abaixo um grupo "Clientes da SOE Sales" (clientes da mesma marca que a
  pessoa pode abrir). Fora dali não aparecem. Assim o Implantador e a equipe de um cliente com
  mais de uma unidade continuam conseguindo trocar.
- Nas páginas do grupo o seletor continua, com o rótulo "Ir para empresa" e sem valor escolhido.
- "ROTA" sai da lista. No lugar, um link "← ROTA" acima da logo, só dentro de uma empresa e só para
  quem tem a página inicial do grupo.
- Com uma empresa só e sem acesso ao grupo, não aparece seletor nem link (como hoje).

### Página inicial

- Sem mudança. O bloco de Implantação continua com as listas de clientes, porque é a fila de
  trabalho do Implantador; ele vai para dentro da SOE Sales na entrega 4.

### Testes

`src/test/app-routing.test.tsx` hoje confirma o comportamento errado (linhas 144-153, 177-198,
245-267, 269-289). Esses casos são reescritos para o novo, e entram:

- de dentro de cada empresa, Acessos e Registros mantêm a empresa no endereço, na logo e no menu;
- o seletor não mostra "ROTA", e só mostra empresa-cliente dentro da empresa dona dela;
- nas páginas do grupo o seletor aparece sem valor escolhido;
- o formulário de Acessos da empresa não grava em outra empresa;
- `/marca/<empresa>/acessos` sem permissão mostra "sem permissão".

## Decisões minhas (Claude), para o Neto conferir

- Não criei um item "Empresas" no menu do grupo: a página inicial já tem os atalhos com as logos.
- "Indicadores" reaproveita Relatórios por enquanto, em vez de uma tela nova.
- Clientes continuam alcançáveis pelo seletor, mas só de dentro da SOE Sales.
- O bloco de Implantação da página inicial fica como está até a entrega 4.
- Em Acessos da empresa, quem tem acesso ao grupo todo aparece só para leitura.
- Registros do grupo continua mostrando erros de clientes.
- Onboarding, Relatórios separados e Configurações não aparecem no menu até existirem.

## Fica com quem constrói

- Como repartir o trabalho entre os donos de cada pasta (`AGENTS.md`: telas e rotas com o
  Antigravity, regras de menu com o Claude).
- Se as telas de Acessos e Registros recebem a empresa por propriedade ou por um componente em volta.
