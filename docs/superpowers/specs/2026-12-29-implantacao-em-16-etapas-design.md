# Implantação do CRM em 16 etapas

**Situação:** aprovado pelo Neto em 29/12/2026 e construído na versão 0.32.0 (`banco/61`). Diferença do desenho: os responsáveis são escolhidos na ficha e ainda não vêm sozinhos da venda, porque a venda não está ligada à empresa do cliente.

## Para que serve

Hoje, depois da venda, a implantação de um cliente da SOE Sales anda por tarefas soltas. Ninguém vê num lugar só
em que ponto cada cliente está, o que falta e quem está cuidando. Este desenho cria a ficha de implantação: as 16
etapas de cada cliente, com responsável, travas e um painel de todos os clientes.

É a peça que faltava para ligar três números da página inicial, hoje marcados "ainda não ligado": "As 16
etapas", "Clientes em entrada" e "Treinamentos em andamento".

## O que já existe e será aproveitado

| Assunto                          | O que existe                                                               | Onde       |
| -------------------------------- | -------------------------------------------------------------------------- | ---------- |
| Cliente, plano e cobrança        | Painel "Clientes e CRMs", com a ficha de cada cliente                      | `banco/20` |
| Quem administra os CRMs          | Diretor do grupo, Implantador e direção da SOE Sales (`gere_crms`)         | `banco/20` |
| Responsáveis escolhidos na venda | Partes da venda ("Implantação do CRM", "Treinamento", "Acompanhamento")    | `banco/28` |
| Cinco passos conferidos sozinhos | Módulo ligado, funil ativo, diretor com acesso, setor com equipe, WhatsApp | `banco/10` |
| Tarefas e avisos                 | Tarefas por pessoa, usadas nos avisos de consumo e do rodízio              | `banco/59` |

A tabela `empresa_onboarding` do texto colado em 29/12/2026 não é criada como veio: ela guardava a lista num
campo solto, sem regra de quem lê nem de quem marca. O que ela pedia (etapa atual, responsável de CS e de
implantação, lista de conferência e motivo de bloqueio) está neste desenho.

## As 16 etapas

A lista abaixo é proposta minha, montada com o que o sistema já tem. Os quatro grupos são os que o Neto definiu.
"Sozinha" quer dizer que o sistema confere e marca, sem ninguém clicar.

| Nº  | Grupo                        | Etapa                                     | Como é marcada |
| --- | ---------------------------- | ----------------------------------------- | -------------- |
| 1   | Cadastro Base                | Dados do cliente recebidos                | Pessoa         |
| 2   | Cadastro Base                | Plano e módulos ligados                   | Sozinha        |
| 3   | Cadastro Base                | Direção do cliente com acesso             | Sozinha        |
| 4   | Cadastro Base                | Equipe do cliente cadastrada              | Pessoa         |
| 5   | Operação                     | Funil e etapas configurados               | Sozinha        |
| 6   | Operação                     | Campos do card e motivos de perda         | Pessoa         |
| 7   | Operação                     | Distribuição de leads (rodízio)           | Pessoa         |
| 8   | Operação                     | Contatos antigos importados               | Pessoa         |
| 9   | Atendimento                  | Número de WhatsApp conectado              | Sozinha        |
| 10  | Atendimento                  | Regra de quando ninguém responde          | Pessoa         |
| 11  | Atendimento                  | Boas-vindas automática                    | Sozinha        |
| 12  | Atendimento                  | Agente de IA                              | Sozinha        |
| 13  | Integrações e Personalização | Formulário ou página de captação          | Sozinha        |
| 14  | Integrações e Personalização | Conexão de anúncios                       | Pessoa         |
| 15  | Integrações e Personalização | Treinamento da equipe                     | Pessoa         |
| 16  | Integrações e Personalização | Entrega: cliente confirma que está usando | Pessoa         |

## Regras

- **Uma ficha por cliente.** Nasce junto com o CRM do cliente. Os clientes que já existem ganham a ficha, com as
  etapas "sozinhas" já conferidas.
- **Cada etapa tem uma situação:** pendente, feita ou não se aplica (por exemplo, agente de IA para quem não
  contratou). Guarda quem marcou, quando e uma observação.
- **Etapa "sozinha" ninguém marca à mão.** Se o WhatsApp cair depois, a etapa volta a pendente sozinha. A única
  ação de pessoa nela é "não se aplica".
- **Travas.** Um grupo só abre quando o anterior terminou. A etapa 16 só abre com todas as outras feitas ou
  marcadas "não se aplica". O Diretor do grupo e o Implantador podem liberar um grupo antes, com motivo escrito.
- **Parada.** Quem cuida pode marcar "parada" com o motivo (por exemplo, "cliente não enviou os dados"). A
  implantação parada aparece destacada no painel.
- **Responsáveis.** Dois por ficha: implantação e acompanhamento (CS). Vêm da venda, quando foram escolhidos
  nela. Quem administra os CRMs pode trocar.
- **Fim.** Ao marcar a etapa 16, a implantação fica concluída, com a data. O responsável de CS recebe a tarefa
  "Acompanhar o cliente".

## Telas

- **Painel "Clientes e CRMs", aba nova "Implantação":** uma linha por cliente, com a barra das 16 etapas, a etapa
  em que está, os responsáveis, há quantos dias começou e se está parada. Filtro por responsável e por situação.
- **Ficha do cliente, seção nova "Implantação":** as 16 etapas nos quatro grupos, com o botão de marcar, a
  observação, as travas e o motivo da parada.
- **Dentro da empresa cliente:** a direção do cliente vê "Sua implantação", só para leitura: o que já foi feito
  e o que falta. Sem observações internas.
- **Página inicial:** "As 16 etapas" (clientes em implantação e etapas feitas), "Clientes em entrada"
  (implantações não concluídas) e "Treinamentos em andamento" (clientes na etapa 15) passam a mostrar número.

## Quem vê e quem mexe

- Marca etapa, troca responsável e marca parada: quem administra os CRMs e os dois responsáveis da ficha.
- Libera trava: Diretor do grupo e Implantador.
- A direção do cliente só lê a própria ficha, sem observações.
- Nenhum valor aparece nesta parte.

## Caminhos considerados

1. **Lista fixa de 16 etapas no banco, igual para todos (escolhido).** Simples de conferir e de comparar entre
   clientes. Custo: mudar a lista pede uma mudança no banco.
2. **Lista montada pela tela, diferente por empresa.** Serve para os fluxos das outras empresas do grupo, mas é
   muito mais trabalho e a SOE Sales tem um padrão só. Fica para quando entrarem os outros fluxos.
3. **Só tarefas, sem ficha.** É o que há hoje, e não mostra o todo.

## Fora desta parte

- **Parte 2:** formulário enxuto que o cliente preenche por um link, só com os dados que vêm dele. Marca a etapa 1.
- **Parte 3:** avisos por papel a cada etapa e gatilhos pelo Google Agenda (reunião de treinamento, por exemplo).
- Fluxos de entrada das outras empresas (SOE, ViagemAds, Studio UFO, Via Direta).
- Geração do contrato pelo Luan e cobrança pelo Asaas.

## Como será provado

Banco descartável, antes de ir ao banco de teste: ficha nasce com o cliente; etapa "sozinha" acompanha o dado
real e não aceita marcação à mão; trava de grupo e da etapa 16; liberação só por quem pode; a direção do cliente
lê a própria e não a do vizinho, sem observações; conclusão cria a tarefa do CS. Testes de tela para o painel e
para a ficha.
