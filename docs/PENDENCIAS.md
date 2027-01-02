# O que falta para o sistema operar

Base: páginas 1 a 15 do dossiê "ROTA - Ecossistema Matias" (22/12/2026) e a especificação de
25/12/2026. Atualizado a cada entrega; o resumo diário em PDF sai daqui e do histórico do Git.

Situação: **Pronto** funciona na demonstração, com dados fictícios. **Parcial** tem parte feita.
**Falta** não começou. Só a parte de aulas da Via Direta foi provada com banco de verdade.

## Etapa 0: contas e conexões

| Item | Situação | O que falta |
| --- | --- | --- |
| Repositório único no GitHub | Pronto | |
| Site de teste na Vercel (branch `teste`) | Pronto | |
| Site de produção na Vercel (branch `producao`) | Parcial | Ligado ao banco `rota-producao`; falta o diretor criar a senha, cópias de segurança e conferir o plano da Vercel |
| Lovable fora do caminho por enquanto | Parcial | Desligar o GitHub no Lovable; até lá, nada entra no `main` |
| Banco de teste gratuito (Supabase) | Pronto | |
| WhatsApp (Orkesio) | Parcial | Serviço publicado no banco de teste e conta técnica liberada; faltam os quatro segredos no Supabase e testar com número real |
| E-mail (Resend) | Falta | Conta e domínio |
| Google Agenda | Falta | Projeto no Google e autorização de cada pessoa |
| Asaas | Falta | Conta de teste e decidir como o instrutor recebe (ver Decisões) |
| Domínio de cada empresa | Falta | Definir os endereços |

## Etapa 1: base e CRM

| Item | Situação | O que falta |
| --- | --- | --- |
| Sete empresas, cada uma com cor e logo | Parcial | Logos originais da ElevAuto e da Elevare |
| Cargos e permissões | Parcial | Provado no banco de teste (`banco/07` a `09`): cargos novos, prazo do consultor, leads, aulas, repasses e dados do instrutor. Falta provar ali reuniões e tarefas do gestor comercial |
| Hierarquia, cargos criados e departamentos por pessoa | Parcial | Provado no banco de teste em 26/12/2026 (`banco/16` a `18`) e levado à produção no mesmo dia. Falta o diretor entrar e usar |
| Registros: atividades e erros | Parcial | Provado no banco de teste (`banco/19`) e levado à produção, junto com a linha de cima |
| Grupo e empresa separados no menu (0.11.0) | Parcial | Feito no ramo `grupo-e-empresa`, conferido na demonstração. Falta o sim do Neto para ir ao site de teste. É a primeira de cinco entregas do CRM próprio: depois vêm indicadores, CRM na SOE Sales, clientes e licenças, agenda com Meet |
| Operação e Atendimento separados | Falta | Hoje os dois departamentos abrem as mesmas telas |
| Implantação do CRM em 16 etapas (0.33.0, 0.34.0 e 0.36.0) | Parcial | No site de teste, com o `61`, o `62` e o `64`. A lista das 16 etapas é proposta e o Neto ainda precisa conferir com o padrão da SOE Sales. Os responsáveis são escolhidos na ficha: ainda não vêm sozinhos da venda, porque a venda não está ligada à empresa do cliente. O formulário que o cliente preenche por link (parte 2) está pronto: as perguntas são proposta e o Neto ainda precisa conferir; o link é copiado e mandado à mão; não aceita arquivo nem guarda rascunho. Os avisos por tarefa, o histórico da ficha e o treinamento na agenda da equipe (parte 3) estão prontos: os prazos e os 7 dias são proposta, a tabela de quem recebe é fixa e o aviso só é visto por quem abre o sistema. Faltam o Google Agenda (projeto separado), criar os acessos da equipe a partir das respostas e os fluxos de entrada das outras empresas |
| Entrada no CRM do cliente, com registro (0.38.0) | Parcial | No site de teste, com o `66`. Falta o Neto validar e dar o sim para a produção. Ficaram de fora: encerrar a entrada à mão, avisar o cliente por e-mail ou WhatsApp, e os projetos seguintes (quadro de atividades, Google Agenda, conexão MCP) |
| Quadro de atividades (0.40.0) | Parcial | No site de teste, com o `69`. Falta o Neto validar e dar o sim para a produção. Ficaram de fora: colunas personalizadas, checklist, anexos, etiquetas de cor, repetição e aviso de inclusão (sino, e-mail, WhatsApp). |
| Agenda com participantes (0.41.0) | Parcial | No site de teste, com o `70`. Falta o Neto validar e dar o sim para a produção. Ficaram de fora: repetição, lembrete por WhatsApp, aceito/recuso dentro da ROTA. |
| Google Agenda e Meet (0.43.0) | Parcial | No site de teste, com o `74` e o serviço `google-agenda`. Projeto `ROTA Agenda` criado no Google em 01/01/2027, em teste. Falta o Neto colar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` nos segredos do Supabase de teste e ligar a primeira conta: até lá o botão não aparece e nada foi provado com o Google de verdade. Falta incluir os outros testadores no Google, e publicar e verificar o aplicativo antes da produção (roteiro em `docs/roteiro-google-agenda.md`). |
| Importar contatos por planilha (0.37.0) | Parcial | No site de teste, com o `65`. Falta o Neto validar com uma planilha fictícia e dar o sim para a produção |
| Fluxos de atendimento, o chatbot (0.39.0) | Parcial | No site de teste, com o `67` e o `68`. O caminho foi conferido só com mensagens simuladas: o serviço `whatsapp` foi publicado de novo no teste em 30/12/2026 (versão 7); faltam os segredos do WhatsApp e testar com número real. Ficaram de fora: imagem e áudio, espera entre mensagens, condição por campo, guardar resposta aberta e testar o fluxo na tela. Falta o Neto validar e dar o sim para a produção, que recebe só o `67` |
| Pipeline com motivo de perda | Pronto | |
| Funil completo em cada empresa (0.12.0) | Parcial | No site de teste desde 27/12/2026. Falta o Neto validar, comparar o visual com a SOE Sales e dar o sim para a produção |
| Clientes e CRMs na SOE Sales (0.13.0) | Parcial | No site de teste desde 27/12/2026, com o `20` e o `21` no banco de teste. Falta o Neto validar, informar os limites de cada plano, dar o sim para a produção, e a conta no Asaas para cobrar sozinho |
| Editar e excluir empresa, e conversas para o Sucesso do cliente (0.15.0) | Parcial | No site de teste desde 27/12/2026, com o `23` no banco de teste. Falta o Neto validar e dar o sim para a produção |
| Entrada só com a ROTA e quem libera acessos (0.16.0) | Parcial | Com "Ver como" no site de teste (`24` e `25`). Falta o Neto validar e dar o sim para a produção, que recebe só o `24` |
| Quem enxerga a ROTA, link por empresa e cores no CRM do cliente (0.17.0) | Parcial | No site de teste, com o `26` e o `27`. Falta o Neto e a direção validarem, escolher o portal e os domínios da produção, que recebe só o `26` |
| Modelo próprio do CRM, em dez fases | Falta | Especificação e situação por fase em `docs/superpowers/specs/2026-12-27-modelo-proprio-design.md`. Ordem aprovada em 27/12/2026. A venda com responsáveis e o formulário que vira card estão prontos no teste; a próxima é a distribuição de leads |
| Venda com responsáveis e painel de atividades (0.18.0) | Parcial | No site de teste, com o `28` e o `29`. Falta o Neto validar, cadastrar na produção o que cada empresa vende e quem cuida, e dar o sim: a produção recebe só o `28` |
| Formulário que vira card (0.19.0) | Parcial | No site de teste, com o `30` e o `31`. Falta o Neto validar, cada empresa entregar o texto de autorização e a política de privacidade conferidos pelo advogado, e dar o sim para a produção, que recebe só o `30`. O site de teste pede login da Vercel: o link do formulário só abre lá para quem tem esse login |
| Conexões de anúncios (0.20.0) | Parcial | No site de teste, com o `32`, o `33` e o serviço `captacao` no Supabase de teste. Google e Outra plataforma funcionam. A Meta está pronta e testada só com avisos simulados: falta o aplicativo do grupo na Meta (quem administra o gerenciador de negócios cria, a Meta aprova) e os três segredos `META_APP_ID`, `META_APP_SECRET` e `META_AVISO_SENHA` no serviço. Ligação direta com o TikTok depende de conta de desenvolvedor de lá. Falta o Neto validar e dar o sim para a produção, que recebe o `32` e o serviço |
| Rodízio de leads (0.21.0) | Parcial | No site de teste, com o `34` e o `35`. Fila por campanha, pausa e rodízio prontos. Ficaram de fora: limite de leads abertos por vendedor, pesos, horário de trabalho e passar o lead adiante se ninguém atender (entra com as automações). Falta o Neto validar |
| Landing page da campanha (0.22.0) | Parcial | No site de teste, com o `36` e o `37`. Página pronta com formulário, botão de WhatsApp e contagem de visitas e cliques. Ficaram de fora: envio de imagem do computador, mais de um modelo, domínio próprio e pixel. Falta o Neto validar |
| Painel de tráfego (0.23.0) | Parcial | No site de teste, com o `38` e o `39`. Números por campanha e origem, com investimento digitado, custo por lead, por venda e retorno. Ficou de fora: puxar o gasto sozinho das plataformas. Falta o Neto validar |
| Clientes do gestor de tráfego com botão do gerenciador de anúncios (0.24.0) | Parcial | No site de teste, com o `40` e o `41`. O gestor de tráfego vê em Clientes os clientes pelos quais responde, com o botão que abre a BM de cada um; a direção guarda o endereço. Falta o Neto validar |
| Lead do WhatsApp vira card (0.25.0) | Parcial | No site de teste, com o `42` e o `43`. Conferido só com mensagens simuladas: falta testar com número real (segredos do WhatsApp no Supabase) e o advogado conferir o registro "Iniciou a conversa pelo WhatsApp". Falta o Neto validar |
| Atender mais rápido no Inbox (0.26.0) | Parcial | No site de teste, com o `44` e o `45`: respostas rápidas, transferir pela tela, filtros "Sem atendente" e "Encerradas", aviso das 24 horas. O aviso só aparece em canal de WhatsApp oficial, que ainda não existe. A lista de quem recebe a conversa mostra e-mail, não nome. Falta o Neto validar |
| Supervisão das conversas (0.27.0) | Parcial | No site de teste, com o `46` e o `47`: espera do cliente em cada conversa, limite de espera por empresa e quadro para a direção e o gestor comercial. Conferido só com mensagens simuladas. O quadro mostra e-mail do atendente, não nome, e não se atualiza sozinho. Resposta que falhou no envio também encerra a espera: rever com o número real. Falta o Neto validar |
| Boas-vindas automática quando o lead chega (0.28.0) | Parcial | No site de teste, com o `48`, o `49` e o `50`. A mensagem entra na fila e o agendador chama o serviço a cada minuto, mas nenhuma mensagem sai de verdade enquanto faltarem os segredos do WhatsApp no Supabase. Falta o advogado conferir o texto automático, o nome do vendedor no texto (o sistema só guarda e-mail) e as partes 2 (quando ninguém responde, 0.29.0) e 3 (agente de IA, 0.30.0). Falta o Neto validar |
| Quando ninguém responde (0.29.0) | Parcial | No site de teste, com o `51`, o `52` e o `53`. Os avisos são tarefas em Atividades: falta um aviso de verdade (sininho ou e-mail). O horário de atendimento é um só por empresa, sem feriados nem intervalo de almoço. A parte 3 (agente de IA) saiu na 0.30.0. Falta o Neto validar |
| Agente de IA no primeiro atendimento (0.30.0) | Parcial | No site de teste, com o `54` e o `55`. Ainda não responde de verdade: faltam a chave do provedor de IA (segredo `ANTHROPIC_API_KEY`) e os segredos do WhatsApp no Supabase; sem a chave, o serviço usa um agente simulado. Resposta dada pelo aplicativo do WhatsApp no celular não faz o agente parar. Só texto: áudio, imagem e arquivo passam para uma pessoa. Falta o advogado conferir o aviso de atendimento virtual e o envio do texto da conversa ao provedor de IA |
| Cotas, origem por oportunidade e descadastro | Parcial | `56` e `57` rodados e conferidos no banco de teste; o agente de IA também respeita o descadastro. Faltam as telas e o advogado conferir o descadastro. Comparativo com o VB Solution em `docs/CRM_ROTA_COMPARATIVO.md` |
| Limites de consumo do plano (0.31.0) | Parcial | No site de teste, com o `59` e o `60`. O Neto ainda precisa preencher os limites de cada plano. O uso de IA só conta de verdade quando a chave do provedor existir; a contagem de mensagens, quando os segredos do WhatsApp existirem. Disparo em massa ainda não existe. Cobrança pelo Asaas e onboarding em 16 etapas ficaram fora: desenho em `docs/superpowers/specs/2026-12-29-limites-de-consumo-design.md` |
| Equipe com nome e hierarquia no teste | Parcial | `58` rodado e conferido no banco de teste. Falta: login de cliente para testar o CRM do cliente, prova dos cargos sem ninguém (sócio, treinador, coordenador e outros) e trocar os botões de entrada rápida do computador (`src/routes/auth.tsx`), que ainda usam os logins antigos |
| Gestor de tráfego: clientes ativos e botão para a BM | Falta | Desenho aprovado em 27/12/2026: terceira entrega |
| Entrada por empresa (0.14.0) | Parcial | No site de teste desde 27/12/2026, com o `22` no banco de teste e a chave ligada só lá. Falta o Neto validar e dar o sim para a produção |
| Página inicial com números por cargo | Parcial | No banco de teste desde 25/12/2026 (`banco/10` e `11`), com a conferência passando. Gasto em anúncios depende de Meta e Google; cobranças em atraso, do Asaas |
| Alerta de lead parado | Parcial | O número está na página inicial (5 dias); o cartão do pipeline mostra o tempo na etapa; falta o destaque de parado |
| Contatos, etiquetas, tarefas e relatórios | Pronto | Só a SOE Sales está ligada |
| Inbox no estilo do WhatsApp Web | Parcial | Testar com número real; reagir, editar e apagar; transferência |
| Transcrição de áudio | Falta | Entrega 3 cria o botão; o serviço vem depois |
| Follow-up por WhatsApp e e-mail | Falta | Entrega 3 cria a tela, sem enviar |
| Entrada automática de leads | Parcial | Formulário pronto na 0.19.0 e entradas do Google e de outras plataformas na 0.20.0; rodízio entre vendedores na 0.21.0; falta o aplicativo da Meta |
| Agenda da equipe comercial | Parcial | Provada no banco de teste como super administrador e vendedor; falta ligar o Google Agenda |

## Etapa 2: Via Direta

| Item | Situação | O que falta |
| --- | --- | --- |
| Funil, cadastro de instrutor e veículos | Pronto | |
| Busca por cidade, bairro, câmbio e disponibilidade | Pronto | |
| Cadastro de autoescolas parceiras | Falta | Definir as regras com o Matias |
| Venda de pacotes 2, 5 e 10 | Pronto | |
| Agenda do instrutor, que ele mesmo edita | Pronto | |
| Aluno vê, valida e cancela as próprias aulas | Pronto | |
| Aluno pede outro horário; instrutor ou central responde | Pronto | Avisar por WhatsApp ou e-mail |
| Prazo de cancelamento e cobrança da aula, configuráveis | Pronto | Advogado validar o texto |
| Validação pelos dois lados | Pronto | |
| Repasse bloqueado sem as duas validações | Pronto | |
| Documentos, termos e convite do instrutor | Falta | Textos do advogado |
| Código de início e fim da aula | Falta | Decisão pendente |
| Entrada do aluno por código no e-mail | Falta | Depende do banco e do e-mail |
| Avaliação do instrutor pelo aluno | Falta | |
| Cobrança pelo Asaas | Falta | Hoje o pagamento é registrado à mão |

## Etapa 3: outras empresas

| Item | Situação | O que falta |
| --- | --- | --- |
| SOE: ciclos, vencimentos e tráfego | Falta | Entrega 3, com dados fictícios |
| Studio UFO: calendário, aprovações e tráfego | Falta | Entrega 3, com dados fictícios |
| ViagemAds: clientes e tráfego | Falta | Entrega 3, com dados fictícios |
| Presença Digital | Falta | Entrega 3, com dados fictícios |
| Financeiro, comissões e mensalidades (0.44.0) | Parcial | Banco (`73`) e telas Meus clientes, Financeiro, Formas de pagamento e Meus ganhos no teste. Falta o Neto validar, a direção preencher as formas de pagamento de verdade e o sim para a produção. Desenho em `docs/superpowers/specs/2027-01-01-ganhos-e-clientes-design.md`. O pagamento é marcado à mão; a cobrança automática fica para depois do Asaas |

## Etapa 4: antes de abrir para pessoas reais

| Item | Situação | O que falta |
| --- | --- | --- |
| Revisão de cores, telas e contraste | Parcial | Entrega 4 |
| Aviso "simulado" em cada tela não ligada | Falta | Entrega 4 |
| Senha, recuperação e cópia de segurança | Falta | Depois do banco |
| LGPD: apagar dados a pedido | Falta | |

## Decisões que dependem do Matias, do Daniel ou do advogado

- Quem recebe quando a aula é cancelada em cima da hora.
- Regra de reembolso e taxa de cancelamento. Pontos para o advogado: compra a distância pode ser desfeita
  em 7 dias com devolução total (CDC, art. 49); cláusula que tira o reembolso ou pesa demais no
  consumidor pode ser nula (CDC, art. 51); a regra tem de aparecer com destaque antes da compra
  (Decreto 7.962/2013). O sistema não cobra taxa em dinheiro: só tira a aula do saldo.
- Asaas: dividir o valor na venda (split) ou receber tudo e pagar o instrutor por Pix depois da
  validação. O split acontece quando o pagamento é confirmado, antes das aulas.
- Como entram as autoescolas parceiras.
- Se haverá código para iniciar a aula.
- Aprovação na Senatran.
