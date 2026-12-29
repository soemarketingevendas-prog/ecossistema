# Agente de IA no primeiro atendimento — desenho

Data: 29/12/2026 · Situação: aprovado pelo Neto em 29/12/2026 e construído na 0.30.0. O agente roda dentro do serviço do WhatsApp (pasta `src/integracoes/ia/`), não em um serviço separado

Parte 3 do desenho [Automações e IA](2026-12-29-automacoes-e-ia-design.md). Versão 0.30.0.

## Para que serve

O lead escreve no WhatsApp e hoje espera uma pessoa. Com o agente, ele é respondido em segundos, a qualquer
hora, responde as perguntas de qualificação e chega ao vendedor com o card já preenchido. O vendedor entra na
conversa quando ela vale o tempo dele.

**Dependências, as duas só com o Neto:**

- A chave do provedor de IA, guardada nos segredos do Supabase. Sem ela, o agente não responde.
- Os quatro segredos do WhatsApp, que já estão pendentes. Sem eles, nenhuma mensagem sai de verdade.

Sem as duas, a entrega é construída e conferida com um agente simulado, que responde textos fixos.

## O que a empresa configura

Seção nova "Agente de IA" na tela Automações, para a direção e o gestor comercial. Um agente por empresa.

- **Nome** com que ele se apresenta (por exemplo, "Assistente da Auto Escola Exemplo").
- **O que ele deve saber:** um texto livre com serviços, preços que pode informar, horário, endereço e o que
  não deve prometer.
- **Perguntas de qualificação:** até 8, cada uma ligada a um campo do card, como já acontece no formulário da
  campanha. A resposta do cliente vai para esse campo.
- **Canais** de WhatsApp em que ele atende.
- **Limites:** mensagens por conversa (padrão 10) e mensagens por dia na empresa (padrão 200).
- **Chave de ligar e desligar.** Nasce desligado.

## Como ele se comporta

- **Quando entra:** em conversa de canal marcado, quando o cliente escreve e nenhuma pessoa da equipe escreveu
  ainda nessa conversa. Vale para quem chama direto no WhatsApp e para quem responde a mensagem de boas-vindas.
- **Primeira mensagem:** diz o nome e que é um assistente virtual. O cliente sempre sabe que fala com uma IA.
- **Durante:** responde só com base no texto que a empresa escreveu e faz as perguntas de qualificação, uma
  por vez. Não inventa preço, prazo nem desconto: o que não está no texto ele não responde.
- **Quando para e passa para uma pessoa:**
  - terminou as perguntas;
  - o cliente pediu para falar com uma pessoa;
  - ele não sabe responder;
  - o cliente mandou áudio, imagem ou arquivo (ele só lê texto);
  - bateu o limite de mensagens.
- **Como passa:** avisa o cliente que uma pessoa vai continuar, anota no card um resumo da conversa e as
  respostas, e a conversa vai para o vendedor dono do lead, com a tarefa "Atender". Sem dono, vai para a fila
  "Sem atendente".
- **Pessoa assume, agente para.** Se alguém da equipe escrever ou assumir a conversa, ele para na hora e não
  volta mais naquela conversa.
- **No Inbox:** toda mensagem dele aparece marcada como "IA". A conversa em atendimento por ele mostra
  "Com a IA".
- **O que ele não consegue fazer:** nada além de responder, anotar respostas no card e passar a conversa. Não
  move card, não fecha venda, não lê outras conversas. Texto do cliente pedindo para ele ignorar as regras é
  tratado como texto de cliente.

## Como conversa com as partes 1 e 2

- **Boas-vindas (parte 1):** continua igual. Se o lead responder a boas-vindas e o vendedor ainda não tiver
  escrito, quem responde é o agente.
- **Lead sem primeiro contato (parte 2):** enquanto o agente está atendendo, o lead não é tirado do vendedor.
  O tempo começa a contar quando o agente passa a conversa.
- **Cliente esperando (parte 2):** resposta do agente conta como resposta. A espera só existe depois que ele
  passa a conversa.

## Formas avaliadas

### Quando o agente responde

1. **Na hora em que a mensagem chega (escolhida).** O serviço do WhatsApp, ao receber a mensagem, já chama o
   agente. A resposta sai em segundos. A passada de cada minuto, que já existe, fica de reserva para o que
   falhar.
2. Só na passada de cada minuto. Mais simples, mas cada resposta pode demorar um minuto, e numa conversa isso
   parece abandono.
3. Ferramenta de fora. Mais uma conta e os dados dos leads sairiam da ROTA.

### Qual provedor

1. **Claude, no modelo mais barato e rápido (recomendada).** Bom em seguir instruções e em dizer "não sei", que
   é o que mais importa aqui. A chave fica no Supabase.
2. GPT ou Gemini. Também servem. O agente é construído de modo que trocar de provedor seja mexer em um
   arquivo, sem refazer a tela nem o banco.

O custo é por mensagem e muda com o tempo: antes de ligar em produção, conferimos a tabela de preços do
provedor e ajustamos os limites. Os limites por conversa e por dia existem para o custo não fugir.

## Privacidade

- O texto da conversa é enviado ao provedor de IA para gerar a resposta. A política de privacidade de cada
  empresa precisa dizer isso. Entra na conferência do advogado, junto com os textos já pendentes.
- Só vai o que está na conversa e o texto que a empresa escreveu. Não vão telefone, e-mail, nem dados do card.
- A chave do provedor nunca aparece em tela nem no código.

## Banco e serviço

- Arquivo novo no banco: o agente da empresa (nome, texto, perguntas, canais, limites, ligado), a marca de
  mensagem enviada pela IA, o estado da conversa com o agente (atendendo, passou e por quê) e os contadores
  do dia.
- Arquivo de dados fictícios, só para o teste: um agente ligado na Auto Escola Exemplo.
- Serviço novo no Supabase, chamado pelo serviço do WhatsApp e pela passada de cada minuto. Só ele fala com o
  provedor.

## Fora desta entrega

- Agente em ligação de voz, leitura de áudio e de imagem.
- Mais de um agente por empresa, e agente diferente por campanha.
- Agente que agenda reunião, envia proposta ou cobra.
- Agente só fora do horário de atendimento (nesta versão ele atende sempre que estiver ligado).
- Treinar o agente com arquivos ou com o site da empresa: nesta versão é o texto que a empresa escreve.
- WhatsApp oficial da Meta.

## Como será conferido

- Ensaio do banco: quem configura e quem vê; empresa não vê agente de outra; agente desligado não entra;
  pessoa escreveu, agente não entra mais; limites por conversa e por dia; resposta vai para o campo certo do
  card; a passagem cria nota, tarefa e entrega a conversa; as regras de tempo esperam o agente passar.
- Testes do serviço com o provedor simulado: apresenta-se como assistente virtual, faz uma pergunta por vez,
  passa quando o cliente pede uma pessoa, quando não sabe, quando chega áudio e quando bate o limite; resposta
  quebrada do provedor passa a conversa em vez de travar.
- Testes das telas: configurar, ligar e desligar; marca "IA" no Inbox.
- No site de teste: com o agente simulado. Com IA e número reais, quando a chave e os segredos estiverem no
  Supabase.
