# Agenda com Google Agenda e Meet

Situação: aprovado pelo Neto em 31/12/2026. Parte 1 construída na 0.41.0 (`banco/70`); parte 2 construída na 0.43.0 (`banco/74`, serviço `google-agenda`): o botão de ligar fica na tela da Agenda, porque não existe "Minha conta"; a reunião de treinamento ainda não vai ao Google. Diferenças na parte 1: não foi criado o campo "Link da reunião", porque a reunião já tem "Link ou local"; a agenda da ROTA mostra só reuniões (tarefas ficam em Atividades); o endereço é `/compromissos`.

## Por quê

O Neto quer (30/12/2026) uma agenda na ROTA em que, ao criar uma reunião, a pessoa escolhe os participantes, eles são
avisados, a reunião vai para o Google Agenda com link do Google Meet, e o calendário do Google aparece espelhado na
ROTA.

## O que já existe

- A agenda de cada empresa (tela Agenda do CRM): reuniões com título, início, fim, responsável, local, observação e
  "realizada". Cada reunião tem um responsável só. Não tem participantes.
- A reunião de treinamento da implantação (0.36.0) já cai nessa agenda.
- Não há ligação com o Google. Não há aviso por sino no sistema.
- Dois serviços no Supabase (`whatsapp` e `captacao`) já falam com sistemas de fora guardando as chaves fora do
  navegador. O Google segue o mesmo caminho.

## Caminhos

1. **Cada pessoa liga a própria conta Google (escolhido).** A reunião criada na ROTA vai para o Google Agenda de quem
   a criou, com link do Meet, e o Google convida os participantes. Cada pessoa vê os próprios compromissos do Google
   dentro da agenda da ROTA. Custo: cada um autoriza uma vez, e o grupo precisa de um projeto no Google.
2. **Uma conta Google só, do grupo.** Uma autorização só (da direção); todas as reuniões saem de um calendário
   central. Mais simples de ligar, mas ninguém vê o próprio calendário espelhado, e toda reunião aparece como
   criada pela conta central. Não atende o "calendário espelhado".
3. **Só um botão "Adicionar ao Google Agenda".** Sem projeto no Google e sem autorização. Não cria o Meet sozinho,
   não convida ninguém e não espelha nada.

Fica o 1, em duas partes, porque a primeira não depende do Google e já pode ir ao teste.

## Parte 1: agenda da ROTA com participantes (não depende do Google)

- **Agenda na entrada da ROTA**, ao lado de Atividades: junta as reuniões de todas as empresas em que a pessoa
  trabalha, com filtro por empresa. A agenda dentro de cada CRM continua onde está.
- **Participantes:** ao criar ou editar a reunião, a pessoa escolhe colegas da equipe daquela empresa. Pode também
  pôr convidados de fora pelo e-mail (o cliente, por exemplo).
- **Quem vê o quê:** a reunião aparece para o responsável e para cada participante. Gestor e direção continuam vendo
  as da equipe, como hoje. Participante vê e pode sair; só o responsável ou a gestão edita, cancela e mexe na lista.
- **Aviso:** quem é incluído vê a reunião na própria agenda com a marca "Novo" até abrir. Não há sino no sistema
  hoje; o aviso por e-mail vem do Google, na parte 2.
- **Cancelar:** a reunião passa a poder ser cancelada (fica riscada, com quem cancelou). Hoje só dá para concluir ou
  editar.
- **Campo "Link da reunião":** texto livre nesta parte; na parte 2 o Google preenche sozinho.

## Parte 2: ligação com o Google (depende do projeto do grupo no Google)

- **Ligar a conta:** em "Minha conta" aparece "Ligar Google Agenda". A pessoa é levada ao Google, autoriza e volta.
  Pode desligar quando quiser. A chave de cada pessoa fica guardada no banco, fora do alcance do navegador e de
  qualquer outro usuário, inclusive da direção.
- **Reunião da ROTA vai para o Google:** se o responsável ligou a conta, a reunião é criada no Google Agenda dele
  com link do Meet, e os participantes (colegas e convidados de fora) entram como convidados. O Google manda o
  convite por e-mail. Editar ou cancelar na ROTA atualiza o Google. Quem não ligou a conta continua usando a agenda
  como na parte 1.
- **Espelho do Google na ROTA:** a pessoa vê, na agenda da ROTA, os compromissos do próprio Google Agenda na semana
  aberta, marcados como "Do Google", só para leitura. Só ela vê os dela. O sistema não guarda esses compromissos:
  busca na hora em que a agenda é aberta.
- **Ao escolher participantes**, a tela mostra se cada colega está livre ou ocupado no horário (sem mostrar o
  assunto), para quem ligou a conta.

## Decisões minhas (o Neto pode trocar)

- A ROTA manda na reunião que nasceu nela: mudar o horário direto no Google não volta para a ROTA. O texto do evento
  no Google avisa "altere pela ROTA".
- Compromisso criado direto no Google aparece no espelho, mas não vira reunião da ROTA.
- A reunião de treinamento da implantação também vai para o Google do responsável.
- Vale para todas as empresas com CRM, inclusive o CRM dos clientes. No cliente, o botão aparece só como
  "Ligar Google Agenda", sem citar a ROTA.

## O que o Neto precisa fazer (parte 2)

1. Criar o projeto do grupo no Google Cloud, com a tela de consentimento e o acesso ao Google Agenda. Eu passo o
   roteiro, tela por tela.
2. Colocar a chave do projeto nos segredos do Supabase de teste. A chave nunca passa pelo chat nem pelo código.
3. Publicar o aplicativo no Google. Pelo que sei das regras do Google: enquanto o aplicativo fica "em teste", a
   autorização de cada pessoa cai a cada 7 dias; com contas Gmail comuns, o Google mostra uma tela de aviso até o
   aplicativo ser verificado, e a verificação leva alguns dias. Confirmo na documentação na hora de configurar.

## Banco (plano)

- `reunioes`: novas colunas `link`, `cancelada_em`, `cancelada_por`, `google_evento`.
- `reuniao_participantes(reuniao, email, de_fora, visto_em)`: os colegas e os convidados de fora.
- `google_contas(email, chave, ligada_em)`: sem leitura para ninguém pelo navegador; só o serviço lê.
- Serviço novo `google-agenda` no Supabase: recebe a volta da autorização, cria, edita e cancela o evento, busca o
  espelho da semana e o livre/ocupado.
- A regra de quem vê a reunião ganha "sou participante", sem mexer nas regras de hoje.

## Fora deste desenho

Repetição (toda semana), lembrete por WhatsApp, resposta "aceito/recuso" dentro da ROTA, gravação e transcrição do
Meet, agenda do instrutor e do aluno da Via Direta, e outros calendários (Outlook).

## Conferências

- Ensaio do banco: participante vê e sai, não edita; quem não foi incluído não vê; só gente da equipe entra como
  colega; cancelar guarda quem cancelou; ninguém lê `google_contas` pelo navegador.
- Teste de tela: criar reunião com participantes, marca "Novo", cancelar, filtro por empresa.
- Parte 2: o serviço testado com respostas simuladas do Google; a prova de verdade só depois de o Neto ligar a
  primeira conta no teste.
