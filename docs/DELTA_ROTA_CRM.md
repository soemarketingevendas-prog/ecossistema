# DELTA ROTA CRM: o que existe, o que falta e o que cada etapa acrescenta

Atualizado em 31/12/2026, sobre a versão 0.41.0. Números medidos no banco de **teste** e no ramo `teste`.
Continua o [comparativo de 29/12](CRM_ROTA_COMPARATIVO.md). `banco-ecossistema-v3.txt` é o `banco/01`: não rode de novo.

## Situação das etapas

| Etapa                  | Situação                                                  | Muda o que já existe? |
| ---------------------- | --------------------------------------------------------- | --------------------- |
| 1. Matriz de acesso    | Provada no banco de teste, com a tela do limite por etapa | Não                   |
| 2. Empresas e anúncios | Proposta abaixo, não construída                           | Não                   |
| 3. Contratos do CRM    | Proposta abaixo, não construída                           | Não                   |
| 4. Relatório           | Este arquivo, atualizado a cada etapa                     | Não                   |

## Contagem

| Item                                 | Antes | Nesta entrega | Se 1, 2 e 3 forem aprovadas (estimativa) |
| ------------------------------------ | ----: | ------------: | ---------------------------------------: |
| Tabelas                              |   100 |             1 |                                       +7 |
| Colunas novas em tabelas antigas     |     – |             0 |                                        0 |
| Tabelas sem regra de acesso (RLS)    |     0 |             0 |                                        0 |
| Políticas RLS                        |   155 |             7 |                             cerca de +12 |
| Funções no banco                     |   274 |             3 |                             cerca de +10 |
| Arquivos de teste das telas e regras |    59 |             2 |                              cerca de +4 |
| Provas de isolamento por pessoa      |     0 |           104 |                        crescem por etapa |
| Arquivos novos                       |     – |            12 |                                          |
| **Apagados ou renomeados**           |     – |         **0** |                                    **0** |

Arquivos novos: `docs/DELTA_ROTA_CRM.md`, `banco/conferir-isolamento.sql`, `banco/71` e `banco/72` com os dois ensaios, `etapas-do-acesso` (regra, dados, tela e dois testes) e o desenho de ganhos em `docs/superpowers/specs/`. Recebeu linhas: `banco/README.md`.

## 1. Matriz de acesso

O que cada pessoa **lê de verdade** no banco de teste, medido entrando como ela.

| Pessoa           | Empresas                          | Leads e oportunidades               | Painel de tráfego | Repasses | Valores dos CRMs | Vê a ROTA |
| ---------------- | --------------------------------- | ----------------------------------- | ----------------- | -------- | ---------------- | --------- |
| Matias           | Todas                             | Todos                               | Sim               | Sim      | Sim              | Sim       |
| Neto             | Todas                             | Todos                               | Sim               | Sim      | Não              | Sim       |
| Jennifer         | SOE, Studio UFO, ViagemAds        | Todos dessas empresas               | Sim               | Não      | Não              | Não       |
| Luiz             | SOE Sales, ViagemAds              | Só os dele e os sem dono            | Não               | Não      | Não              | Não       |
| Elisandra        | Studio UFO                        | Só os dela e os sem dono            | Não               | Não      | Não              | Não       |
| Luan             | As sete                           | Só quem já comprou                  | Não               | Sim      | Sim              | Não       |
| Karoline         | As sete                           | Nenhum; clientes pela tela Clientes | Não               | Não      | Não              | Não       |
| Cauã             | SOE, Studio UFO                   | Nenhum                              | Sim               | Não      | Não              | Não       |
| Adalberto, Vitor | ViagemAds                         | Nenhum                              | Sim               | Não      | Não              | Não       |
| Rui              | SOE, Studio UFO, ViagemAds        | Nenhum                              | Não               | Não      | Não              | Não       |
| Eduardo          | SOE                               | Nenhum                              | Não               | Não      | Não              | Não       |
| Cliente (prova)  | Só a dele, com a marca que vendeu | Só os dele                          | Não medido        | Não      | Não              | Não       |

### Cada nível pedido

| Nível         | Situação           | Onde                                                                              |
| ------------- | ------------------ | --------------------------------------------------------------------------------- |
| Usuário       | Pronto             | `acessos`, uma linha por pessoa e empresa                                         |
| Empresa       | Pronto e provado   | `pode()`, `sou_da_empresa()`                                                      |
| Módulo        | Pronto por empresa | `empresa_modulos`. Por pessoa, quem separa é o departamento, com "ver" ou "mexer" |
| Etapa         | Pronto no banco    | No banco de teste (`banco/71`); falta a tela                                      |
| Campo         | **Só por tabela**  | Pix e contato do instrutor, repasse e cobranças ficam em tabelas à parte          |
| Marca própria | Pronto e provado   | `ve_rota()`; o cliente recebe só a marca que vendeu para ele                      |

### Decidido pelo Neto em 01/01/2027, aplicado no banco de teste (`banco/72`)

- **Rui e Eduardo (desenho)** não abrem captação nem tráfego. A tela do que cada um recebe ainda não existe.
- **Luan** não lê conversas nem leads: fica com a parte financeira e com quem já comprou, nas sete empresas.

### Dinheiro: contratos e ganhos (`banco/73`, telas na 0.44.0)

- 6 tabelas novas, todas com regra de acesso. Total no teste depois do `73`: 107 tabelas, 176 políticas e 291 funções.
- Contratos, cobranças e formas de pagamento: só a direção do grupo e o financeiro. O Implantador não lê.
- Cada pessoa lê só os próprios ganhos e não define a própria forma de pagamento.

### Limite por etapa: pronto no banco de teste (`banco/71`)

Uma tabela, `acesso_etapas`, com as etapas que **aquela pessoa** vê naquela empresa. Vazia, nada muda para ninguém.
1 tabela, 1 função e 4 políticas; 3 delas só restringem, em `negocios`. Nenhuma regra antiga foi tocada.
Provas: 15 no ensaio e as 88 de isolamento repetidas depois da mudança. A tela é o botão "Etapas do funil", em Acessos (0.42.0).

- A pessoa só vê, cria e move oportunidade **entre as etapas marcadas**. Para entregar a outra pessoa, marque também a etapa de entrega.
- O contato e as tarefas continuam visíveis, e os totais da página inicial contam todas as etapas.

Limite por **campo** fica para um caso real: o banco esconde linhas, não colunas. Esconder um campo pede tabela à parte
ou mudar as telas que já leem aquele campo.

## 2. Empresas, ativos digitais e anúncios

| Pedido                           | Hoje                                                     | Falta                                   |
| -------------------------------- | -------------------------------------------------------- | --------------------------------------- |
| Empresas, membros e escopos      | Pronto: Clientes e CRMs, Acessos, departamentos          | Nada                                    |
| Sites, páginas, redes            | Só a landing page de campanha                            | Cadastro por cliente                    |
| Contas de anúncio                | Só o endereço do gerenciador, em `cliente_gerenciadores` | Conta por plataforma, com o número dela |
| Investimento                     | Digitado por campanha **da empresa do grupo**, por mês   | Por **cliente fechado** e por dia       |
| Cliques                          | Só os da landing page                                    | Os do anúncio                           |
| Conversas iniciadas pelo anúncio | Não existe                                               | Tudo                                    |
| Orçamento contra retorno         | Retorno existe por campanha; orçamento, não              | Orçamento por conta e mês               |

**Proposta:** 3 tabelas e 2 telas novas.

| Tabela               | Guarda                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `ativos_digitais`    | Site, página, rede ou conta de anúncio de um cliente, com endereço e plataforma. Nunca senha |
| `anuncio_metricas`   | Por conta e dia: investimento, cliques, conversas e leads                                    |
| `anuncio_orcamentos` | Por conta e mês: quanto foi combinado gastar                                                 |

O retorno sai do cruzamento com as vendas do cliente, quando o CRM dele estiver na ROTA. Sem isso, o valor é digitado.
Os números entram à mão ou por planilha no começo. Puxar sozinho depende do aplicativo do grupo na Meta e da conta de
desenvolvedor do Google. O gestor de tráfego vê só os clientes dele, pela regra que a tela Clientes já usa.

## 3. Contratos do CRM, com a Vértice como referência

O repositório `verticecompany/crmverticecompany`, que em 29/12 respondia "não encontrado", hoje abre: 3.115 arquivos, com
mudanças no próprio dia 31/12. Ele **não declara licença**: serve para entender função, e nenhum código é copiado.

| Assunto              | Na ROTA                                                                    | Na Vértice                                    | Falta na ROTA                              |
| -------------------- | -------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------ |
| Inbox e WhatsApp     | `src/integracoes/whatsapp/contrato.ts`, trocável por fornecedor            | `wbot`, `api_oficial/`                        | Conector da API oficial                    |
| Filas                | No banco, com reserva e agendador de um minuto                             | Redis e servidor ligado                       | Nada agora                                 |
| Avisos que chegam    | WhatsApp, Google, Meta e outras, com conferência de origem e sem repetir   | Vários controladores                          | Asaas, quando houver conta                 |
| Avisos que saem      | Não existe                                                                 | `PlatformWebhook` e `PlatformWebhookDelivery` | Cadastro do endereço e fila com repetição  |
| IA de vários modelos | Contrato `Provedor` pronto, com Claude e o simulado                        | Claude, Gemini, Grok, Groq e modelo próprio   | Escolha por empresa e os outros conectores |
| Limites por empresa  | Mensagens e IA valem; disparos só tem a conta, porque o disparo não existe | Também usuários, espaço, SMS e excedente      | Espaço de arquivos                         |

**Proposta:** 3 tabelas (`ia_modelos`, com a escolha por empresa; `avisos_saida` e `avisos_saida_envios`) e um conector de IA
por provedor contratado, no contrato `Provedor` que já existe. Os contratos de inbox, filas e cotas não mudam.
Cada provedor de IA novo pede uma chave própria no Supabase e o advogado conferir o envio das conversas a ele.

## 4. Como repetir a prova

Abra `banco/conferir-isolamento.sql` no editor SQL do banco de **teste** e rode. "TUDO CERTO: 104 provas" é o resultado bom.
Ele termina em erro de propósito, para desfazer o login de cliente que cria só para a prova.

Cobre 8 logins: empresas visíveis, contatos, oportunidades, conversas, ROTA, acessos dos outros, repasses, valores dos CRMs,
marca própria e tentativa de mudar oportunidade de outra empresa.
**Não cobre:** arquivos das conversas, instrutor e aluno, inclusão de registro em outra empresa e as telas.
