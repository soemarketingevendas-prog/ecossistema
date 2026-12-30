# Formulário de implantação (parte 2 da implantação em 16 etapas)

**Situação:** aprovado pelo Neto em 29/12/2026 e construído na versão 0.34.0 (`banco/62`). Diferenças do desenho: o aceite é um texto fixo, com a política de privacidade da SOE Sales quando cadastrada; e reabrir é gerar um link novo, que abre em branco.

## Para que serve

A etapa 1 da implantação, "Dados do cliente recebidos", hoje é marcada à mão, e os dados chegam espalhados por
WhatsApp e e-mail. Este desenho cria um formulário curto, aberto por um link, que o próprio cliente preenche. Ao
enviar, as respostas ficam guardadas na ficha de implantação e a etapa 1 é marcada sozinha.

Segue a regra do grupo: o formulário pede só o que vem do cliente. Os passos técnicos continuam no padrão
interno.

## O que já existe e será aproveitado

| Assunto                         | O que existe                                                     | Onde       |
| ------------------------------- | ---------------------------------------------------------------- | ---------- |
| Ficha de implantação            | As 16 etapas por cliente, com responsáveis e travas              | `banco/61` |
| Página aberta sem login         | O formulário de campanha, no endereço `/f/código`                | `banco/30` |
| Freio contra abuso              | Limite de envios por aparelho em dez minutos                     | `banco/30` |
| Texto de privacidade e o aceite | Texto e política cadastrados na Captação, guardados a cada envio | `banco/30` |
| Tarefas                         | Tarefa por pessoa, com prazo                                     | `banco/01` |

## As perguntas

A lista é proposta minha. São quatro blocos e cabe numa tela de celular com rolagem.

| Bloco         | Pergunta                                                     | Obrigatória | Ajuda na etapa |
| ------------- | ------------------------------------------------------------ | ----------- | -------------- |
| Empresa       | Razão social                                                 | Sim         | 1              |
| Empresa       | CNPJ                                                         | Sim         | 1              |
| Empresa       | Cidade e estado                                              | Sim         | 1              |
| Quem responde | Nome, WhatsApp e e-mail de quem vai administrar o CRM        | Sim         | 3              |
| Equipe        | Pessoas que vão usar: nome, e-mail e função (até 30)         | Não         | 4              |
| Atendimento   | Número de WhatsApp que será conectado                        | Sim         | 9              |
| Atendimento   | Dias e horário de atendimento                                | Sim         | 10             |
| Operação      | Como é o caminho do seu cliente, do primeiro contato à venda | Não         | 5              |
| Operação      | Tem lista de contatos antigos para trazer? (sim ou não)      | Sim         | 8              |
| Operação      | Onde anuncia hoje: Meta, Google, TikTok, outro, não anuncia  | Sim         | 14             |
| Treinamento   | Melhor dia e horário para o treinamento da equipe            | Não         | 15             |

O formulário não pede senha, cartão, documento pessoal nem arquivo. A planilha de contatos antigos, quando
existir, é combinada depois com o responsável.

## Regras

- **Um link por cliente.** Quem cuida da implantação gera o link na ficha e copia para mandar ao cliente. O link
  vale 14 dias. Gerar outro mata o anterior.
- **Sem login.** Quem tem o link preenche. A página mostra o nome da empresa cliente e a identidade da SOE Sales.
- **Um envio.** Depois de enviado, o link mostra "Recebemos seus dados" e não aceita outro envio. Quem cuida pode
  reabrir, para o cliente corrigir.
- **Ao enviar:** as respostas ficam na ficha, a etapa 1 é marcada como feita ("pelo formulário"), e o responsável
  pela implantação recebe a tarefa "Conferir os dados de \<cliente\>", com prazo de um dia. Sem responsável
  escolhido, não nasce tarefa.
- **Nada é criado sozinho com as respostas.** Acesso, equipe, funil e WhatsApp continuam sendo feitos pela
  equipe, no padrão interno, lendo as respostas na ficha.
- **A marcação à mão continua.** Se o cliente mandar os dados por outro meio, a etapa 1 pode ser marcada como
  hoje. Quem cuida também pode preencher as respostas pela ficha, numa ligação.
- **Privacidade.** O formulário mostra o texto de privacidade da SOE Sales e pede o aceite. Fica guardado o
  texto aceito e a data, como já é feito na Captação.
- **Conferências.** CNPJ com os dígitos certos, e-mails e telefone em formato válido, tamanho máximo em cada
  resposta.
- **Freio contra abuso.** Mesmo limite de tentativas por aparelho do formulário de campanha. Link vencido,
  trocado ou de implantação concluída responde "Este link não vale mais".

## Telas

- **Página do formulário, no endereço `/i/código`:** os quatro blocos, o aceite e o botão "Enviar". Depois do
  envio, a mensagem de recebido.
- **Ficha de implantação, na etapa 1:** botão "Gerar link do formulário", o link com "Copiar", a validade, e
  "Reabrir" depois do envio. Abaixo, as respostas recebidas, com a data.
- **"Sua implantação", na empresa cliente:** a direção do cliente vê o que enviou, só para leitura.

## Quem vê e quem mexe

- Gera link, reabre e lê as respostas: quem administra os CRMs e os dois responsáveis da ficha.
- A direção do cliente lê as respostas da própria empresa.
- Quem tem o link só envia. Não lê nada além do nome da empresa.

## Caminhos considerados

1. **Link aberto com código secreto (escolhido).** O cliente ainda não tem acesso ao sistema na etapa 1, então
   não dá para pedir login. É o mesmo jeito do formulário de campanha. Custo: quem tiver o link consegue enviar,
   por isso ele vence, é de uso único e pode ser trocado.
2. **Cliente preenche depois de entrar com login.** Mais fechado, mas obriga a criar o acesso antes de ter os
   dados, invertendo as etapas 1 e 3.
3. **Só a equipe preenche, numa ligação.** Não depende do cliente, mas toma tempo da equipe. Fica como apoio,
   dentro do caminho 1.

## Fora desta parte

- Criar sozinho os acessos da equipe a partir das respostas.
- Envio de arquivo (planilha de contatos, logo).
- Rascunho guardado no meio do preenchimento.
- Mandar o link sozinho por WhatsApp ou e-mail: quem cuida copia e manda.
- **Parte 3:** avisos por papel a cada etapa e gatilhos pelo Google Agenda.

## Como será provado

Banco descartável, antes de ir ao banco de teste: link só é gerado por quem cuida; envio válido guarda as
respostas, marca a etapa 1 e cria a tarefa; segundo envio é recusado; link vencido, trocado ou errado é recusado
com a mesma mensagem; CNPJ errado e resposta grande demais são recusados; quem não cuida não lê as respostas; a
direção do cliente lê só as da própria empresa. Testes de tela para a página do formulário e para a etapa 1 da
ficha.
