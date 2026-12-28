# Landing pages e painel de tráfego — desenho

Data: 28/12/2026 · Situação: aprovado pelo Neto em 28/12/2026. Parte 1 construída na 0.22.0 e parte 2 na 0.23.0; parte 3 a construir

## Para que serve

A campanha já tem formulário, conexões de anúncio e rodízio. Faltam duas coisas para o tráfego trabalhar
sem depender de site de terceiros: uma **página pronta** para onde mandar o anúncio e um **painel** que
mostre o que cada campanha trouxe e quanto custou.

São três partes, entregues nesta ordem. Cada uma funciona sozinha.

## Parte 1 — Landing page da campanha (0.22.0)

### Formas avaliadas

1. **Página pronta, só preencher (escolhida).** Um modelo fixo com a identidade da empresa. A pessoa preenche
   os textos e a página está no ar.
2. Editor de blocos, de arrastar. Liberdade total, mas é um produto à parte: semanas de trabalho.
3. Continuar só com o formulário dentro do site do cliente. Já existe e continua valendo.

### Como funciona

- Em Captação, cada campanha ganha o botão **Página**. Lá a pessoa preenche: título, subtítulo, até seis
  benefícios em lista, imagem (por link), texto do botão e se mostra o botão de WhatsApp.
- A página fica em `/p/<código>`, aberta a qualquer pessoa, só com a campanha ligada. Usa a cor e o logo da
  empresa (ou do cliente, como o formulário já faz). No celular, o formulário vem logo depois do título.
- O formulário da página é o mesmo da campanha: mesmas perguntas, mesma autorização, mesmo rodízio e aviso.
- **Botão de WhatsApp:** abre a conversa com o número da campanha e uma mensagem pronta com a oferta e um
  código curto da campanha. Cada clique é contado, com a origem do anúncio. O lead do WhatsApp só vira card
  sozinho quando as Conversas estiverem ligadas; até lá, o código na mensagem diz ao vendedor de onde veio.
- Visitas da página são contadas (sem guardar dado da pessoa): dá para ver visitas, cliques e envios.
- Quem cria e muda: administrador, gestor comercial e gestor de tráfego, como a campanha.

## Parte 2 — Painel de tráfego (0.23.0)

### Formas avaliadas

1. **Números do próprio sistema, com o investimento digitado (escolhida).** Funciona já, sem conta externa.
2. Puxar o gasto sozinho da Meta, do Google e do TikTok. Depende do aplicativo do grupo na Meta e das contas
   de cada plataforma. Entra depois, no mesmo painel, sem mudar a tela.

### Como funciona

- Página nova **Tráfego**, dentro de cada empresa, para administrador, sócio, gestor comercial e gestor de
  tráfego. O gestor de tráfego vê números, nunca os dados do lead.
- Escolha do período (este mês, mês passado, 7 dias, 30 dias ou datas).
- Por campanha e por origem (Meta, Google, TikTok, Site, outras): visitas, cliques no WhatsApp, leads,
  oportunidades abertas, vendas e valor vendido. Abrindo a origem, os números por campanha de anúncio e por
  anúncio, quando a plataforma manda esses nomes.
- **Investimento:** a pessoa digita quanto gastou por campanha, origem e mês. Com isso o painel mostra custo
  por lead, custo por venda e retorno (valor vendido dividido pelo investimento). Sem investimento
  digitado, essas colunas ficam vazias.
- Só leitura dos dados que já existem; a única coisa nova que se grava é o investimento.

## Parte 3 — Clientes ativos do gestor de tráfego (0.24.0)

- Já aprovada em 27/12/2026: dentro da empresa, a lista dos clientes ativos pelos quais o gestor de tráfego
  responde, com botão para o gerenciador de anúncios (BM) de cada um.
- O endereço da BM é guardado na ficha do cliente por quem administra. O botão só abre o endereço: o login
  na Meta é o da própria pessoa.

## Banco

- Parte 1: arquivo novo com os textos da página por campanha e a contagem de visitas e cliques por dia e
  origem. Duas regras novas abertas sem login: ler a página e contar visita ou clique, com o mesmo limite
  contra abuso do formulário.
- Parte 2: arquivo novo com o investimento por campanha, origem e mês, e a consulta do painel.
- Parte 3: um campo novo na ficha do cliente.
- Cada parte tem também o seu arquivo de dados fictícios, só para o teste.

## Fora desta entrega

- Editor de blocos, mais de um modelo de página, envio de imagem do computador (por ora, imagem por link).
- Domínio próprio da página (`oferta.empresa.com.br`): depende dos domínios, que ainda estão em aberto.
- Pixel e envio de conversões para as plataformas: entra com a Meta (Captação C).
- Gasto puxado sozinho das plataformas; teste A/B de páginas.
- Lead do WhatsApp virar card sozinho: entra com as Conversas.

## Como será conferido

- Ensaio do banco: quem pode mudar a página, página fechada com a campanha desligada, contagem, limite contra
  abuso, contas do painel (custo por lead, por venda, retorno) e o que o gestor de tráfego não enxerga.
- Testes das telas: preencher a página, prévia, painel com e sem investimento.
- No site de teste: abrir a página no computador e no celular, enviar um lead por ela e ver o número no painel.
