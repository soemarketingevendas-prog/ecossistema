# Formulário que vira card (Captação A)

Segunda entrega da ordem aprovada em `2026-12-27-modelo-proprio-design.md`. Aprovado pelo Neto em 28/12/2026.

## Para quê

Hoje o lead de anúncio ou de site só entra no CRM se alguém digitar. Com esta entrega, a pessoa preenche um
formulário e o card aparece no pipeline certo, com a origem guardada, o responsável avisado e a autorização de
contato registrada.

## Como vai funcionar

### 1. Tela Captação, em cada empresa

Lista de campanhas. Cada campanha tem um formulário e mostra quantos envios recebeu e quantos viraram venda.

```
Captação                                             [Nova campanha]
Implantação para agências     Ligada     38 leads   4 vendas   [Copiar link]
Diagnóstico gratuito          Desligada  12 leads   1 venda    [Copiar link]
```

Na campanha se escolhe: nome, oferta, funil e etapa em que o card nasce, produto (opcional), etiquetas, quem atende e
as perguntas do formulário.

### 2. Formulário

- Nome e WhatsApp sempre existem e são obrigatórios. E-mail e cidade são opcionais.
- Perguntas extras: texto, número, data, sim ou não, lista. Usam os campos personalizados que a empresa já tem.
- Dá para mudar a ordem, tornar obrigatória e ver como fica antes de ligar.
- Sai com a logo e as cores da empresa, sem citar a ROTA. No CRM de cliente, com as cores de quem vendeu.
- Publicação por link próprio ou por um código para colar no site. O código leva junto a origem do anúncio.
- Depois do envio: mensagem de agradecimento e, se a campanha quiser, botão para o WhatsApp da empresa.

### 3. O que acontece no envio

| Situação                                           | Resultado                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------ |
| Pessoa nova                                        | Contato e card criados                                                         |
| Telefone já cadastrado, sem card aberto no funil   | Mesmo contato, card novo                                                       |
| Telefone já cadastrado, com card aberto no funil   | Nenhum card novo; o envio entra no histórico do card e o responsável é avisado |
| Telefone novo, mas e-mail igual ao de outra pessoa | Contato e card criados, com o aviso "Pode ser repetido"                        |

- O que a equipe já preencheu nunca é trocado pelo formulário; só o que está vazio é completado.
- Quem envia vê sempre a mesma mensagem. O formulário não revela se a pessoa já é cliente.
- O responsável recebe a atividade "Atender: nome", com prazo de uma hora, em Atividades.
- Cliente que já tem responsável continua com ele, mesmo que a campanha indique outra pessoa.

### 4. Origem

- De cada envio ficam guardados: campanha, dados do anúncio (UTMs e códigos de clique da Meta, Google e TikTok), site
  de onde veio, celular ou computador, data e hora.
- O contato guarda o primeiro e o último caminho. O card guarda o que o gerou.
- Origem passa a ser obrigatória também no cadastro feito à mão. Os antigos sem origem ficam como "Não informada".

### 5. Autorização de contato (LGPD)

- Caixa obrigatória, desmarcada, com o texto da empresa e o link da política de privacidade.
- Caixa separada e opcional para receber ofertas.
- Fica guardado o texto exato que a pessoa aceitou, com data e hora.
- A campanha só liga depois que a empresa cadastrar o texto e o link da política.

### 6. Juntar repetidos

Na ficha do contato, "Juntar com outro": mostra os dois lado a lado e a pessoa escolhe qual fica. Cards, conversas,
tarefas, reuniões e envios passam para ele. Não tem volta, por isso pede confirmação e fica nos registros.

## Quem pode o quê

| Pessoa                                     | Pode                                                         |
| ------------------------------------------ | ------------------------------------------------------------ |
| Direção e Implantador                      | Tudo, inclusive o texto da LGPD                              |
| Gestor comercial                           | Criar e mudar campanhas, juntar repetidos                    |
| Gestor de tráfego                          | Criar e mudar campanhas; vê os números, não os dados do lead |
| Executivo comercial, suporte               | Atender os leads como hoje; não mexe em campanhas            |
| Sucesso do cliente, financeiro e os demais | Não veem a tela                                              |

## Caminhos considerados

1. **Página pública da própria ROTA, gravando direto no banco (escolhido).** O banco aceita uma única ação de quem
   não tem login: enviar o formulário. Sem custo novo, e as regras ficam no mesmo lugar das outras.
2. **Um serviço separado para receber os envios.** Permite o teste "não sou robô", mas é mais uma peça para manter. O
   caminho 1 pode evoluir para ele se houver abuso.
3. **Ferramenta de fora (Google Forms, Typeform).** Rápido, mas a origem do anúncio se perde e os dados ficam em
   outra empresa.

## Proteção contra abuso

Esta é a primeira porta do sistema aberta a quem não tem login.

- Quem está de fora só envia; não lê contato, card nem lista de campanhas.
- Armadilha para robôs e limite de envios por conexão e por campanha. O endereço da conexão é guardado embaralhado e
  por pouco tempo.
- Tamanho máximo em cada resposta. Só entram as perguntas que a campanha tem.
- Campanha desligada ou empresa inativa não recebe nada.
- Limite conhecido: um ataque com muitas conexões diferentes ainda passa. Se acontecer, entra o caminho 2.

## Fora desta entrega

- Pontuação, roleta, horário e aviso de demora: Captação B. Aqui a campanha tem uma pessoa fixa ou fica sem dono.
- Formulários da Meta, envio de conversões e pixel: Captação C.
- Landing pages, botão de WhatsApp com código e painel de tráfego: Captação D.
- Conferir se o número tem WhatsApp: exige número conectado. Aqui só se confere o formato.
- Aviso por e-mail ou WhatsApp ao responsável, e envio para outros sistemas.
- Via Direta: tem funil e cadastro próprios. Entra depois, com o desenho dela.

## Pronto quando

- Um envio pelo link e outro pelo código numa página de exemplo criam o card na etapa certa, com origem e autorização.
- As quatro situações da tabela funcionam, também com dois envios ao mesmo tempo.
- Quem não tem login não consegue ler nada, e cada cargo só faz o que está na tabela.
- Juntar dois contatos não perde card, conversa, tarefa nem reunião.
- Conferido no site de teste, com dados inventados, em tela de celular e de computador; o código para sites, no computador.

## Decisões que são propostas minhas

- Prazo de uma hora para o primeiro atendimento.
- Gestor de tráfego cria campanhas sem ver os dados do lead.
- E-mail igual não junta sozinho, porque famílias e empresas dividem e-mail.

## O que depende do Neto antes de usar com cliente real

Texto de autorização e política de privacidade de cada empresa, de preferência vistos por advogado.

O site de teste pede login da Vercel (conferido em 27/12/2026). Lá, o link do formulário só abre para quem já entrou na
Vercel, e o código colado em outro site não funciona. Para uso público, é preciso liberar esse acesso ou publicar em
produção. O código para sites será conferido no computador, com uma página de exemplo.
