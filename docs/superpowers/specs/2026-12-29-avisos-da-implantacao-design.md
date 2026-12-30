# Avisos da implantação e treinamento na agenda (parte 3 da implantação em 16 etapas)

**Situação:** aprovado pelo Neto em 29/12/2026 e construído na versão 0.35.0 (`banco/63`). Diferenças do desenho: quando o último grupo abre, sai um aviso só, o de agendar o treinamento; e sem responsável de CS, o aviso da entrega vai para o responsável pela implantação.

## Para que serve

Hoje a ficha de implantação mostra em que ponto cada cliente está, mas ninguém é avisado quando chega a sua vez.
Quem cuida precisa abrir o painel para descobrir. Este desenho faz o sistema avisar a pessoa certa a cada passo,
lembrar do que ficou parado e ligar o treinamento à agenda.

## O que já existe e será aproveitado

| Assunto                | O que existe                                                           | Onde              |
| ---------------------- | ---------------------------------------------------------------------- | ----------------- |
| Ficha e formulário     | As 16 etapas, os dois responsáveis, a parada e o formulário do cliente | `banco/61` e `62` |
| Avisos                 | Tarefa por pessoa, com prazo, na tela de Atividades                    | `banco/01`        |
| Dois avisos já ligados | "Conferir os dados" (formulário) e "Acompanhar o cliente" (entrega)    | `banco/61` e `62` |
| Agenda da equipe       | Reuniões com responsável, horário e "realizada"                        | `banco/06`        |
| Agendador              | Roda sozinho de minuto em minuto, já usado nas automações              | `banco/49`        |

O Google Agenda ainda não está ligado ao sistema: falta o projeto do grupo no Google e a autorização de cada
pessoa. Por isso ele fica fora desta parte (ver "Caminhos considerados").

## Quem é avisado, e quando

"Tarefa" é participação ativa: aparece em Atividades, com prazo. "Registro" é só para acompanhar: fica no
histórico da ficha e no painel, sem cobrar ninguém.

| Quando acontece                                | Quem recebe tarefa                      | Prazo  | Quem só acompanha       |
| ---------------------------------------------- | --------------------------------------- | ------ | ----------------------- |
| Cliente novo, sem responsável                  | Quem administra os CRMs                 | 1 dia  |                         |
| Pessoa escolhida como responsável              | A própria pessoa                        | 1 dia  |                         |
| Formulário enviado pelo cliente (já existe)    | Responsável pela implantação            | 1 dia  | Responsável de CS       |
| Link do formulário vence em 2 dias, sem envio  | Responsável pela implantação            | 1 dia  |                         |
| Um grupo terminou e o seguinte abriu           | Responsável pela implantação            | 2 dias | Responsável de CS       |
| Chegou a vez do treinamento (etapa 15 aberta)  | Responsável pela implantação: "Agendar" | 2 dias | Responsável de CS       |
| Só falta a entrega (etapa 16 aberta)           | Responsável de CS: "Confirmar o uso"    | 2 dias | Quem administra os CRMs |
| Implantação marcada como parada                |                                         |        | Quem administra os CRMs |
| Parada há 7 dias                               | Quem administra os CRMs                 | 1 dia  |                         |
| Sem nenhuma etapa nova há 7 dias, e não parada | Responsável pela implantação            | 1 dia  | Quem administra os CRMs |
| Entrega feita (já existe)                      | Responsável de CS: "Acompanhar"         | 7 dias | Quem administra os CRMs |

Os prazos e os 7 dias são proposta minha.

## Regras

- **Sem repetição.** O mesmo aviso não nasce duas vezes para a mesma pessoa enquanto a tarefa anterior estiver
  aberta. Os lembretes de 7 dias voltam a cada 7 dias, enquanto a situação durar.
- **Sem responsável, sobe.** Se a tarefa seria de um responsável que ainda não foi escolhido, ela vai para quem
  administra os CRMs.
- **Etapa conferida pelo sistema também conta.** Quando o WhatsApp conecta e isso fecha um grupo, o aviso do
  grupo seguinte sai do mesmo jeito. O agendador confere isso sozinho, com até alguns minutos de atraso.
- **Histórico da ficha.** Toda marcação, troca de responsável, parada, liberação, envio do formulário e aviso
  gerado fica numa lista com data e autor, dentro da ficha. Quem cuida lê; a direção do cliente não.
- **Treinamento na agenda.** Na etapa 15, o botão "Agendar treinamento" cria uma reunião na agenda da equipe,
  ligada ao cliente, com dia, hora e quem vai dar. Ao marcar a reunião como realizada, a etapa 15 é marcada
  sozinha. A marcação à mão da etapa 15 continua.
- **Nada sai para fora do sistema.** Nenhum e-mail, WhatsApp ou convite é enviado ao cliente nesta parte.
- **Nenhum valor aparece.**

## Telas

- **Ficha de implantação:** seção nova "Histórico", e na etapa 15 o botão "Agendar treinamento" com a data
  marcada.
- **Painel de implantações:** marca "sem avanço há N dias" na linha do cliente e filtro "Precisam de atenção"
  (paradas e sem avanço).
- **Atividades e agenda:** sem mudança de tela. As tarefas e a reunião de treinamento aparecem onde já aparecem.

## Quem vê e quem mexe

- Lê o histórico e agenda o treinamento: quem administra os CRMs e os dois responsáveis da ficha.
- A direção do cliente continua vendo só as etapas e o que enviou.

## Caminhos considerados

1. **Avisos por tarefa e treinamento na agenda do próprio sistema (escolhido).** Usa o que já funciona e não
   depende de nada de fora. Custo: o aviso só é visto por quem abre o sistema, e a reunião não aparece no
   Google Agenda da pessoa.
2. **Ligar o Google Agenda agora.** A reunião apareceria no Google de cada um, com link do Meet. Depende de o
   grupo criar o projeto no Google e de cada pessoa autorizar, e serve também à agenda comercial. É um trabalho
   próprio, maior que esta parte. Proponho fazer depois, como projeto separado, aproveitando a reunião de
   treinamento criada aqui.
3. **Aviso por e-mail ou WhatsApp para a equipe.** Chega mesmo com o sistema fechado, mas depende da conta de
   e-mail e dos segredos do WhatsApp, que ainda faltam.

## Fora desta parte

- Google Agenda e Meet (caminho 2).
- Sininho na barra superior, e-mail e WhatsApp de aviso para a equipe.
- Mensagem automática ao cliente a cada etapa.
- Escolher na tela quem recebe cada aviso e mudar prazos: a tabela acima fica fixa.
- Papel de treinador separado na ficha: o treinamento é agendado para quem o responsável escolher.

## Como será provado

Banco descartável, antes de ir ao banco de teste: cada linha da tabela gera a tarefa certa para a pessoa certa;
o aviso não se repete com a tarefa aberta; sem responsável, a tarefa sobe; etapa conferida pelo sistema dispara o
aviso do grupo seguinte; lembretes de 7 dias saem e voltam só depois de 7 dias; reunião realizada marca a etapa
15; o histórico guarda cada fato e só quem cuida lê. Testes de tela para o histórico, o botão de agendar e o
filtro do painel.
