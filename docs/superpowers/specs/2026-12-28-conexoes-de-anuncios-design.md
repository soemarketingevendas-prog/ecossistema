# Conexões de anúncios: o lead da plataforma chega na hora

Situação: aprovado pelo Neto em 28/12/2026 e construído na 0.20.0. Vem antes da distribuição de leads, a pedido dele.

## Para que serve

Hoje a Captação só recebe quem preenche o formulário do nosso link. O Neto quer que o lead gerado dentro da
plataforma de anúncio (formulário da Meta, do Google, do TikTok ou de outra) apareça no funil no mesmo instante, e
que o executivo comercial seja avisado na hora. A mensagem de boas-vindas ao lead não entra aqui: será uma regra das
automações, mais à frente.

## O que a pessoa vê

- Em **Captação**, cada campanha ganha a parte **De onde chegam os leads**, com quatro entradas:
  **Formulário do site** (já existe), **Meta**, **Google** e **Outra plataforma**.
- **Google:** a tela mostra um endereço e uma chave. A pessoa cola os dois no formulário do anúncio no Google Ads e
  aperta o botão de teste de lá. A tela mostra "Teste recebido".
- **Meta:** botão **Conectar Meta**. A pessoa entra com a conta que administra a página, escolhe a página e o
  formulário do anúncio. A tela mostra "Teste recebido" quando o teste da Meta chega.
- **Outra plataforma:** um endereço com chave própria, para TikTok e qualquer ferramenta que envie o lead por
  endereço (o TikTok oferece isso por parceiros como Zapier e LeadsBridge). A ligação direta com o TikTok fica para
  quando houver a conta de desenvolvedor do TikTok.
- Cada entrada mostra: ligada ou desligada, último lead recebido, quantos chegaram e o último erro, se houve.
- **Aviso ao vendedor:** quando o lead chega, o responsável vê na hora um aviso na tela, com som e notificação do
  navegador, e a atividade "Atender" que já existe. Sem responsável definido, o aviso vai para a gestão comercial da
  empresa, até a distribuição ficar pronta.

## Regras

- O lead de plataforma segue o mesmo caminho do formulário: mesmo WhatsApp não cria outro contato, entra no funil e
  na etapa da campanha, com produto, etiquetas e responsável da campanha, e fica guardado em "Formulários enviados".
- Nome, WhatsApp, e-mail e cidade são reconhecidos sozinhos. As outras respostas entram no campo da ficha que tiver
  o mesmo nome da pergunta; o que não casar vai para a nota da oportunidade, sem se perder.
- A origem fica gravada com a plataforma, a campanha, o conjunto e o anúncio, quando a plataforma informa.
- A autorização de contato, nesses casos, é a do formulário da própria plataforma. Fica registrado "autorizado no
  formulário da Meta/Google", com a política de privacidade da empresa.
- Lead de teste da plataforma não vira contato nem oportunidade: só confirma a ligação.
- Aviso repetido da plataforma não duplica nada. Lead sem telefone válido fica na lista de erros da entrada, para a
  gestão ver.
- Quem liga e desliga as entradas: administrador, gestor comercial e gestor de tráfego. O gestor de tráfego continua
  sem ver dados de lead.
- Chaves e senhas das plataformas ficam no cofre do banco. Ninguém as lê pela tela.

## Caminhos considerados

1. **Ligação direta com cada plataforma, por aviso instantâneo (escolhido).** A plataforma avisa o ROTA em segundos.
   É o que a Meta e o Google recomendam. Custa montar uma entrada por plataforma.
2. **Passar tudo por um intermediário (Zapier, Make).** Pronto rápido, mas tem mensalidade por volume e os dados dos
   leads passam por terceiros. Fica só como a porta "Outra plataforma".
3. **Buscar os leads de tempos em tempos.** Mais simples, mas não é instantâneo.

## Como é feito

- Um serviço no Supabase recebe os avisos, no mesmo molde do que já recebe os do WhatsApp. Ele confere a chave ou a
  assinatura, traduz o lead e chama uma função do banco que reaproveita as regras de `enviar_formulario`.
- Tabela nova de entradas por campanha (plataforma, página e formulário, chave, situação, último lead, último erro).
- Meta: o aviso traz só o número do lead; o serviço busca os dados na Meta com a chave da página.
- O aviso na tela usa a atualização em tempo real das atividades, que o banco já publica.

## O que depende do Neto

- **Meta:** precisa de um aplicativo do grupo no painel de desenvolvedores da Meta, com empresa verificada e
  aprovação da Meta para ler leads. Sem isso a Meta só entrega leads de quem tem papel no aplicativo. Quem administra
  o gerenciador de negócios precisa criar; preparo o passo a passo. Até lá, a entrada da Meta fica pronta e testada
  com avisos simulados.
- **Google:** nada. Dá para testar de verdade com o botão de teste do Google Ads.
- **TikTok direto:** conta de desenvolvedor do TikTok. Até lá, entra por "Outra plataforma".

## Fica de fora

- Mensagem de boas-vindas e demais regras de "quando o lead chegar": automações.
- Rodízio, pontuação e horário: distribuição de leads, a próxima entrega.
- Enviar conversões de volta para a plataforma, pixel, gasto dos anúncios e painel de tráfego.
- Aviso ao vendedor por WhatsApp: depende do WhatsApp ligado.
- Busca de leads antigos da plataforma.
