# O que falta para o sistema operar

Base: páginas 1 a 15 do dossiê "ROTA - Ecossistema Matias" (22/12/2026) e a especificação de
25/12/2026. Atualizado a cada entrega; o resumo diário em PDF sai daqui e do histórico do Git.

Situação: **Pronto** funciona na demonstração, com dados fictícios. **Parcial** tem parte feita.
**Falta** não começou. Só a parte de aulas da Via Direta foi provada com banco de verdade.

## Etapa 0: contas e conexões

| Item                                           | Situação | O que falta                                                                                                                  |
| ---------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Repositório único no GitHub                    | Pronto   |                                                                                                                              |
| Site de teste na Vercel (branch `teste`)       | Pronto   |                                                                                                                              |
| Site de produção na Vercel (branch `producao`) | Parcial  | Ligado ao banco `rota-producao`; falta o diretor criar a senha, cópias de segurança e conferir o plano da Vercel             |
| Lovable fora do caminho por enquanto           | Parcial  | Desligar o GitHub no Lovable; até lá, nada entra no `main`                                                                   |
| Banco de teste gratuito (Supabase)             | Pronto   |                                                                                                                              |
| WhatsApp (Orkesio)                             | Parcial  | Serviço publicado no banco de teste e conta técnica liberada; faltam os quatro segredos no Supabase e testar com número real |
| E-mail (Resend)                                | Falta    | Conta e domínio                                                                                                              |
| Google Agenda                                  | Falta    | Projeto no Google e autorização de cada pessoa                                                                               |
| Asaas                                          | Falta    | Conta de teste e decidir como o instrutor recebe (ver Decisões)                                                              |
| Domínio de cada empresa                        | Falta    | Definir os endereços                                                                                                         |

## Etapa 1: base e CRM

| Item                                                  | Situação | O que falta                                                                                                                                                                                                                             |
| ----------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sete empresas, cada uma com cor e logo                | Parcial  | Logos originais da ElevAuto e da Elevare                                                                                                                                                                                                |
| Cargos e permissões                                   | Parcial  | Provado no banco de teste (`banco/07` a `09`): cargos novos, prazo do consultor, leads, aulas, repasses e dados do instrutor. Falta provar ali reuniões e tarefas do gestor comercial                                                   |
| Hierarquia, cargos criados e departamentos por pessoa | Parcial  | Provado no banco de teste em 26/12/2026 (`banco/16` a `18`) e levado à produção no mesmo dia. Falta o diretor entrar e usar                                                                                                             |
| Registros: atividades e erros                         | Parcial  | Provado no banco de teste (`banco/19`) e levado à produção, junto com a linha de cima                                                                                                                                                   |
| Grupo e empresa separados no menu (0.11.0)            | Parcial  | Feito no ramo `grupo-e-empresa`, conferido na demonstração. Falta o sim do Neto para ir ao site de teste. É a primeira de cinco entregas do CRM próprio: depois vêm indicadores, CRM na SOE Sales, clientes e licenças, agenda com Meet |
| Operação e Atendimento separados                      | Falta    | Hoje os dois departamentos abrem as mesmas telas                                                                                                                                                                                        |
| Entrada do cliente (onboarding)                       | Falta    | É o próximo desenho. Dele dependem "Clientes em entrada" e "Treinamentos em andamento" na página inicial                                                                                                                                |
| Pipeline com motivo de perda                          | Pronto   |                                                                                                                                                                                                                                         |
| Funil completo em cada empresa (0.12.0)               | Parcial  | Feito no ramo `funil-crm`, conferido na demonstração. Falta o sim do Neto para ir ao site de teste e comparar o visual com a SOE Sales                                                                                                  |
| Página inicial com números por cargo                  | Parcial  | No banco de teste desde 25/12/2026 (`banco/10` e `11`), com a conferência passando. Gasto em anúncios depende de Meta e Google; cobranças em atraso, do Asaas; as 16 etapas, da ficha de implantação                                    |
| Alerta de lead parado                                 | Parcial  | O número está na página inicial (5 dias); o cartão do pipeline mostra o tempo na etapa; falta o destaque de parado                                                                                                                      |
| Contatos, etiquetas, tarefas e relatórios             | Pronto   | Só a SOE Sales está ligada                                                                                                                                                                                                              |
| Inbox no estilo do WhatsApp Web                       | Parcial  | Testar com número real; reagir, editar e apagar; transferência                                                                                                                                                                          |
| Transcrição de áudio                                  | Falta    | Entrega 3 cria o botão; o serviço vem depois                                                                                                                                                                                            |
| Follow-up por WhatsApp e e-mail                       | Falta    | Entrega 3 cria a tela, sem enviar                                                                                                                                                                                                       |
| Entrada automática de leads                           | Falta    | Formulário e anúncios, depois do banco                                                                                                                                                                                                  |
| Agenda da equipe comercial                            | Parcial  | Provada no banco de teste como super administrador e vendedor; falta ligar o Google Agenda                                                                                                                                              |

## Etapa 2: Via Direta

| Item                                                    | Situação | O que falta                         |
| ------------------------------------------------------- | -------- | ----------------------------------- |
| Funil, cadastro de instrutor e veículos                 | Pronto   |                                     |
| Busca por cidade, bairro, câmbio e disponibilidade      | Pronto   |                                     |
| Cadastro de autoescolas parceiras                       | Falta    | Definir as regras com o Matias      |
| Venda de pacotes 2, 5 e 10                              | Pronto   |                                     |
| Agenda do instrutor, que ele mesmo edita                | Pronto   |                                     |
| Aluno vê, valida e cancela as próprias aulas            | Pronto   |                                     |
| Aluno pede outro horário; instrutor ou central responde | Pronto   | Avisar por WhatsApp ou e-mail       |
| Prazo de cancelamento e cobrança da aula, configuráveis | Pronto   | Advogado validar o texto            |
| Validação pelos dois lados                              | Pronto   |                                     |
| Repasse bloqueado sem as duas validações                | Pronto   |                                     |
| Documentos, termos e convite do instrutor               | Falta    | Textos do advogado                  |
| Código de início e fim da aula                          | Falta    | Decisão pendente                    |
| Entrada do aluno por código no e-mail                   | Falta    | Depende do banco e do e-mail        |
| Avaliação do instrutor pelo aluno                       | Falta    |                                     |
| Cobrança pelo Asaas                                     | Falta    | Hoje o pagamento é registrado à mão |

## Etapa 3: outras empresas

| Item                                         | Situação | O que falta                    |
| -------------------------------------------- | -------- | ------------------------------ |
| SOE: ciclos, vencimentos e tráfego           | Falta    | Entrega 3, com dados fictícios |
| Studio UFO: calendário, aprovações e tráfego | Falta    | Entrega 3, com dados fictícios |
| ViagemAds: clientes e tráfego                | Falta    | Entrega 3, com dados fictícios |
| Presença Digital                             | Falta    | Entrega 3, com dados fictícios |
| Financeiro, comissões e mensalidades         | Falta    | Depois do Asaas                |

## Etapa 4: antes de abrir para pessoas reais

| Item                                     | Situação | O que falta     |
| ---------------------------------------- | -------- | --------------- |
| Revisão de cores, telas e contraste      | Parcial  | Entrega 4       |
| Aviso "simulado" em cada tela não ligada | Falta    | Entrega 4       |
| Senha, recuperação e cópia de segurança  | Falta    | Depois do banco |
| LGPD: apagar dados a pedido              | Falta    |                 |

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
