# DELTA_ROTA — entrada por empresa (0.14.0)

27/12/2026, ramo `entrada-rota`, a partir do que está no site de teste (`48c6301`).
**No site de teste desde 27/12/2026**, com o `banco/22` no banco de teste e a chave ligada só lá. A produção não mudou.

## Contagem

| Item                                  | Novos | Quais                                                                                  |
| ------------------------------------- | ----: | -------------------------------------------------------------------------------------- |
| Telas                                 |     1 | Entrada por empresa, com a janela "Nova empresa do grupo" dentro dela                  |
| Rotas                                 |     1 | `/entrada`, que aceita `?empresa=soe-sales`                                            |
| Campos na tela                        |     4 | E-mail, Senha, Nome da empresa, Cor na tela de entrada                                 |
| Campos no banco                       |     0 |                                                                                        |
| Tabelas                               |     0 |                                                                                        |
| Valores de enum (cargos)              |     0 |                                                                                        |
| Módulos                               |     0 |                                                                                        |
| Regras de acesso (RLS)                |     0 | Nenhuma criada, mudada ou retirada                                                     |
| Funções no banco                      |     1 | `criar_empresa_do_grupo(nome, cor)`, em `banco/22-empresa-do-grupo.sql`                |
| Permissões                            |     1 | Executar essa função: liberada a quem entrou, e ela recusa quem não é Diretor do grupo |
| Chaves de ligar e desligar            |     1 | `VITE_ENTRADA_POR_EMPRESA`: só `1` liga; sem ela, desligada                            |
| Adaptadores                           |     1 | `idDe()`: troca os nomes dos anexos pelos ids do banco                                 |
| Testes                                |    20 | `src/modulos/base/testes/entrada.test.tsx`                                             |
| **Rotas, telas ou tabelas retiradas** | **0** |                                                                                        |

**Arquivos novos (8):** `DELTA_ROTA.md`, `banco/22-empresa-do-grupo.sql`, `src/lib/chaves.ts`, `src/routes/entrada.tsx`,
`src/modulos/base/regras/entrada.ts`, `src/modulos/base/telas/entrada.tsx`, `src/modulos/base/testes/entrada.test.tsx`
e `docs/superpowers/specs/2026-12-27-entrada-por-empresa-design.md`.

**Arquivos que já existiam e receberam linhas (9):**

| Arquivo                                                                   | O que mudou                                                           |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `src/routes/_authenticated/route.tsx`                                     | Quem não entrou vai para `PORTA`, que é `/auth` com a chave desligada |
| `src/hooks/use-sair.ts`                                                   | O mesmo, ao sair                                                      |
| `src/demonstracao/banco.ts`                                               | A demonstração passa a lembrar que a pessoa entrou e a criar empresa  |
| `src/routeTree.gen.ts`                                                    | Lista de rotas, gerada pelo sistema                                   |
| `package.json`                                                            | Versão 0.14.0                                                         |
| `banco/README.md`, `docs/MANUAL.md`, `docs/PENDENCIAS.md`, `docs/ROTA.md` | Documentação                                                          |

## O que foi pedido e onde ficou

| Pedido                       | Como ficou                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Seletor de marca/empresa     | Sete empresas com logo e cor, tiradas de `src/marcas`. Marca nova ali aparece sozinha                                                      |
| Login contextualizado        | O cartão assume a cor da empresa. Depois de entrar, abre a empresa escolhida só se o banco liberar; senão, abre o Início                   |
| Preview de módulos           | Antes de entrar, só os módulos de base (CRM; na Via Direta, também Aulas). Depois, os que o banco diz que estão ligados para aquela pessoa |
| Cadastro aditivo no registry | "Nova empresa do grupo", só para o Diretor do grupo e só depois de entrar. Nasce com CRM, dois funis e o padrão para vender a clientes     |
| RLS por `empresa_id`         | Intacto. Escolher a empresa na tela não dá acesso a nada                                                                                   |

**Dois pontos do composto ficaram de fora, por segurança:**

- **"Perfil de entrada"** no login: o cargo vem do cadastro em Acessos. Se a pessoa escolhesse, qualquer um se diria diretor.
- **Criar empresa sem ter entrado:** qualquer visitante do site criaria empresas.

Os endereços `crm.<marca>.exemplo.br` também não aparecem: os domínios ainda não foram definidos.

## (a) O que já existe

`banco-ecossistema-v3.txt` é o nosso `banco/01-base-v3.sql`. **Não rode de novo:** o começo dele apaga as tabelas antigas.
Todas as tabelas dele já estão aqui, e o sistema já foi além, com os arquivos `02` a `21`.

| Nos anexos                                        | No sistema                                                 |
| ------------------------------------------------- | ---------------------------------------------------------- |
| Pipeline, Inbox, Relatórios, Clientes, Agenda     | `/marca/<empresa>/...`                                     |
| Várias empresas, cada uma com cor, logo e módulos | `src/marcas`, `empresa_modulos`, `minhas_empresas()`       |
| Acessos por cargo e empresa                       | `/acessos` e `/marca/<empresa>/acessos`                    |
| Marcas e módulos, Empresas, Revenda de CRM        | Painel Clientes e CRMs. Falta o domínio próprio do cliente |
| Funil da Via Direta                               | `/funil`                                                   |
| Busca e perfil do instrutor                       | `/encontrar-instrutor`, `/instrutores/<id>`                |
| Cadastro do instrutor                             | `/instrutores`. Falta o envio de documentos por convite    |
| Agenda, aulas e validação                         | `/agenda`, `/aulas`, `/minhas-aulas`                       |
| Nova venda e pacotes                              | `/vendas`                                                  |
| Repasses                                          | `/repasses`                                                |
| Painel gerencial da Via Direta                    | `/painel`                                                  |

## (b) O que é novo ou complementar

**Feito nesta entrega:** a entrada por empresa e criar empresa do grupo pela tela.

**Só nos anexos. Não foi criado, porque cada um é uma entrega própria:**

| Item                                                              | Anexo           | Depende de                      |
| ----------------------------------------------------------------- | --------------- | ------------------------------- |
| Follow-up automático e Automações                                 | PDF ROTA, Telas | Fluxos e agentes de IA          |
| Tráfego (Meta e Google)                                           | PDF ROTA, Telas | Contas de anúncio               |
| Calendário de publicações e Presença digital                      | PDF ROTA, Telas | Desenho                         |
| Financeiro, comissões e Asaas                                     | PDF ROTA, Telas | Conta no Asaas                  |
| Ciclos e vencimentos de clientes                                  | PDF ROTA        | Desenho                         |
| Domínio e login próprios de cada empresa                          | PDF ROTA        | Definir os domínios             |
| Autoescolas como parceiras                                        | PDF ROTA        | Decisão da Via Direta           |
| Ranking, índice de aprovação, recompra e nota mínima do instrutor | PDF Via Direta  | Começar a registrar esses dados |
| Mapa na busca, perfil público e QR do instrutor                   | PDF Via Direta  | Desenho                         |
| Código de indicação e crédito de recompra com validade            | PDF Via Direta  | Regra comercial                 |
| Parcelamento no cartão                                            | PDF Via Direta  | Asaas e o número de parcelas    |
| Exportar funil e repasses                                         | PDF Via Direta  |                                 |

## (c) Conflitos de nome e de enum

Em todos vale o que já está no sistema.

**Empresas** (o adaptador entende os dois):

| Nos anexos             | No sistema             |
| ---------------------- | ---------------------- |
| `viadireta`            | `via-direta`           |
| `soesales`             | `soe-sales`            |
| `ufo`                  | `studio-ufo`           |
| `elevalto`, "Elevalto" | `elevauto`, ElevAuto   |
| "SOE Marketing"        | `soe`, SOE             |
| "Viagem Ads"           | `viagemads`, ViagemAds |
| Elevare não aparece    | `elevare`              |

**Cargos** (enum `perfil`, com 18 valores):

| Nos anexos            | No sistema                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `marca`, `empresa`    | `admin`                                                                                                                               |
| `vend`                | `comercial`                                                                                                                           |
| `sup`, `fin`          | `suporte`, `financeiro`                                                                                                               |
| `ins`, `alu`          | `instrutor`, `aluno`                                                                                                                  |
| `super`, `gestor_crm` | Iguais; na tela, "Diretor do grupo" e "Implantador"                                                                                   |
| Não aparecem          | `gestor_comercial`, `trafego`, `estrategista`, `consultor`, `socio`, `supervisor`, `cs`, `social_media`, `treinador`, `personalizado` |

**Módulos:** o banco tem `crm`, `conversas`, `agenda`, `followup`, `anuncios` e `aulas`.

| Nos anexos                                       | No sistema                                |
| ------------------------------------------------ | ----------------------------------------- |
| `trafego`                                        | `anuncios`                                |
| `pacotes`                                        | `aulas`                                   |
| `clientes`                                       | É uma tela do `crm`, não um módulo        |
| `revenda`                                        | É o painel Clientes e CRMs                |
| `financeiro`, `asaas`, `publicacoes`, `presenca` | Não existem. Entram quando a tela existir |

**Etapas e situações:**

| Assunto            | Nos anexos                                                  | No sistema                                                   |
| ------------------ | ----------------------------------------------------------- | ------------------------------------------------------------ |
| Funil das empresas | 7 etapas, com "Reunião/Proposta" e "Negociação"             | 12 etapas no modelo Venda. Cada empresa muda as suas na tela |
| Funil Via Direta   | "Novo lead", "Proposta enviada"; sem Perdido                | "Novo", "Proposta" e Perdido                                 |
| Instrutor          | "Novo interessado"; sem suspenso                            | `interessado` e `suspenso`                                   |
| Aulas              | "Aguardando aluno/instrutor", "A repassar", "Repasse feito" | `aguardando_validacao`; o repasse tem situação própria       |

**Regras de negócio que divergem:**

- **Repasse da Via Direta:** o PDF fala em divisão automática no Asaas. A decisão do Neto é receber tudo e repassar depois.
- **Cores:** SOE, SOE Sales, Studio UFO e Via Direta têm tons diferentes entre os anexos e `temas.css`. Vale o `temas.css`.

## Antes de ligar

1. Rodar `banco/22-empresa-do-grupo.sql` no banco do site. Sem ele, a entrada funciona, mas criar empresa dá erro.
2. Definir `VITE_ENTRADA_POR_EMPRESA=1` na Vercel, só no ramo desejado, e publicar de novo.

**Voltar atrás:** tire a variável e publique de novo. A tela `/auth` continua intacta. Empresa já criada não some:
desative em `empresas.ativa`.

## Limites conhecidos

- Empresa criada pela tela aparece com o nome escrito e, por dentro, com as cores do grupo, até ganhar logo e um
  bloco em `temas.css`. A cor escolhida vale na tela de entrada, depois do login.
- Antes do login, a lista mostra só as marcas prontas em `src/marcas`: a empresa nova só aparece para quem já entrou.
