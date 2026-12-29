# Automações e IA — desenho

Data: 29/12/2026 · Situação: aprovado pelo Neto em 29/12/2026. Parte 1 construída na 0.28.0 e parte 2 na 0.29.0; parte 3 a construir

## Para que serve

Hoje tudo na ROTA depende de alguém clicar. O lead chega, cai no vendedor da vez e fica esperando a pessoa
ver. Esta entrega faz o sistema agir sozinho em três momentos: quando o lead chega, quando ninguém responde e,
por último, com um agente de IA atendendo a primeira conversa. São três partes, entregues nesta ordem. Cada
uma funciona sozinha.

**Dependências:**

- Nada do WhatsApp foi testado com número real. Faltam os quatro segredos do WhatsApp no Supabase, que só o
  Neto coloca. As partes 1 e 2 podem ser construídas e ensaiadas com mensagens simuladas.
- A parte 3 precisa da chave de um provedor de IA, que só o Neto coloca no Supabase, e tem custo por mensagem.

## O serviço que fica ligado

Automação precisa de algo rodando mesmo com todo mundo fora do sistema. Foi a decisão que o desenho do modelo
próprio deixou para antes desta fase.

### Formas avaliadas

1. **O agendador do próprio Supabase (escolhida).** O banco guarda uma fila do que precisa ser feito e um
   serviço do Supabase passa por ela a cada minuto. Não tem custo novo, fica junto das regras de acesso que já
   existem e serve para teste e produção do mesmo jeito.
2. Agendador da Vercel. Funciona, mas espalha a lógica em dois lugares e, no plano gratuito, roda poucas vezes
   por dia.
3. Ferramenta de fora (n8n, Make). Mais uma conta, mais um custo, e os dados dos leads sairiam da ROTA.

Consequência da escolha: o que é "na hora" acontece em até um minuto.

## Parte 1 — Quando o lead chega (0.28.0)

- Tela nova "Automações" em cada empresa, para a direção e o gestor comercial.
- A regra desta parte: **quando um lead chegar, enviar uma mensagem de boas-vindas pelo WhatsApp.** Vale para
  o lead do formulário, da landing page e das conexões de anúncios.
- A empresa escreve o texto, pode usar o nome do lead e o nome do vendedor, escolhe se vale para todas as
  campanhas ou só para algumas, e liga ou desliga.
- A mensagem sai pelo canal de WhatsApp da empresa, em nome do vendedor que recebeu o lead, e aparece na
  conversa do Inbox como qualquer outra. A partir dali o vendedor continua.
- **Não envia** quando: o lead não tem telefone, a empresa não tem WhatsApp ligado, o contato já tem conversa
  aberta, ou o lead já começou a conversa pelo WhatsApp (nesse caso quem responde é a pessoa).
- **Histórico:** cada regra mostra o que rodou, para quem e se deu certo. Falha fica registrada com o motivo.
- **WhatsApp oficial:** a Meta só aceita mensagem-modelo para quem ainda não escreveu. Hoje nenhum canal é
  oficial; quando houver, a regra pede um modelo aprovado em vez de texto livre.

## Parte 2 — Quando ninguém responde (0.29.0)

- Duas regras novas, usando o tempo de espera que a Supervisão já mede:
  - **Lead novo sem primeiro contato em X minutos:** passa o card para o próximo vendedor do rodízio e avisa
    quem perdeu e quem recebeu. No máximo uma vez por lead, para ele não ficar rodando.
  - **Cliente esperando resposta acima do limite:** avisa o gestor comercial e cria uma tarefa para o
    atendente.
- Só conta dentro do horário de atendimento da empresa, que passa a ser definido na mesma tela. Lead que chega
  de madrugada não é tirado de ninguém.

## Parte 3 — Agente de IA no primeiro atendimento (0.30.0)

- Um agente por empresa, ligado por canal. A empresa escreve o que ele deve saber e as perguntas de
  qualificação.
- Ele responde a primeira conversa, faz as perguntas, anota as respostas no card e passa para o vendedor
  quando terminar, quando o cliente pedir uma pessoa ou quando não souber responder.
- Quando um vendedor assume a conversa, o agente para na hora.
- Toda mensagem dele fica marcada no Inbox como enviada pela IA.
- Limite de mensagens por conversa e por dia, para o custo não fugir.
- Qual provedor usar (Claude, GPT ou Gemini) e os detalhes ganham um desenho curto próprio antes de construir,
  porque dependem da chave e do custo.

## Banco

- Parte 1: arquivo novo com as regras de automação por empresa, a fila do que precisa ser feito e o
  histórico; e o serviço novo no Supabase que passa pela fila a cada minuto.
- Parte 2: arquivo novo com o horário de atendimento e as duas regras de tempo.
- Parte 3: arquivo novo com o agente, o que ele sabe e os limites.
- Cada parte tem também o seu arquivo de dados fictícios, só para o teste.

## Fora desta entrega

- Montador de fluxos com caixinhas e setas: as regras são prontas, a empresa só preenche e liga.
- Cadências com vários passos, campanhas de disparo em massa e mensagens agendadas.
- Automação por etiqueta e por mudança de etapa do funil.
- Agente de IA em ligação de voz, clonagem de voz e transcrição de reunião.
- Conversões para a Meta (Captação C): continua esperando o aplicativo do grupo.

## Como será conferido

- Ensaio do banco: lead chega e a mensagem entra na fila uma vez só; sem telefone, sem canal ou com conversa
  aberta, não entra; regra desligada não roda; quem pode criar e ver regra; empresa não vê regra de outra;
  o lead passa adiante uma vez só e só dentro do horário.
- Testes das telas: criar, mudar, ligar e desligar regra; histórico.
- No site de teste: com mensagens simuladas. Com número real, quando os segredos estiverem no Supabase.
- O texto de boas-vindas automático entra na conferência do advogado, junto com os outros que já estão
  pendentes.
