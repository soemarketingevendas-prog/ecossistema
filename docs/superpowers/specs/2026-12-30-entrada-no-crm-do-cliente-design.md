# Entrada da equipe no CRM do cliente, com registro

Situação: aprovado pelo Neto em 30/12/2026 e construído na versão 0.38.0 (`banco/66`). Diferenças do desenho: a direção
da SOE Sales não passa pela janela, porque ela não alcança o CRM dos clientes; os pedidos aparecem para o cliente num
cartão no alto do CRM, só enquanto há pedido esperando, porque o CRM do cliente não tem página de Configurações; e a
trava ficou no banco: sem entrada valendo, o banco não mostra os dados do cliente.

## Por quê

O Implantador precisa entrar no CRM de qualquer cliente para configurar, testar e dar manutenção. Hoje ele já entra,
mas nada fica gravado: não se sabe quem entrou, quando nem por quê. O Neto pediu (30/12/2026) duas portas, entrada
livre e entrada com pedido, e um registro de todas as entradas que só os níveis acima enxergam.

## O que muda para cada pessoa

- **Quem é da equipe do grupo e abre o CRM de um cliente** vê antes uma janela "Entrar no CRM de <cliente>" com o campo
  "Motivo" (obrigatório) e dois botões:
  - **Entrar agora:** entra na hora, vendo tudo. Fica registrado.
  - **Pedir autorização:** o pedido vai para o cliente. A pessoa espera a resposta; aprovado, entra.
- A entrada vale 24 horas para aquele cliente. Depois, a janela aparece de novo.
- **O cliente** (Administrador ou Gestor comercial dele) vê em Configurações do CRM a lista "Pedidos de acesso do
  suporte", com quem pediu, o motivo, e os botões Aprovar e Negar. Ele vê só os pedidos, nunca as entradas livres.
  O texto fala em "suporte SOE Sales"; a ROTA não é citada.
- **O Diretor do grupo** vê todas as entradas na página Registros, aba nova "Entradas em clientes": quem, cliente,
  motivo, livre ou com pedido, quem aprovou, quando. Cada pessoa vê ali só as próprias entradas.
- Não há aviso em sininho nem linha no menu: o registro fica só na página Registros.

## Quem passa pela janela

Toda pessoa do grupo que alcança o CRM do cliente sem fazer parte da equipe dele: Diretor do grupo, Implantador e a
direção da SOE Sales. Decisão minha: o CS e os responsáveis escolhidos na venda daquele cliente não passam pela janela,
porque acompanhar o cliente é o trabalho diário deles.

## Caminhos considerados

1. **Registro na porta (escolhido).** Uma tabela de entradas e duas funções no banco; a tela pede o motivo antes de
   abrir. Pequeno e resolve o pedido.
2. **Só pedido, sem entrada livre.** Mais rígido, mas trava a manutenção quando o cliente não responde. O Neto quer as
   duas portas.
3. **Registrar cada clique dentro do cliente.** Vira um volume enorme e ninguém lê. Fica de fora.

## Banco (arquivo novo em `banco/`, número conferido na hora)

- Tabela `entradas_no_cliente`: cliente, autor, motivo, tipo (`livre` ou `pedido`), situação (`aberta`, `pendente`,
  `aprovada`, `negada`), quem respondeu, criada em, respondida em, vale até.
- `entrar_no_cliente(cliente, motivo)`: grava a entrada livre, vale 24 horas.
- `pedir_entrada(cliente, motivo)`: grava o pedido pendente.
- `responder_entrada(id, aprova)`: só Administrador ou Gestor comercial do cliente; aprovado, vale 24 horas.
- `minha_entrada(cliente)`: diz se a pessoa tem entrada valendo ou pedido pendente.
- Leitura da tabela: Diretor do grupo vê tudo; cada pessoa, as próprias; o cliente, só os pedidos dele.
- Trava no banco: se a leitura dos dados do cliente passar por uma função só, ela passa a exigir a entrada valendo
  para quem não é da equipe do cliente. Se não passar, a trava fica só na tela e isso é anotado como limite conhecido.

## Fora desta entrega

- Esconder conversas e parte comercial do Implantador: o Neto disse que ele pode ver tudo.
- Prazo diferente de 24 horas, encerrar a entrada à mão, avisar o cliente por e-mail ou WhatsApp.
- Quadro de atividades, Google Agenda e conexão MCP: projetos seguintes, cada um com o seu desenho.

## Como conferir

Ensaio no banco descartável: entrada livre grava e vale; sem motivo, recusa; pedido fica pendente e não vale;
só o administrador do cliente responde; negado não vale; cliente não vê entrada livre; quem é da equipe do cliente não
precisa de entrada. Teste de tela: a janela aparece para o Implantador e não para o atendente do cliente.
