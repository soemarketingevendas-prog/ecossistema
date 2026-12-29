# Planos de revenda e limites de consumo

**Situação:** aprovado pelo Neto em 29/12/2026 e construído na versão 0.31.0 (`banco/59`). A situação do cliente numa palavra já existia no painel e não precisou ser feita.

## De onde veio

O Neto colou um texto de banco com seis tabelas novas: planos de revenda, assinatura por empresa, consumo
mensal, origem do lead, consentimento por canal e onboarding em 16 etapas. Este desenho cobre os planos e os
limites. Antes de desenhar, o texto foi comparado com o que o banco de teste já tem.

## O que o texto pede e o que já existe

| Pedido no texto                       | Já existe                                                              | Onde             | O que falta                                               |
| ------------------------------------- | ---------------------------------------------------------------------- | ---------------- | --------------------------------------------------------- |
| Plano com preço, usuários e canais    | `planos`, com mensalidade, implantação, usuários, canais e módulos     | `banco/20`       | Nada                                                      |
| Assinatura da empresa                 | `licencas` (plano, extras, vencimento, período de teste) e `cobrancas` | `banco/20`       | Situação da cobrança numa palavra só; ligação com o Asaas |
| Limite de mensagens e de IA por mês   | `cotas` por empresa e `consumos` por mês                               | `banco/56`       | Ninguém soma o consumo ainda; limite padrão no plano      |
| Origem do lead (campanha, UTM)        | `captacao_envios` e a consulta `negocio_origens`                       | `banco/30`, `56` | Nada                                                      |
| Aviso repetido não gera lead repetido | Um lead por aviso de cada entrada                                      | `banco/32`       | Nada                                                      |
| Consentimento e saída por canal       | Aceite guardado em cada envio; `descadastros` por canal                | `banco/30`, `56` | Tela do descadastro (pendência já anotada)                |
| Onboarding em 16 etapas               | Não existe                                                             |                  | Tudo. Entrega própria, com desenho próprio                |

Conclusão: **nenhuma das seis tabelas do texto será criada como está.** Cinco repetiriam o que já existe, sem
regra de acesso. A sexta (onboarding) fica para um desenho próprio.

## Objetivo

O limite do plano passar a valer de verdade: o sistema conta as mensagens e o uso da IA de cada empresa no mês,
mostra o consumo e para o que é automático quando o limite acaba.

## Fora deste desenho

- Cobrança automática pelo Asaas: espera a conta do Asaas.
- Disparo em massa: não existe ainda; o contador dele já está pronto para quando existir.
- Planos diferentes por empresa revendedora: hoje os planos são do grupo. Entra quando houver uma segunda revenda.
- Onboarding em 16 etapas.

## O que não pode acontecer

- Um vendedor ser impedido de responder um cliente porque o limite acabou.
- Uma empresa ver o consumo ou o preço de outra.
- O cliente da revenda ver o preço do plano.

## Caminhos considerados

1. **Criar as tabelas do texto.** Dois lugares para a mesma informação, e tabelas abertas a qualquer login. Descartado.
2. **Limite só por empresa, como está hoje no `56`.** Funciona, mas quem vende teria de digitar o limite cliente por cliente.
3. **Limite padrão no plano, com exceção por empresa (escolhido).** O plano traz o limite de mensagens e de IA; a
   cota da empresa, quando preenchida, vale no lugar. É o que o texto pede, usando as tabelas que já existem.

## Como fica

**No plano.** Dois campos novos: mensagens por mês e uso de IA por mês. Vazio = sem limite. Os três planos atuais
nascem vazios; o Neto preenche na tela.

**Na empresa.** O limite vem do plano. Quem administra os CRMs pode pôr um limite diferente para um cliente.

**O que conta.**

- Mensagens: cada mensagem que sai pelo WhatsApp, de pessoa, de automação ou da IA.
- IA: o que o provedor informa de uso em cada resposta do agente.

**Quando o limite acaba.**

- Pessoas continuam enviando e recebendo normalmente. O consumo passa do limite e fica marcado.
- Boas-vindas automáticas deixam de sair, com o motivo anotado na automação.
- O agente de IA para de responder e passa a conversa para uma pessoa, com o motivo "Limite do plano".
- No mês seguinte tudo volta sozinho.

**Avisos.** Ao chegar a 80% e ao acabar, uma tarefa para a direção da empresa e outra para quem administra os
CRMs. Uma vez por mês cada uma.

**Telas.**

- Painel de clientes: nos planos, os dois limites; em cada cliente, o consumo do mês, o limite que vale e o campo
  da exceção.
- Em cada cliente, a situação numa palavra: Em teste, Em dia, Atrasada ou Suspensa. Vem do que já existe (período de
  teste, cobrança vencida, empresa suspensa); não é digitada.
- Dentro da empresa, na tela Automações: "Consumo do mês", com mensagens e IA, sem nenhum preço.

**Quem vê o quê.** Limite e consumo: quem administra os CRMs e a direção da própria empresa. Preço: só quem já vê
valores hoje.

## Decisões que ficam com quem constrói

- Em que ponto do envio a mensagem é contada, desde que conte uma vez só.
- Unidade do uso de IA mostrada na tela.
- Número do arquivo novo em `banco/` (o próximo livre é o 58).

## Como conferir

- Ensaio local: conta uma vez por mensagem; limite do plano e exceção da empresa; pessoa envia além do limite;
  boas-vindas e IA param; aviso sai uma vez; empresa B não vê o consumo da A.
- No site de teste: pôr um limite baixo na Auto Escola Exemplo, simular mensagens e ver o consumo, o aviso e a IA
  passando a conversa.
