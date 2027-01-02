# Manual técnico da ROTA

Atualizado a cada entrega. O mapa das pastas está no [README](../README.md).

## Marcas: logo e cores

Logo e paleta atuais são **provisórias**. Tudo o que é de marca fica em `src/marcas/`:

| Arquivo     | O que guarda                                             |
| ----------- | -------------------------------------------------------- |
| `temas.css` | As seis cores de cada empresa e do grupo                 |
| `index.ts`  | Logo e ordem das empresas                                |
| `paleta.ts` | Cores de etapas e etiquetas, iguais em todas as empresas |

**Trocar uma cor:** mude o bloco da empresa em `temas.css`.

**Trocar uma logo:** substitua o arquivo em `src/assets/marcas/`. Se a nova logo não for toda
branca e sem fundo, tire o `branca: true` dela em `index.ts` e confira `--marca-logo`.

**Empresa nova:** um bloco em `temas.css` e uma linha em `index.ts`. Sem isso, ela aparece com o
nome escrito e as cores do grupo.

**Como funciona:** a página recebe o atributo `data-marca` com a empresa aberta, e as cores
padrão das telas (`bg-primary`, `bg-sidebar` etc.) acompanham. Um cartão também pode receber
`data-marca` para usar as cores de outra empresa.

As telas não podem ter hexadecimal nem importar logo direto: `src/marcas/marcas.test.ts` barra
isso e também confere o contraste. As colunas de cor que existem no banco não são usadas.

## O que cada empresa mostra

Os módulos ligados vêm do banco (`minhas_empresas()`), e o menu segue `temModulo()` e `pode()`.
Isso só esconde menus: quem protege os dados é o banco.

## Grupo e empresa (0.11.0)

Só o endereço diz de que empresa é a tela (`empresaDoCaminho`, em `src/modulos/base/regras/navegacao.ts`):
`/inicio`, `/acessos` e `/registros` são do grupo; `/marca/<empresa>/...` é da empresa; o resto é Via Direta.

- Menu do grupo: Início, Acessos e cargos, Registros.
- Dentro da empresa: Acessos e Registros em `/marca/<empresa>/acessos` e `/registros`, só com os dados dela.
  A tela de Acessos da empresa só libera para ela e não oferece cargos de grupo; cargos são criados só no grupo.
- O seletor fica na barra superior e lista as empresas do grupo. Clientes só aparecem dentro da empresa dona (mesma marca).
  A volta ao grupo é o link "← ROTA" ou a opção "ROTA (todas as empresas)", só para quem enxerga a ROTA.
- Quem pode ver Indicadores (antes Relatórios) cai neles ao entrar na empresa.

## Funil do CRM (0.12.0)

Vale para toda empresa com o módulo de CRM; a Via Direta continua com o funil dela. O desenho está em
[funil do CRM](superpowers/specs/2026-12-27-funil-crm-design.md).

| Para mudar                                       | Onde                                                                                         |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Prioridades, soma dos produtos, o que é atrasado | `src/modulos/crm/regras/oportunidade.ts`                                                     |
| Etapas, checklist, produtos e campos             | Na tela: Pipeline, Configurar (direção e gestor de CRM)                                      |
| O que aparece na ficha e no cartão               | `partes-do-card.tsx`, `oportunidade.tsx` e `quadro.tsx`, em `src/modulos/crm/telas/empresa/` |

- `funis.valor_por_produtos` fica desligado: ligado, o banco zera o valor de quem não tem produto.
  Quem soma é a tela, ao incluir ou tirar produto.
- Card ganho não troca de funil: abre outra oportunidade, para a venda não sair dos indicadores.

## Clientes e CRMs (0.13.0)

Painel da SOE Sales em `/marca/soe-sales/crms`. Precisa do `banco/20-clientes-e-licencas.sql`.

- **Quem usa:** diretor do grupo, implantador e direção da SOE Sales criam e mudam CRMs. Valores só para a
  direção e o Financeiro da SOE Sales. As tabelas `planos`, `licencas` e `cobrancas` não abrem direto: tudo
  passa pelas funções do `20`, que tiram os valores da resposta do implantador.
- **Padrão:** uma empresa do tipo `padrao` por marca, sem pessoas. `copiar_padrao` leva funis, checklist,
  produtos, campos, etiquetas e departamentos ativos para o cliente novo. Módulo novo que tiver configuração
  (fluxo, agente de IA) entra nessa função.
- **Limite do plano:** conferido por gatilho em `acessos` e `canais`. Vazio é sem limite.
- **Contrato aberto por duas pessoas:** `salvar_licenca` recebe em `antes` o que a tela tinha aberto e recusa se
  mudou. Nome e plano valem para todos; os valores só são comparados para quem os vê.
- **Primeiro contrato de cliente antigo** também cobra a implantação. Se já foi paga, a direção põe 0.
- **Só pelo painel:** `criar_empresa_cliente` e a gravação direta de módulos foram fechadas, e a equipe do grupo não
  grava em `acessos` de cliente. O histórico de `licencas` e `cobrancas` só aparece para quem vê valores.
- **Suspender:** muda `empresas.ativa`. As regras de leitura já recusam empresa inativa.
- **Mensalidade:** gerada por botão, uma por mês e cliente. A cancelada conta: não volta.
- **Marca nova** precisa de um padrão: `insert into empresas(marca_id,nome,tipo) values (..., 'padrao')` e um funil.
  Criada pela tela de entrada, já nasce com os dois.

## Captação (0.19.0)

Desenho: [formulário que vira card](superpowers/specs/2026-12-27-formulario-que-vira-card-design.md).
As regras ficam em `banco/30-captacao.sql`; as telas, em `src/modulos/crm/telas/empresa/captacao.tsx`,
`origem.tsx` e `src/modulos/crm/telas/formulario.tsx`.

- **Para começar numa empresa:** a direção cadastra o texto de autorização e o link da política de
  privacidade em Captação. Sem isso, nenhuma campanha liga.
- **Link:** `/f/<código>`. **No site do cliente:** o código do botão "Pôr no site" usa `public/formulario.js`.
- Só `formulario()` e `enviar_formulario()` atendem quem não tem login. Uma função nova aberta a `anon`
  precisa de um motivo escrito no arquivo do banco.
- Limites: 10 envios em 10 minutos por conexão e 300 por hora por campanha. O endereço de quem envia fica
  embaralhado e sai depois de um dia.
- `captacao_envios` é a prova do que a pessoa aceitou: ninguém muda nem apaga pela tela.
- Funil, etapa ou responsável que saíram depois não perdem o lead: ele entra no primeiro lugar que servir.
- Gestor de tráfego recebe só contagens, por `captacao_da()`.

## Entrada por empresa (0.14.0)

Tela `/entrada`, desligada por padrão. O que foi somado está em [DELTA_ROTA.md](../DELTA_ROTA.md).

- **Ligar:** rode `banco/22-empresa-do-grupo.sql`, defina `VITE_ENTRADA_POR_EMPRESA=1` na Vercel e publique de novo.
  Para desligar, tire a variável: volta a valer `/auth`.
- **Link direto de uma empresa:** `/entrada?empresa=soe-sales`.
- **Quem entra em quê:** o banco decide. Sem acesso à empresa escolhida, a pessoa cai no Início.
- **Nova empresa do grupo:** só o Diretor do grupo, depois de entrar. Ela aparece com o nome escrito até ganhar logo.
- **Clientes não aparecem:** ficam dentro da empresa que os atende. Só a equipe do próprio cliente vê a empresa dela.
- **Editar empresa:** escolha a empresa na entrada, ou abra Acessos dentro dela. Só o Diretor do grupo. Na empresa criada
  pela tela mudam nome, cor e logo; nas sete originais, só o nome. Antes do login, as originais seguem com o nome de fábrica.
- **Desativar:** a empresa some das telas e nada é apagado. Volta por "Empresas desativadas", na tela de entrada.
  Com cliente de CRM ativo nela, o sistema recusa: suspenda antes o cliente.
- **Excluir:** só sem clientes, contatos, vendas ou outros registros, digitando o nome. Não tem volta.
- **Mudar nomes e módulos mostrados:** `src/modulos/base/regras/entrada.ts`.

## Página inicial (0.8.0)

Toda a equipe do grupo entra em **Início**. Os números aparecem por departamento, conforme o cargo, e
clicar num número abre a lista que o forma. A conta de cada um está no
[desenho](superpowers/specs/2026-12-25-pagina-inicial-design.md).

| Para mudar                                                    | Onde                                                                                          |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Quem vê qual departamento, dias para "lead parado"            | `src/modulos/base/regras/inicio.ts`                                                           |
| De onde vem cada número                                       | `src/modulos/base/dados/inicio.ts`                                                            |
| O que tráfego, social media, estrategista e consultor recebem | `totais_da_empresa` em `banco/13-regras-dos-setores.sql`: só contagens, sem nome nem telefone |

"Ainda não ligado" quer dizer que falta a fonte do número. Nunca ponha um valor inventado no lugar.

## Hierarquia, cargos e departamentos (0.10.0)

O cadastro é na tela **Acessos**. O [desenho](superpowers/specs/2026-12-26-hierarquia-e-registros-design.md)
tem a regra completa.

- **Diretoria** (Diretor do grupo, Diretor da empresa, Sócio): vê tudo e libera acesso. Só o Diretor do
  grupo cadastra diretor, sócio e implantador, e só ele cria cargos.
- **Coordenadores e gestores:** acompanham a equipe da área. Antes de desativar alguém da equipe, passe as
  tarefas da pessoa: depois, só a direção as vê.
- **Equipe:** o próprio trabalho. CS vê quem já comprou, sem valores.
- **Financeiro:** só o financeiro. Não libera acesso nem age como diretor.
- **Implantador:** mexe em tudo nas empresas do grupo e libera acesso, menos direção e financeiro.
- **Pode liberar acessos:** marca que a direção põe numa pessoa, em cada empresa. Quem a tem cadastra gente e
  dá permissões ali, menos direção, financeiro e essa mesma marca. Também não muda quem já tem um deles.
- **Consultor externo:** só totais dos departamentos escolhidos, sem faturamento e com data para acabar.
- **Departamento liberado:** "só ver" ou "ver e mexer", por pessoa, só nas empresas do grupo. No "só ver",
  é o banco que recusa a gravação, não só a tela. A tela de quem só vê não se atualiza sozinha.
- **Cargo criado:** muda na hora para quem já tem. Não se apaga, só se desativa.

| Para mudar                      | Onde                                                            |
| ------------------------------- | --------------------------------------------------------------- |
| Quem pode o quê, de verdade     | `banco/17-hierarquia-e-departamentos.sql`                       |
| O espelho na tela               | `src/lib/acesso.tsx`: `ve` para abrir e ler, `pode` para botões |
| Quais telas cada cargo abre     | `src/modulos/crm/regras/menu.ts`                                |
| Dias para "cliente sem contato" | `src/modulos/base/regras/inicio.ts`                             |

O banco vem antes da tela: rode `12`, `13`, `16`, `17` e `19`, nesta ordem, antes de publicar esta versão
num site ligado ao banco. Sem eles, Acessos não grava e Registros não abre.

## Registros (0.10.0)

- **Atividades:** quem mudou o quê, com o antes e o depois. Vêm da tabela `auditoria`.
- **Erros:** tela que parou, dado que não carregou ou não salvou. Vêm da tabela `erros`, por 90 dias.
  E-mail, telefone, CPF e valores são apagados da mensagem antes de guardar.
- Aviso de preenchimento ("Informe o motivo") não entra. "Sem permissão" entra, porque a tela não devia
  oferecer aquele botão.
- **Tabela ou tela nova:** diga o departamento em `src/modulos/base/regras/registros.ts` e em
  `src/lib/registrar-erro.ts`.

## Versão e como voltar atrás

A versão fica no `package.json` e aparece no rodapé do menu e na tela de entrada.

- **Desfazer uma entrega:** reverta no GitHub a junção daquela entrega. Nunca apague histórico.
- **Só o visual da 0.2.0:** defina `VITE_TEMA_UNICO=1` na Vercel e publique de novo. Todas as
  empresas voltam às cores da Via Direta.

## WhatsApp (Orkesio)

O navegador nunca vê a chave: ele pede a ação à função `whatsapp`, no Supabase
(`supabase/functions/whatsapp`). É a única exceção à regra "sem funções de servidor". As regras e os
testes ficam em `src/integracoes/whatsapp`; o desenho está em
[superpowers/specs](superpowers/specs/2026-12-25-whatsapp-orkesio-design.md).

**Ligar pela primeira vez:**

1. Banco 3.2 e o complemento da conta técnica no projeto do Supabase.
2. Em Edge Functions, Secrets: `ORKESIO_URL` (`https://suaconta.orkesio.dev`),
   `ORKESIO_ADMIN_TOKEN`, `WHATSAPP_CONTA_EMAIL` e `WHATSAPP_CONTA_SENHA`.
3. Publicar com `npx supabase functions deploy whatsapp --project-ref <projeto de teste>`. Informe
   sempre o projeto: o que está no `config.toml` é o do Lovable.
4. Em Conexões, criar a conexão e ler o QR Code.

**Arquivos:** até 20 MB, num espaço privado do Supabase (`whatsapp`). A tela recebe um link que vale
uma hora, depois de o serviço conferir quem pediu. Vai como foto só JPG e PNG, e como vídeo só MP4;
o resto vai como documento. Mensagem de voz não leva texto junto.

**Mensagem parada com o relógio:** depois de um minuto aparece "Tentar enviar de novo". Não duplica.

## Equipe de agentes (ROTA)

Digite `/rota` e o pedido. O orquestrador divide a tarefa entre os especialistas, manda testar e
revisar e presta contas. Quem cuida de cada pasta e por onde se entra em cada tela:
[ROTA.md](ROTA.md). Pergunta simples não precisa da equipe.
Abra a conversa na pasta `Ecossistema`, não em uma cópia de trabalho.

**Agente novo:** uma linha em "Quem cuida de quê" no `ROTA.md` e uma ficha em `.claude/agents/`. O teste
`src/test/rota.test.ts` acusa pasta sem dono, pasta com dois donos e revisor que pode editar. Abra uma
conversa nova para o agente aparecer.

## Banco de teste

O passo a passo, os arquivos e a prova das regras estão em [banco/README.md](../banco/README.md).
O prazo e a cobrança por cancelamento ficam em **Aulas e validação > Regras de cancelamento**, só para
o diretor da empresa.

## O que ainda é simulado

- WhatsApp da SOE Sales (Orkesio): o serviço está pronto, mas ainda não foi publicado nem testado
  com número real. Na demonstração, tudo é fictício.
- Ligações: sem ligação com o serviço.
- Pagamentos: registrados à mão, sem Asaas.
- No modo demonstração, todos os dados são fictícios.

## Ver como outro cargo (só na demonstração)

Ponha `?perfil=` no fim do endereço: `super`, `admin`, `comercial`, `suporte`, `financeiro`,
`instrutor`, `aluno`, `gestor_comercial`, `trafego`, `estrategista`, `consultor`,
`gestor_crm`, `socio`, `supervisor`, `cs`, `social_media` ou `treinador`. Exemplo: `/inicio?perfil=instrutor`. Vale até fechar a aba.

O que falta para o sistema operar está em [PENDENCIAS.md](PENDENCIAS.md).

# Histórico

## 0.44.0 (01/01/2027)

- **Meus clientes.** Cada profissional vê, numa tela só, os clientes dele de todas as empresas: o que foi contratado, o
  que está atrasado e as próximas atividades. **Abrir projeto** mostra tudo do cliente sem entrar na empresa. Quem
  coordena pode trocar para a equipe toda.
- **Financeiro**, só para a direção do grupo e o financeiro da empresa: cobranças a receber, contratos, o que pagar à
  equipe, formas de pagamento de cada pessoa e fechamento do mês. O Implantador não vê.
- **Meus ganhos.** Cada pessoa vê só o que é dela: liberado, previsto e pago, com a data limite.
- Marcar a cobrança como paga libera a parte da equipe. O sistema só registra: a transferência é feita no banco.
- Regras em `src/modulos/financeiro/`. Banco: `banco/73-contratos-e-ganhos.sql`. Ensaio: `ensaio-73.mjs` (13 provas).

## 0.43.0 (01/01/2027)

- **Ligar Google Agenda.** Na tela da Agenda aparece o botão **Ligar Google Agenda**. A pessoa vai ao Google, autoriza e
  volta; a conta ligada fica escrita no topo, com **Desligar**. Cada pessoa liga a própria conta, e a chave fica no
  cofre do banco: ninguém a lê pelo navegador, nem a direção. O botão só aparece depois de as duas chaves do projeto do
  grupo no Google estarem nos segredos do Supabase (`GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`).
- **A reunião vai para o Google do responsável.** Se o responsável ligou a conta, salvar a reunião cria o evento no
  Google Agenda dele, com os participantes como convidados (o Google manda o convite por e-mail). Se "Link ou local"
  estiver vazio, o Google cria um **Meet** e o link entra sozinho nesse campo. Editar atualiza o evento; cancelar
  apaga; reativar cria de novo. Quem não ligou a conta continua como antes.
- **Espelho do Google.** Quem ligou a conta vê na agenda os compromissos do próprio Google na semana aberta, com a
  marca "Do Google", só para ver. Só a pessoa vê os dela, e o sistema não os guarda.
- **Livre ou ocupado.** Ao incluir um colega na reunião, a tela mostra se ele está livre ou ocupado no horário, sem o
  assunto, para quem ligou a conta.
- Enquanto o aplicativo estiver "em teste" no Google, a autorização cai a cada 7 dias: a agenda avisa e o botão de
  ligar volta. O roteiro do Google está em `docs/roteiro-google-agenda.md`.
- Ficou de fora: a reunião de treinamento da implantação ainda não vai para o Google; mudar a reunião direto no Google
  não volta para o sistema; quem sai da reunião continua como convidado no Google até o responsável salvar de novo.
- Banco: `banco/74-google-agenda.sql`. Ensaio: `node banco/ensaio-74.mjs` (6 provas). Serviço: `google-agenda`.

## 0.42.0 (01/01/2027)

- **Etapas do funil por pessoa.** Em **Acessos**, o botão **Etapas do funil** escolhe quais etapas a pessoa vê e move.
  Sem escolha, ela vê todas. Só aparece para quem abre o funil. O contato continua visível.
- **Financeiro sem conversas e sem leads**, nas empresas do grupo. Continua vendo quem já comprou, para cobrar. Quem
  também vende, atende ou dirige não muda, nem o financeiro do CRM de cliente.
- **Departamento Design**: clientes, agenda e atividades, sem captação nem painel de tráfego. O cargo Designer gráfico
  passou para ele.
- Banco: `banco/71-limite-por-etapa.sql` e `banco/72-acesso-por-funcao.sql`. Ensaios: `ensaio-71.mjs` e `ensaio-72.mjs`.

## 0.41.0 (31/12/2026)

- **Agenda na entrada da ROTA.** O menu do grupo ganhou **Agenda**, ao lado de Atividades: mostra as reuniões da pessoa
  (como responsável ou incluída) em todas as empresas dela, com filtro por empresa. A agenda dentro de cada CRM continua
  igual, com tarefas e retornos.
- **Participantes na reunião.** Ao criar ou editar, o responsável inclui colegas da equipe daquela empresa e convidados
  de fora pelo e-mail. O colega incluído vê a reunião na própria agenda com a marca **Novo** até abrir; não edita, e
  pode **Sair da reunião**. O convidado de fora fica só anotado: o convite por e-mail vem com o Google, na parte 2.
- **Cancelar reunião.** Quem pode editar cancela e reativa; a reunião fica riscada, com a palavra "Cancelada". O banco
  guarda quem cancelou e quando. Reunião cancelada não conta como conflito de horário.
- Ainda **sem Google Agenda e Meet**: depende do projeto do grupo no Google (parte 2 do desenho).
- Banco: `banco/70-agenda-com-participantes.sql`. Ensaio: `node banco/ensaio-70.mjs` (7 provas).

## 0.40.0 (30/12/2026)

- **Quadro de atividades.** A tela **Atividades** ganhou o botão **Ver em quadro** (o navegador lembra a escolha). São
  três colunas fixas: **A fazer**, **Fazendo** e **Feito** (esta mostra os últimos 30 dias). Move-se o cartão arrastando
  ou, dentro dele, pelo campo **Mover para**. A lista continua igual: marcar "feita" na lista leva o cartão para Feito.
- **Participantes.** Quem criou a atividade, o responsável ou a gestão inclui outras pessoas da equipe daquela empresa.
  Quem foi incluído vê a atividade, comenta e move de coluna; não muda título, prazo nem responsável, e não apaga.
  Cada um pode sair sozinho. Quem não foi incluído continua sem ver.
- **Descrição e comentários** em cada atividade, com autor e hora.
- Tarefas criadas pelo sistema (avisos, partes da venda) nascem em **A fazer**. Sem aviso por sino, e-mail ou WhatsApp.
- Banco: `banco/69-quadro-de-atividades.sql`. Ensaio: `node banco/ensaio-69.mjs` (6 provas).

## 0.39.0 (30/12/2026)

- **Tela nova "Fluxos".** O caminho da conversa do WhatsApp até chegar a uma pessoa, desenhado em passos: enviar
  mensagem, perguntar com opções, colocar etiqueta, mudar etapa do funil, passar para a IA e passar para uma pessoa.
  Cada opção da pergunta tem o seu caminho. Nas empresas do grupo, só o Diretor do grupo e o Implantador abrem.
- **Automação ligada ao fluxo.** Em Automações, a regra agora diz quando (o lead chega por uma campanha ou o cliente
  começa uma conversa) e o que fazer (enviar uma mensagem ou começar um fluxo). A regra nasce desligada. Entre um
  fluxo e uma mensagem para a mesma campanha, vale o fluxo.
- **Ninguém fica solto.** Todo caminho termina em uma pessoa, com nota e tarefa "Atender". O fluxo para se alguém da
  equipe escrever ou assumir, se o cliente responder "SAIR", se ele errar a opção duas vezes ou sumir por 30 minutos.
- **Inbox.** "Com a IA" virou "Atendimento automático", porque agora vale para a IA e para o fluxo.
- **Nada sai ainda:** depende do WhatsApp ligado em cada empresa.
- **Banco:** `banco/67-fluxos-de-atendimento.sql` e, só no teste, `banco/68-fluxo-ficticio.sql`.

## 0.38.0 (30/12/2026)

- **Entrada no CRM do cliente, com registro.** O Diretor do grupo e o Implantador, ao abrir o CRM de um cliente, dizem
  o motivo e escolhem: **Entrar agora** (na hora) ou **Pedir autorização** (o cliente aprova). A entrada vale 24 horas
  naquele cliente; enquanto vale, a pessoa vê e mexe como o administrador do cliente. Antes desta versão o banco não
  mostrava a eles os dados do cliente (contatos, negócios, conversas): agora mostra, só com a entrada valendo.
- **O cliente** (Administrador ou Gestor comercial) vê o cartão "Pedidos de acesso do suporte" no alto do CRM enquanto
  há pedido esperando, com Aprovar e Negar. Ele vê só os pedidos, não as entradas livres.
- **Registros › Entradas em clientes.** Aba nova nos Registros do grupo: quem entrou, em qual cliente, o motivo, se
  foi livre ou com pedido, quem respondeu e até quando vale. O Diretor do grupo vê todas; cada pessoa, as próprias.
- **Banco:** `banco/66-entrada-no-cliente.sql`, antes de publicar. Muda `pode()`, `dirige()` e `minhas_empresas()`.

## 0.37.0 (30/12/2026)

- **Importar planilha.** Em Contatos, a direção e a gestão comercial enviam um Excel (.xlsx) ou CSV, dizem o que é
  cada coluna, conferem e só então gravam. Vale em todas as empresas com CRM, inclusive no CRM dos clientes.
- **Sem repetir.** Quem já existe, pelo telefone ou pelo e-mail, não muda. Linhas da mesma pessoa na planilha viram
  uma só. Importar a mesma planilha de novo não cria ninguém.
- **Erros à vista.** Linha sem nome, sem telefone e sem e-mail, com telefone ou e-mail inválido ou com etapa que não
  existe no funil fica de fora, com o número da linha e o motivo.
- **Funil e responsável** são escolhidos na hora. A etapa pode vir da planilha; sem ela, vale a primeira do funil.
  Etapas de ganho e perda não entram por aqui.
- **Nenhuma mensagem sai** ao importar: as automações só olham formulário e conversa.
- **Limites:** 5.000 contatos e 5 MB por arquivo, e só a primeira aba do Excel.
- **Banco:** `banco/65-importar-contatos.sql`.

## 0.36.0 (30/12/2026)

- **Avisos da implantação.** O sistema cria a tarefa para a pessoa certa, em Atividades, quando chega a vez dela:
  cliente novo sem responsável (para quem administra os CRMs), pessoa escolhida como responsável, grupo seguinte
  aberto, hora de agendar o treinamento, só falta a entrega (para o CS) e link do formulário perto de vencer.
- **Lembretes de 7 dias.** Implantação sem etapa nova há mais de 7 dias gera tarefa para o responsável; parada há
  mais de 7 dias, para quem administra os CRMs. Voltam a cada 7 dias enquanto a situação durar.
- **Sem repetição.** O mesmo aviso não nasce de novo com a tarefa anterior aberta. Sem responsável escolhido, a
  tarefa vai para quem administra os CRMs.
- **Histórico da ficha.** Lista nova no fim da ficha, com cada marcação, troca de responsável, parada, liberação,
  envio do formulário, treinamento e aviso gerado, com data e autor. Só a equipe lê.
- **Treinamento na agenda.** Na etapa 15, "Agendar treinamento" cria a reunião na agenda da equipe, com dia,
  hora, duração e quem vai dar. Agendar de novo remarca. Ao marcar a reunião como realizada, a etapa 15 é marcada
  sozinha. Nada é enviado ao cliente.
- **Painel.** Mostra "Sem avanço há N dias" na linha do cliente e ganhou o filtro "Precisam de atenção" (paradas
  e sem avanço há 7 dias).
- **Agendador.** De 5 em 5 minutos o sistema confere as fichas: é assim que percebe as etapas que confere sozinho
  e os prazos. Ao marcar uma etapa à mão, o aviso sai na hora.
- **Fora desta versão:** Google Agenda, sininho, e-mail e WhatsApp de aviso. O aviso é visto por quem abre o sistema.
- **Banco:** `banco/64-avisos-da-implantacao.sql`.

## 0.35.0 (30/12/2026)

- **Módulos sensíveis.** Nas empresas do grupo, automações, agente de IA, conexões e desenho dos funis (funil novo,
  etapas e checklist) ficam só com o Diretor do grupo e o Implantador. O gestor comercial perde Automações. A
  direção de cada empresa segue com produtos, campos da ficha, etiquetas e responsáveis da venda. O CRM dos clientes não muda.
- **Mesmo CRM em todas.** As conversas ficam ligadas em todas as empresas do grupo, e a empresa nova já nasce com elas.
- **Via Direta** com o menu das outras: Indicadores, Inbox, Ligações, Contatos, Captação, Tráfego e o resto. O funil
  continua o de alunos e instrutores. Lead que entra por ali ganha a ficha de aluno, vazia, para a equipe completar.
- **Banco:** `banco/63-modulos-sensiveis.sql`, antes de publicar. O serviço `whatsapp` do Supabase precisa ser
  publicado de novo para seguir a regra ao conectar um número.

## 0.34.0 (29/12/2026)

- **Formulário de implantação.** O cliente preenche por um link, sem login, os dados que só ele tem: empresa,
  quem vai administrar o CRM, equipe, WhatsApp, horário, contatos antigos, anúncios e treinamento. Ao enviar, as
  respostas ficam na ficha e a etapa 1 é marcada sozinha.
- **O link.** Quem cuida da implantação gera na etapa 1 da ficha e copia para mandar. Vale 14 dias e um envio.
  "Trocar o link" mata o anterior. Depois do envio, "Reabrir com um link novo" deixa o cliente mandar de novo: o
  formulário abre em branco e o novo envio substitui o anterior.
- **Depois do envio.** O responsável pela implantação recebe a tarefa "Conferir os dados de <cliente>", com um
  dia de prazo. Nada é criado sozinho com as respostas: acesso, equipe, funil e WhatsApp seguem com a equipe.
- **Pela equipe.** "Preencher pela equipe" e "Corrigir respostas" guardam os mesmos dados pela ficha, para quando
  o cliente passa por ligação ou mensagem. A marcação à mão da etapa 1 continua.
- **Conferências.** CNPJ com os dígitos certos (aceita o CNPJ com letras), e-mails e telefones válidos, até 30
  pessoas na equipe e limite de envios por aparelho.
- **Privacidade.** O formulário pede o aceite de um texto fixo ("Autorizo a SOE Sales a usar estes dados para
  configurar e manter o CRM contratado") e mostra a política de privacidade cadastrada na Captação da SOE Sales,
  quando houver. O texto aceito fica guardado com o envio.
- **Empresa cliente.** Em "Sua implantação", a direção do cliente vê o que enviou, só para leitura.
- **Banco:** `banco/62-formulario-de-implantacao.sql`. Endereço novo, sem login: `/i/<código>`.

## 0.33.1 (29/12/2026)

- O funil da Via Direta fica com o mesmo visual do Pipeline das outras empresas, nos alunos e nos instrutores.
- Os cartões não passam mais por cima da coluna ao lado, e os filtros do Pipeline quebram de linha em vez de empurrar a tela.
- Em tela larga as colunas dividem o espaço; no celular só o quadro rola de lado.

## 0.33.0 (29/12/2026)

- **Implantação do CRM em 16 etapas.** Cada cliente da SOE Sales tem uma ficha com as 16 etapas, em quatro grupos:
  Cadastro Base, Operação, Atendimento e Integrações e Personalização. A ficha nasce junto com o CRM do cliente.
- **Onde fica.** Na SOE Sales, no menu "Implantação" e em "Clientes e CRMs" (aba "Implantação" e dentro da ficha
  de cada cliente). Quem administra os CRMs vê todas; os responsáveis veem só as que cuidam.
- **Etapas que o sistema confere sozinho.** Plano e módulos, direção do cliente com acesso, funil, WhatsApp
  conectado, boas-vindas automática, agente de IA e formulário de captação. Ninguém marca à mão: se o WhatsApp
  cair, a etapa volta a pendente.
- **Etapas marcadas por pessoa.** "Marcar feita" ou "Não se aplica", com observação. Dá para desfazer.
- **Travas.** Um grupo só abre quando o anterior terminou. A entrega (etapa 16) só abre com todas as outras
  resolvidas. O Diretor do grupo e o Implantador podem liberar um grupo antes, com motivo escrito.
- **Responsáveis e parada.** Dois responsáveis por ficha: implantação e acompanhamento (CS), escolhidos por quem
  administra os CRMs. Quem cuida pode marcar a implantação como parada, com o motivo, e retomar depois.
- **Entrega.** Ao marcar a etapa 16, a implantação fica concluída e o responsável de CS recebe a tarefa
  "Acompanhar o cliente".
- **Para o cliente.** A direção da empresa cliente vê "Sua implantação": o que já foi feito e o que falta, sem
  observações internas nem nomes da equipe.
- **Página inicial.** "As 16 etapas", "Clientes em entrada" e "Treinamentos em andamento" passaram a mostrar número.

## 0.32.0 (29/12/2026)

- **Barra superior em todas as telas:** a caixa Empresa saiu do menu lateral e fica no canto direito. Só aparece para
  quem trabalha em mais de uma empresa; quem enxerga a ROTA também volta para ela por ali.
- **Ver como (só no site de teste):** fica ao lado da caixa Empresa, no lugar da faixa no meio da página.
- Quem salta para onde sai de "Acessos e cargos": liberar a pessoa em mais uma empresa já põe a empresa na caixa dela.

## 0.31.0 (29/12/2026)

- **Limites de consumo do plano.** Cada plano ganhou dois limites por mês: mensagens e uso de IA. Vazio é sem
  limite. Ficam em "Clientes e CRMs", aba "Planos". Os três planos atuais nasceram sem limite.
- **Limite só de uma empresa.** Na ficha de cada empresa, seção "Consumo do mês": o que ela já usou, o limite que
  vale e um campo para um limite diferente do plano. Só quem administra os CRMs muda.
- **O que conta.** Cada mensagem que sai pelo sistema no WhatsApp (de pessoa, de automação ou da IA) e o uso que o
  provedor de IA informa a cada resposta do agente. Mensagem enviada pelo aplicativo do celular não conta.
- **Quando o limite acaba.** As pessoas continuam enviando normalmente. Param as boas-vindas automáticas (o motivo
  fica no histórico da automação) e o agente de IA, que passa a conversa para uma pessoa com o motivo "Limite do
  plano". No mês seguinte tudo volta sozinho.
- **Avisos.** Aos 80% e ao acabar, uma tarefa para a direção da empresa e outra para quem administra os CRMs. Se não houver nenhum dos dois,
  o aviso vai para a administração geral.
- **Dentro da empresa.** A tela "Automações" mostra "Consumo do mês" para a direção, sem nenhum preço.
- **A situação de cada cliente** (Ativo, Em teste, Atrasado, Suspenso) já existia no painel e não mudou.
- Banco: `59` e `60`. Prova local: `banco/ensaio-59.mjs`.

## 0.30.0 (29/12/2026)

- **Automações, parte 3: agente de IA.** Na tela "Automações", seção nova "Agente de IA", para a direção e o
  gestor comercial. Um agente por empresa, que nasce desligado.
- **O que se configura:** o nome com que ele se apresenta, o texto "o que ele deve saber", até 8 perguntas de
  qualificação (cada uma pode guardar a resposta em um campo de texto do card), em quais números de WhatsApp
  ele atende e os limites de mensagens (padrão: 10 por conversa e 200 por dia na empresa).
- **Como ele atende:** entra quando o cliente escreve e nenhuma pessoa da equipe escreveu naquela conversa.
  Na primeira mensagem diz o nome e que é um atendimento virtual. Responde só com o texto da empresa, faz uma
  pergunta por vez e não inventa preço, prazo nem desconto.
- **Quando ele passa para uma pessoa:** terminou as perguntas, o cliente pediu uma pessoa, ele não sabe a
  resposta, o cliente mandou áudio, imagem ou arquivo, chegou ao limite de mensagens, o cliente parou de
  responder por 30 minutos ou a IA falhou. Ele avisa o cliente, anota no card o motivo, um resumo e as
  respostas, e a conversa vai para o dono do lead com a tarefa "Atender" (sem dono, fica em "Sem atendente").
- **Se alguém da equipe escrever ou assumir a conversa, ele para** e não volta mais naquela conversa.
- **No Inbox:** as mensagens dele levam a marca "IA" e a conversa mostra "Com a IA" enquanto ele atende.
- **Com as outras regras:** a boas-vindas continua igual. Enquanto ele atende, o lead não é tirado do vendedor;
  o tempo de "lead sem primeiro contato" passa a contar da hora em que ele passou a conversa.
- **Privacidade:** para gerar a resposta, só o texto da conversa e o texto da empresa vão ao provedor de IA.
  Nome, telefone, e-mail e dados do card não vão.
- **Ainda não responde de verdade:** falta a chave do provedor de IA e os segredos do WhatsApp no Supabase.
  Sem a chave, o serviço usa um agente simulado, com textos fixos.

## 0.29.0 (29/12/2026)

- **Automações, parte 2: quando ninguém responde.** Na tela "Automações", seção nova com o horário de
  atendimento da empresa e duas regras, cada uma com a sua chave de ligar. O sistema confere a cada minuto e só
  conta o tempo dentro do horário de atendimento: lead que chega de madrugada não é tirado de ninguém.
- **Lead novo sem primeiro contato:** se o vendedor não escrever, ligar, anotar no card, mover o card nem
  concluir a tarefa no tempo definido (padrão 15 minutos), o card passa para o próximo vendedor da fila da
  campanha, junto com o contato, a conversa aberta e a tarefa de atender. No máximo uma vez por lead. Se não há
  outro vendedor na fila, o lead fica onde está e isso aparece no histórico.
- **Cliente esperando resposta:** quando a espera passa do limite da Supervisão, o atendente recebe a tarefa
  "Responder" e cada gestor comercial recebe um aviso. Uma vez por espera.
- **Avisos:** chegam como tarefa na tela Atividades, e a passagem do lead fica anotada no card. O sistema ainda
  não tem sininho nem aviso por e-mail.
- Ligar uma regra não mexe no que já estava parado antes: ela só olha leads e esperas que começarem depois.
- O histórico da tela mostra as três regras juntas, da mais nova para a mais antiga.

## 0.28.0 (29/12/2026)

- **Tela nova "Automações"**, em cada empresa que usa conversas, para a direção e o gestor comercial.
- **Boas-vindas quando o lead chega.** A regra envia uma mensagem pelo WhatsApp da empresa para o lead que
  acabou de chegar por uma campanha (formulário, landing page ou conexão de anúncios), em nome do vendedor
  que recebeu o lead. A mensagem aparece na conversa do Inbox e sai em até um minuto.
- A empresa escreve o texto, pode usar `{nome}` para o primeiro nome do lead, escolhe se a regra vale para
  todas as campanhas ou só para algumas, e liga ou desliga. A regra nasce desligada. Havendo uma regra da
  campanha e uma de todas, vale a da campanha.
- **Não envia** quando a empresa não tem WhatsApp ligado, quando o contato já tem conversa aberta, quando o
  lead começou a conversa pelo WhatsApp ou quando ele já recebeu boas-vindas nas últimas 24 horas. Em canal
  de WhatsApp oficial também não envia, porque a Meta só aceita mensagem-modelo nesse caso.
- **Histórico:** a tela mostra as 100 últimas vezes que uma regra rodou, para qual lead, e se a mensagem está
  na fila, foi enviada, falhou ou não foi enviada, com o motivo.
- Mensagem que não sai em um dia é abandonada. O nome do vendedor ainda não pode ser usado no texto, porque o
  sistema só guarda o e-mail das pessoas.

## 0.27.0 (29/12/2026)

- **Espera do cliente.** No Inbox, cada conversa mostra há quanto tempo o cliente espera resposta. A conta
  começa na primeira mensagem dele sem resposta e termina quando alguém da equipe responde ou a conversa é
  encerrada. Nota interna não conta como resposta.
- **Limite de espera por empresa.** A direção e o gestor comercial definem o limite, em minutos, no botão
  "Supervisão", no alto do Inbox. Sem definir, vale 15 minutos. Passado o limite, a conversa fica destacada
  em vermelho, com o aviso "acima do limite".
- **Quadro da supervisão**, só para a direção e o gestor comercial: esperando resposta, acima do limite, em
  atendimento e encerradas hoje, no total e por atendente. Só números; nenhum nome de cliente nem texto de
  mensagem. O atendente aparece pelo e-mail.
- O quadro mostra o momento em que foi aberto; para atualizar, feche e abra de novo.

## 0.26.0 (28/12/2026)

- **Respostas rápidas.** A direção e o gestor comercial criam textos prontos da empresa pelo botão
  "Respostas rápidas", no alto do Inbox. Quem atende digita "/" no campo da mensagem, escolhe um e ainda pode
  mudar o texto antes de enviar. Enter com a lista aberta escolhe a primeira.
- **Transferir pela tela.** O botão "Transferir" fica no alto da conversa. Escolhe-se o setor ou a pessoa e
  escreve-se o motivo. O motivo fica na conversa como nota interna, que o cliente não vê.
- **Filtros novos no Inbox:** "Sem atendente" e "Encerradas".
- **Aviso das 24 horas**, só em canal de WhatsApp oficial: passado esse prazo desde a última mensagem do
  cliente, o campo avisa que só mensagem-modelo é aceita. Hoje nenhum canal é oficial, então o aviso ainda não
  aparece para ninguém.
- Na lista de quem pode receber a conversa aparece o e-mail da pessoa, não o nome.

## 0.25.0 (28/12/2026)

- **Lead do WhatsApp vira card.** A landing page abre o WhatsApp com "(código X)" na mensagem. Quando essa
  mensagem chega no Inbox, a pessoa entra pela campanha como se tivesse enviado o formulário: vira card no
  funil da campanha, cai no vendedor da vez do rodízio e ganha a tarefa "Atender".
- O vendedor da vez já fica como atendente da conversa, se ele atende conversas e ninguém a assumiu antes.
- Quem já é contato com dono continua com o dono. A mesma conversa não gera dois cards da mesma campanha.
- Sem código, com a campanha desligada ou com código de outra empresa, nada muda: a conversa fica como antes e
  o botão "Criar oportunidade" continua lá.
- No painel de **Tráfego** esses leads aparecem na campanha, com a origem "WhatsApp".
- Na origem do contato fica "Iniciou a conversa pelo WhatsApp" no lugar da autorização. Quem chega assim não
  entra na lista de ofertas.
- Ainda não foi testado com número real de WhatsApp: só com mensagens simuladas.

## 0.24.0 (28/12/2026)

- Tela **Clientes**: cada cliente pode ter o endereço do **gerenciador de anúncios (BM)**. Quem enxerga o
  cliente ganha o botão **Gerenciador de anúncios**, que abre esse endereço em outra aba.
- O gestor de tráfego já vê em Clientes só os clientes pelos quais responde: é a lista de trabalho dele, agora
  com o atalho para o gerenciador de cada um.
- Só a direção define, troca ou tira o endereço (**Definir gerenciador de anúncios** / **Trocar endereço**).
  O endereço precisa começar com `https://`.
- O sistema guarda só o endereço. A entrada na plataforma de anúncios é com o login de cada pessoa.

## 0.23.0 (28/12/2026)

- Página nova **Tráfego**, no menu de cada empresa, para a direção, o gestor comercial e o gestor de tráfego.
  Mostra só números: nenhum dado de lead aparece ali.
- Escolha o período: este mês, mês passado, 7 dias, 30 dias ou as datas que quiser.
- Para cada campanha, uma linha por origem (Meta, Google, TikTok, Site): visitas, cliques no WhatsApp, leads,
  oportunidades em aberto, vendas e valor vendido. **Ver anúncios** abre os números por campanha de anúncio e por
  anúncio, quando a plataforma manda esses nomes.
- Conta quem chegou no período e até onde cada um foi: a venda de um lead de novembro aparece em novembro.
- Botão **Investimento** da campanha: digite quanto foi gasto por origem e mês. Com isso aparecem custo por
  lead, custo por venda e retorno (vendido dividido pelo investido). Sem investimento, ficam com um traço.
- Num período menor que o mês, o painel usa a parte do investimento proporcional aos dias.

## 0.22.0 (28/12/2026)

- Captação, botão **Página** de cada campanha: uma landing page pronta, com a cor e o logo da empresa, para
  receber o anúncio. Preencha título, subtítulo, até seis benefícios (um por linha), link da imagem e o texto do
  botão de enviar. **Ver prévia** mostra como o cliente vê, sem enviar nem contar nada.
- A página fica em `/p/<código>` e só abre com a campanha ligada. O formulário é o mesmo da campanha: mesma
  autorização, mesmo rodízio e mesmo aviso ao vendedor.
- **Botão de WhatsApp** (se a campanha tiver número): abre a conversa com a oferta e o código da campanha já
  escritos. O lead do WhatsApp ainda não vira card sozinho; o código mostra ao vendedor de onde veio.
- A janela mostra visitas, cliques no WhatsApp e leads. A contagem não guarda nenhum dado de quem visitou.
- **Tirar do ar** apaga a página e mantém os números. A imagem entra por link que comece com `https://`.

## 0.21.0 (28/12/2026)

- Captação, ao criar ou editar a campanha: **Quem atende** virou uma fila. Dá para pôr várias pessoas, mudar a
  ordem, pausar (férias, folga) e tirar.
- **Rodízio:** cada lead novo vai para quem está há mais tempo sem receber. Quem entra na fila depois recebe o
  próximo. Com uma pessoa só, tudo vai para ela, como antes.
- Quem já atende o contato continua com ele, e esse lead não gasta a vez de ninguém.
- Quem está em pausa ou perdeu o acesso à empresa é pulado. Sem ninguém disponível, o lead entra sem
  responsável e o aviso vai para a direção e a gestão comercial.
- A lista de campanhas mostra de quem é o próximo lead. A contagem de cada pessoa aparece ao editar a campanha.
- As campanhas que já existiam começam com o responsável antigo como único da fila.

## 0.20.0 (28/12/2026)

- Captação, botão **Conexões** de cada campanha: o lead do formulário de anúncio entra no funil na hora em que a
  plataforma avisa, pelo mesmo caminho do formulário do site.
- **Google:** a tela dá um endereço e uma chave para colar no formulário de lead do Google Ads. O botão de teste do
  Google mostra "Teste recebido" na entrada, sem criar contato.
- **Outra plataforma** (TikTok e as demais): um endereço com chave para a plataforma, ou a ferramenta que liga as
  duas, enviar os campos do lead.
- **Meta:** login na conta que administra a página e escolha do formulário. Só funciona depois que o aplicativo do
  grupo na Meta existir e os três segredos `META_APP_ID`, `META_APP_SECRET` e `META_AVISO_SENHA` estiverem no
  serviço `captacao` do Supabase. Até lá a tela explica o que falta.
- Nome, WhatsApp, e-mail e cidade são reconhecidos sozinhos. As outras respostas entram no campo da ficha com o
  mesmo nome da pergunta, e todas vão para a nota da oportunidade.
- Lead sem WhatsApp válido, ou que chega com a campanha ou a entrada desligada, não entra: o motivo aparece na
  entrada e o lead continua na plataforma.
- Aviso de lead novo na hora, com som, para quem ficou responsável. Sem responsável, avisa a direção e a gestão
  comercial. O botão "Avisar fora desta aba" liga a notificação do navegador.
- Precisa do `32` no banco e do serviço `captacao` publicado no Supabase; o `33` é só do teste.

## 0.19.0 (28/12/2026)

- Tela Captação em cada empresa: campanhas com formulário próprio, link, código para o site e números.
- Quem preenche vira contato e oportunidade no funil, com atividade de 1 hora para quem atende. Se já tem
  oportunidade aberta, o envio entra no histórico dela.
- Autorização de contato obrigatória, com o texto e a hora guardados; ofertas são uma escolha separada.
- Origem obrigatória em todo cadastro. A ficha do contato mostra os formulários enviados.
- "Pode ser repetido" e "Juntar com outro" para a direção e a gestão comercial.
- Precisa do `30` no banco; o `31` é só do teste.

## 0.18.0 (27/12/2026)

- Ao ganhar a venda, o vendedor marca o que vendeu e quem cuida de cada parte. O sistema sugere a pessoa.
- Cada responsável recebe a atividade com prazo e passa a ver aquele cliente, sem valores.
- Depois de escolhidos, só a direção troca, em "Quem cuida", na ficha da venda. Parte concluída não troca.
- Venda desfeita apaga as atividades que ainda não foram feitas.
- "Responsáveis da venda", no botão Configurar do pipeline, guarda o que a empresa vende, quem costuma
  cuidar e o prazo. Sem nada cadastrado, a venda é ganha como antes.
- Clientes: o vendedor vê os que fechou, o gestor comercial vê os da equipe e cada responsável vê os dele.
- Tarefas virou Atividades. Dá para ver todas as empresas da pessoa numa lista só.
- Banco: `28-venda-com-responsaveis.sql`. O `29` é só do banco de teste.

## 0.17.0 (27/12/2026)

- **Quem enxerga a ROTA:** o Diretor do grupo, o Implantador e quem um dos dois marcar em "Acessos e cargos",
  "Quem enxerga a ROTA". Os outros entram direto na própria empresa e trocam de uma para outra pelo menu, sem ver o
  nome ROTA. Cliente, instrutor e aluno nunca podem ser marcados. A regra é de `banco/26`, na função `ve_rota()`.
- **Link por empresa:** `/entrar/via-direta`, `/entrar/soe`, `/entrar/soe-sales`, `/entrar/studio-ufo`,
  `/entrar/viagemads`, `/entrar/elevauto` e `/entrar/elevare`. Só a logo e as cores dela, inclusive no título da aba e
  na prévia do WhatsApp. Sair volta para o mesmo link.
- **CRM do cliente:** o mesmo sistema da SOE Sales, com as cores da empresa que vendeu.
- **Limite:** o endereço do site ainda é um só. Para o cliente não ver o nome do projeto no endereço, cada empresa
  precisa de domínio próprio na produção.

## Site de teste: "Ver como"

O login do Diretor do grupo tem uma caixa no canto superior direito com todas as pessoas. Ao trocar, o **banco** passa a responder
como a pessoa inventada daquele nível: o que se vê e o que se consegue gravar é o real, não uma imitação da tela.

- Os nomes da equipe e os dois clientes de exemplo vêm do `banco/27`.
- **Ligar:** `banco/25` no banco de teste e `VITE_VER_COMO=1` na Vercel, só na branch `teste`.
- A troca vale para aquela entrada: outra pessoa com o mesmo login não é afetada, e sair volta ao normal.
- **Nunca em banco real:** o arquivo muda `meu_email()`, de onde saem todas as permissões, e se recusa a rodar
  onde não há o login de teste.
- O envio pelo WhatsApp usa o login de verdade, não o nível escolhido.

## 0.16.0 (27/12/2026)

- Antes do login aparece só a ROTA. As empresas aparecem depois, e só as liberadas para a pessoa.
- O Implantador e quem a direção marcar também liberam acessos. Precisa do `banco/24`.
- Botão "Pessoas e permissões" na escolha da empresa.
- No site de teste, "Ver como" navega pela hierarquia com um login só.

## 0.15.0 (27/12/2026)

- O Diretor do grupo edita, desativa, reativa e exclui empresa do grupo. Precisa do `banco/23`.
- Sucesso do cliente lê as conversas de quem já comprou, sem responder.

## 0.14.1 (27/12/2026)

- A tela de entrada não mostra mais os clientes para quem é do grupo.

## 0.14.0 (27/12/2026)

- Entrada por empresa, com seletor, login na cor da empresa e módulos. Vem desligada.
- O Diretor do grupo cria empresa do grupo pela tela.

## 0.13.0 (27/12/2026)

- Painel Clientes e CRMs na SOE Sales: lista, novo CRM interno ou externo, padrão por empresa, planos,
  cobranças marcadas à mão, usuários do cliente, suspensão e números.
- O administrador de um cliente cadastra a própria equipe em Acessos, dentro do limite do plano.

## 0.12.0 (27/12/2026)

- Funil de cada empresa: criar funil, mudar etapas, checklist, produtos e campos próprios em Configurar.
- Card com título, prioridade, responsável, produtos, checklist, tarefas e histórico com data e autor.
- Pipeline mostra prioridade, próxima tarefa e tempo na etapa; filtra por prioridade e atrasados; vê em lista.
- Passar o card para outro funil com o histórico. Valor digitado "1.500" passa a valer mil e quinhentos.
- Sem mudança no banco.

## 0.11.0 (26/12/2026)

- Grupo e empresa separados: Acessos e Registros existem dentro de cada empresa e não trocam mais de empresa.
- Seletor sem "ROTA" e sem clientes fora da empresa dona; link "← ROTA" para voltar ao grupo.
- Relatórios passa a se chamar Indicadores e é a primeira tela da empresa. Sem mudança no banco.

## 0.10.0 (26/12/2026)

- O Financeiro deixa de ter o poder do diretor. Departamentos são liberados por pessoa: "só ver" ou "ver e mexer".
- O Diretor do grupo cria cargos novos, com nível, área e departamentos.
- O Implantador mexe em tudo nas empresas do grupo. Operação e Tecnologia passam a ter coordenador.
- Página Registros: quem mudou o quê e os erros das telas (`banco/16` a `19`).

## 0.9.0 (26/12/2026)

- Cinco cargos novos: sócio, supervisor de setor, sucesso do cliente (CS), social media e treinador comercial.
- O Financeiro das empresas do grupo passa a ter o poder do diretor. Nas empresas clientes, nada muda.
- Página inicial com Sucesso do cliente e Treinamento. O consultor vê totais dos departamentos escolhidos.
- Tela Clientes para o CS e a direção. Só o diretor do grupo muda o próprio acesso.

## 0.8.1 (26/12/2026)

- O sistema passa a se chamar **ROTA** nas telas.
- ElevAuto e Elevare entram no grupo: agora são sete empresas (`banco/15-elevauto-e-elevare.sql`).
- Os cartões da página inicial mostram só a logo.
- As logos das duas novas vieram do Instagram; trocar pelas originais quando chegarem.

## 0.8.0 (25/12/2026)

- Página inicial com números por cargo, para toda a equipe do grupo. O "Painel geral" saiu.
- Tráfego e estrategista ganham a parte deles, só com totais. O Implantador vê o andamento de cada
  empresa cliente em cinco passos.

## 0.7.0 (25/12/2026)

- Cargos no lugar de perfis, com quatro novos: gestor comercial, gestor de tráfego, estrategista e
  consultor externo, este com data para acabar.
- Em Acessos, uma pessoa entra em várias empresas de uma vez, e o diretor de cada empresa cuida da
  própria equipe.
- Tráfego, estrategista e consultor já entram, mas as telas deles ainda estão em preparação.

## 0.6.0 (25/12/2026)

- Agenda comercial no CRM: reuniões, tarefas e próximos contatos na mesma semana, com atrasados no
  topo. O vendedor vê a própria; o administrador vê todas e filtra por vendedor.
- As reuniões ficam na tabela `reunioes` (`banco/06-reunioes.sql`), já no banco de teste.
- Cores do Studio UFO, da SOE e da SOE Sales ajustadas pelo Instagram oficial de cada uma.

## 0.5.0 (25/12/2026)

- Banco de teste no Supabase, com sete perfis e dados fictícios. A 0.4.0 é a do WhatsApp.
- Aluno pede outro horário; instrutor ou central aceita ou recusa.
- Prazo para cancelar e remarcar e cobrança da aula configuráveis; central pode aceitar a justificativa.
- O banco recusa repasse sem a validação dos dois lados.

## 0.4.0 (25/12/2026)

- Serviço do WhatsApp: conectar, receber, enviar texto e acompanhar a entrega. Falta publicar.
- O QR Code troca sozinho e avisa quando vence.
- A Inbox mostra e envia foto, vídeo, áudio e documento, e grava áudio pelo microfone.
- A Inbox envia de verdade, mostra por que uma mensagem falhou e deixa tentar de novo.

## 0.3.0 (25/12/2026)

- Busca de instrutor por bairro, com botão para ampliar para a cidade, e por disponibilidade.
- Agenda com cor e nome para cada situação da aula, e legenda.
- Repasses mostram quem validou cada aula. Sem o sim dos dois lados, a tela não deixa aprovar.
- Venda sem preço por aula. Teste barra as palavras proibidas na Via Direta.
- Demonstração pode ser vista como aluno, instrutor e equipe.

## 0.2.0 (25/12/2026)

- Cada empresa passa a ter as próprias cores e logo; antes todas usavam as da Via Direta.
- Cores e logos num lugar só, com teste que impede de espalhar de novo.
- Versão na tela e este manual.

## 0.1.0

- Via Direta (funil, instrutores, agenda, vendas, aulas e repasses), CRM da SOE Sales e página
  inicial.
