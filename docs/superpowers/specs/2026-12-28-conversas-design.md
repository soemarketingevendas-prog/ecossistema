# Conversas — desenho

Data: 28/12/2026 · Situação: aprovado pelo Neto em 28/12/2026. Parte 1 construída na 0.25.0 e parte 2 na 0.26.0; parte 3 a construir

## Para que serve

O Inbox já existe: lista de conversas, envio de texto e arquivo, assumir, encerrar, ligar e criar oportunidade.
O que falta é ligar a conversa ao resto do funil e dar ao time ferramentas para atender rápido e à direção
para acompanhar. São três partes, entregues nesta ordem. Cada uma funciona sozinha.

**Dependência:** nada do WhatsApp foi testado com número real. Faltam os quatro segredos do WhatsApp no
Supabase, que só o Neto coloca. As três partes podem ser construídas e ensaiadas com mensagens simuladas; a
validação de verdade espera esse número.

## Parte 1 — Lead do WhatsApp vira card (0.25.0)

### Formas avaliadas

1. **Pelo código da campanha na primeira mensagem (escolhida).** A landing page já abre o WhatsApp com
   "(código X)". Quando essa mensagem chega, o sistema sabe de qual campanha veio.
2. Toda conversa nova vira card. Simples, mas enche o funil de fornecedor, engano e cobrança.
3. O vendedor cria a oportunidade à mão. Já existe e continua valendo para quem chega sem código.

### Como funciona

- Chegou a primeira mensagem de uma conversa com o código de uma campanha ligada: o contato entra pela
  campanha como se tivesse enviado o formulário. Vira card no funil e na etapa da campanha, cai no vendedor
  da vez do rodízio, e esse vendedor já fica como atendente da conversa e é avisado.
- Quem já é contato com dono continua com o dono, como no formulário.
- Sem código, nada muda: a conversa fica sem atendente e o botão "Criar oportunidade" continua lá.
- No painel de tráfego esses leads aparecem na campanha, com a origem "WhatsApp".
- **Autorização:** não há caixinha de aceite numa conversa. Fica registrado que a pessoa iniciou o contato pelo
  WhatsApp e quando. Ela não entra na lista de ofertas. Esse texto entra na conferência do advogado, que já
  está pendente.

## Parte 2 — Atender mais rápido (0.26.0)

- **Respostas rápidas:** textos prontos por empresa, criados pela direção e pelo gestor comercial. No campo
  da mensagem, digitar "/" mostra a lista; escolher preenche o texto, que a pessoa ainda pode mudar.
- **Transferir pela tela:** o banco já sabe transferir com motivo; falta o botão. Escolhe-se o setor ou a
  pessoa e escreve-se o motivo, que fica na conversa como nota interna.
- **Filtros novos:** "Sem atendente" e "Encerradas", ao lado de Todas, Não lidas e Minhas.
- **Janela de 24 horas** (só no WhatsApp oficial): passado esse prazo desde a última mensagem do cliente, o
  campo avisa que só mensagem-modelo pode ser enviada.

## Parte 3 — Supervisão (0.27.0)

- Cada conversa mostra há quanto tempo o cliente espera resposta.
- A empresa define o limite de espera (por exemplo, 15 minutos). Acima dele, a conversa fica destacada.
- Quadro para a direção e o gestor comercial: esperando resposta, acima do limite, em atendimento,
  encerradas hoje, e os mesmos números por atendente. Só números e nomes de atendentes.

## Banco

- Parte 1: arquivo novo que faz a mensagem de entrada com código passar pela campanha, e o registro de que o
  contato começou pela conversa.
- Parte 2: arquivo novo com as respostas rápidas por empresa.
- Parte 3: arquivo novo com o limite de espera por empresa e a consulta do quadro.
- Cada parte tem também o seu arquivo de dados fictícios, só para o teste.

## Fora desta entrega

- Mensagem de boas-vindas automática e passar o lead adiante quando ninguém responde: entram com as Automações.
- Agentes de IA respondendo: entram com Automações e IA.
- Mensagens agendadas, grupos, modelos interativos, pesquisa de satisfação e leitura de sentimento.
- Reagir, editar e apagar mensagem: dependem do que o provedor de WhatsApp aceitar, a ver com o número real.
- Instagram, Messenger e chat do site: só o WhatsApp nesta etapa.

## Como será conferido

- Ensaio do banco: mensagem com código vira card e cai no vendedor da vez; sem código, não vira; campanha
  desligada, não vira; mensagem repetida não cria dois cards; quem pode criar resposta rápida; contas do quadro.
- Testes das telas: lista de respostas rápidas, transferência, filtros, aviso das 24 horas, quadro.
- No site de teste: com mensagens simuladas. Com número real, quando os segredos estiverem no Supabase.
