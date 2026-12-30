# Fluxos de atendimento (chatbot) — desenho

Data: 30/12/2026 · Situação: pedido pelo Neto em 30/12/2026. Construído na 0.39.0, só no ambiente de teste.

## Para que serve

O Neto e o Matias desenham, dentro da ROTA, o caminho que a conversa do WhatsApp segue antes de chegar a uma
pessoa. A ROTA entrega a estrutura; quem monta e liga os fluxos são eles.

## A ideia em uma frase

**A automação diz quando. O fluxo diz o que acontece.**

- **Automação** (`automacoes`): "lead chegou por uma campanha" ou "cliente começou uma conversa". Cada uma envia um
  texto, como antes, ou começa um fluxo. Só a de campanha pode enviar texto. É nela que se liga e desliga.
- **Fluxo** (`fluxos`): a lista de passos. Vários gatilhos podem usar o mesmo fluxo.
- **Conversa no fluxo** (`fluxo_conversas`): em que passo cada conversa está. Some quando o fluxo acaba.

## Passos

| Passo                  | O que faz                                                          |
| ---------------------- | ------------------------------------------------------------------ |
| Enviar mensagem        | Texto; `{nome}` vira o primeiro nome                               |
| Perguntar com opções   | Texto e de 2 a 9 opções numeradas; cada opção tem o seu caminho    |
| Colocar etiqueta       | No contato                                                         |
| Mudar etapa do funil   | No card aberto do contato naquele funil. Sem card, segue sem mudar |
| Passar para a IA       | O agente de IA da empresa faz as perguntas dele                    |
| Passar para uma pessoa | Vendedor do lead, com nota e tarefa "Atender"                      |

Caminho que acaba sem dizer o próximo passo passa para uma pessoa: nenhuma conversa fica solta.

## Regras

- O cliente responde com o número ou com o texto da opção. Não entendeu: pergunta mais uma vez. De novo: pessoa.
- Uma pessoa da equipe escreveu, assumiu ou encerrou: o fluxo para na hora.
- 30 minutos sem resposta: passa para uma pessoa (a mesma regra do agente de IA).
- "SAIR" para o fluxo e nenhuma mensagem automática sai mais. O limite de mensagens do plano também vale.
- Depois da IA só cabem etiqueta, etapa e pessoa, e só se ela terminou as perguntas.
- O caminho pode voltar a uma pergunta (menu). Volta que não passa por pergunta é recusada ao salvar.
- Regra de fluxo e regra de texto para a mesma campanha: vale a de fluxo.
- Acesso: o mesmo das automações, `cuida_das_automacoes()`. Nas empresas do grupo, só o Diretor do grupo e o Implantador.

## O que foi reaproveitado

A fila, o histórico, o descadastro e o limite do plano (48, 56 e 59) e a passagem para pessoa (54). Enquanto o fluxo
atende, a conversa fica com `ia='atendendo'`, como no agente de IA: assim valem as mesmas travas.

## Referência

O construtor de fluxos do VB Solution (`base-crm`), só para ver a organização; nenhum código foi copiado. Lá o desenho é
um quadro livre com caixas e linhas, e há 19 tipos de passo. Aqui os passos ficam em lista, que cabe no celular.

## Fora desta entrega

Imagem, áudio e arquivo; espera entre mensagens; condição por campo; guardar resposta aberta em campo; ir para outro
fluxo; chamada a sistema de fora; quadro livre com linhas; teste do fluxo na tela.
