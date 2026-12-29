# CRM: o que a ROTA já tem e o que o VB Solution acrescenta

Feito em 29/12/2026, sobre a versão 0.28.0 do ramo `teste`. Nenhuma tela, rota, tabela ou função existente foi alterada.

**Fontes lidas:** o código e os arquivos `banco/01` a `50`; a cópia `crmverticecompany-main.zip` (01/12/2026); o
levantamento de `docs/superpowers/specs/2026-12-27-modelo-proprio-design.md`. O repositório
`verticecompany/crmverticecompany` no GitHub respondeu "não encontrado". `banco-ecossistema-v3.txt` é o `banco/01`. O HTML das telas e os
PDFs não foram relidos: valem as decisões já registradas nos documentos do projeto.

## Resumo

- A ROTA já tem a maior parte da base pedida: hierarquia, isolamento por empresa, funil, conversas, captação com UTM, planos e licenças.
- Dos três itens de banco pedidos, **origem com UTM já existia** e **limite de usuários e canais também**. Faltavam cota de consumo
  mensal e descadastro. O `banco/54` traz os dois e uma consulta que mostra a origem por oportunidade.
- O VB Solution serve de referência de função. Ele não encaixa direto: usa outro servidor, outro login e outra forma de separar empresas.
- A cópia nova é o mesmo sistema já guardado no ramo `base-crm`: 2.430 arquivos em comum, com 190 diferentes, 227 só na nova e 215 só na antiga.

## a) O que já existe na ROTA

| Medida                                     | Quantidade                                       |
| ------------------------------------------ | ------------------------------------------------ |
| Tabelas (sem contar os arquivos fictícios) | 81                                               |
| Funções no banco                           | 181                                              |
| Arquivos de tela do CRM por empresa        | 27                                               |
| Arquivos de teste                          | 46                                               |
| Empresas do grupo                          | 7, com ElevAuto ("Elevalto" no pedido) e Elevare |

| Camada pedida             | Na ROTA                                                                            | Onde                                           |
| ------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| Hierarquia e isolamento   | Marca, empresa própria ou cliente, cargos, departamentos; regra de acesso no banco | `banco/01`, `17`, `22`, `26`                   |
| Módulo ligado por empresa | `empresa_modulos`, lido por `acesso.temModulo()`                                   | `banco/01`, `src/lib/acesso.tsx`               |
| Contato e repetidos       | Chave de telefone única por empresa; mesmo e-mail é sinalizado; juntar contatos    | `banco/01`, `30`                               |
| Funil e oportunidade      | Etapas, produtos, checklist, motivo de perda, próximo contato, tempo na etapa      | `banco/01`                                     |
| Conversas                 | Canais, setores, transferência, respostas rápidas, supervisão                      | `banco/05`, `44`, `46`                         |
| Captação                  | Formulário, landing page, Google, Meta (só simulado), rodízio, UTM e IDs de clique | `banco/30` a `38`, `src/integracoes/captacao/` |
| Planos e licenças         | Plano, extras, limite de usuários e canais, cobrança marcada à mão                 | `banco/20`                                     |
| Aviso repetido            | Mensagem única por canal e lead único por entrada                                  | `banco/05`, `32`                               |
| Automação                 | Boas-vindas com fila e agendador                                                   | `banco/48`, `49`                               |
| Auditoria                 | Quem mudou, antes e depois                                                         | `banco/01`, `19`, `23`                         |

## b) O que o VB Solution cobre

Caminhos dentro da cópia. Ela tem 110 modelos, 442 arquivos de mudança de banco e 77 arquivos de rotas.

| Área                | Onde está                                                                                                | Como aproveitar                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Filas e disparo     | `backend/src/queues.ts` (3.403 linhas), `controllers/CampaignController.ts`                              | Só a ideia: na ROTA a fila fica no banco, com o agendador do Supabase         |
| WhatsApp por QR     | `backend/src/libs/wbot.ts` (não existe `src/wbot.ts`), `services/WbotServices/`, `WhatsAppController.ts` | Não trazer: a ROTA usa a Orkesio, atrás de `integracoes/whatsapp/contrato.ts` |
| WhatsApp oficial    | `api_oficial/`, `services/WhatsAppOficial/` (35 arquivos)                                                | Boa referência para o futuro conector oficial, no mesmo contrato              |
| IA e prompts        | `AiBrainController.ts`, `PromptController.ts`, `services/OpenAI/`, `BrainCreditAccount`, `BrainTokenLog` | Referência para a parte 3 das automações; o consumo entra em `consumir_cota`  |
| Fluxos              | `FlowBuilderController.ts`, `services/FlowBuilderService/`                                               | Fora do desenho aprovado em 29/12/2026                                        |
| Ferramentas para IA | `mcp-server/src/index.ts`                                                                                | Depois, sobre as funções da ROTA                                              |
| E-mail              | `backend/src/emailQueues.ts`, `vercel-email-worker/`                                                     | O worker é pequeno e separado; Resend dispensa os dois                        |
| Planos              | `PlanController.ts`, `middleware/planQuota.ts`, `frontend/src/config/pricingCatalog.js`                  | A ROTA já tem. Os preços de lá não são os da SOE Sales                        |
| Cobrança            | `SubscriptionController.ts` (link de pagamento do Asaas)                                                 | Refazer quando a conta do Asaas existir                                       |
| White-label         | `WhiteLabelController.ts`, `Company.whiteLabelHostDomain`                                                | Referência para domínio próprio                                               |

## c) Lacunas

| Lacuna                                   | Situação depois desta entrega                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Cota mensal de mensagens, disparos e IA  | Banco pronto no `54`. Falta quem consome: disparo e IA ainda não existem                             |
| Descadastro (opt-out)                    | Banco pronto no `54`: responder "SAIR" registra e barra as mensagens automáticas. Falta a tela       |
| Origem por oportunidade                  | Consulta pronta no `54`. O VB não tem UTM em nenhum arquivo do servidor, só um campo livre de origem |
| Envio de conversões à Meta (CAPI)        | Nenhum dos dois tem. Depende do aplicativo do grupo na Meta                                          |
| Cobrança automática e divisão de valores | Depende da conta do Asaas                                                                            |
| Domínio próprio por cliente              | Falta na ROTA                                                                                        |
| Apagar e exportar dados a pedido (LGPD)  | Falta na ROTA. Entra antes do primeiro cliente real                                                  |
| Importar planilha                        | Junção de repetidos pronta; falta a tela                                                             |
| Empresas além das cinco                  | Já resolvido: marca nova vem do banco, sem lista fixa                                                |

## d) Conflitos

| Assunto       | ROTA                                              | VB Solution                                           | Decisão                                                 |
| ------------- | ------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| Separação     | Regra no banco, por `empresa_id` (texto)          | Cada consulta filtra `companyId` (número) no código   | Vale a da ROTA. Os números de lá não entram             |
| Login         | Supabase, com cargos por empresa                  | JWT próprio, `profile` e `super`                      | Vale o da ROTA. Usuário não é importado                 |
| Servidor      | Navegador, banco e funções do Supabase            | Express, Redis e fila sempre ligada                   | Não subir um segundo servidor                           |
| Nomes         | `negocios`, `funil_etapas`, `conversas`, `canais` | `LeadSale`, `LeadPipelineStage`, `Ticket`, `Whatsapp` | Tradução em `src/modules/crm-rota/adaptadores/`         |
| Ganho e perda | Coluna `situacao` e tipo da etapa                 | Só a chave da etapa                                   | Quem importa informa quais etapas são ganho e perda     |
| Pasta         | `src/modulos/`                                    |                                                       | `src/modules/crm-rota/` foi criada como pedido, ao lado |

**Não trazer do VB, por segurança:**

- Contas de administrador fixas no código (`admin@local.dev`, `admin@admin.com`), com senha inicial publicada no README.
- Aviso da Meta aceito sem conferir a assinatura quando o segredo não está configurado (`helpers/verifyMetaWebhookSignature.ts`).
- Limite que conta antes de gravar, sem trava, e plano com "pro" no nome tratado como sem limite (`middleware/planQuota.ts`).
- Comando de banco montado com texto solto ao gerar fatura (`queues.ts`, perto da linha 3036).
- O código tem licença fechada, anotada em `base-crm/LEIA-ME.md`. Nada dele foi copiado.

## O que foi criado

`src/modules/crm-rota/` ainda **não está ligado a nenhuma tela**.

| Arquivo                      | Para que serve                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `contratos.ts`               | `Contact`, `Deal`, `PipelineStage`, `Conversation`, `Message`, `ChannelConnection`, `QuotaUsage`, tirados do banco |
| `registro.ts`                | ROTA → revenda → cliente, montado com o que a pessoa enxerga                                                       |
| `entrada.ts`                 | O caminho de entrada como função que se pode trocar: login, escolha com prévia dos módulos, abrir                  |
| `adaptadores/planilha.ts`    | Junta contatos repetidos antes de importar                                                                         |
| `adaptadores/vb-solution.ts` | Passa contato, oportunidade, conversa, mensagem, canal e consumo do VB para a ROTA                                 |

Avisos de Google, Meta, site e WhatsApp já têm adaptador em `src/integracoes/`: não foram repetidos. O do Asaas espera a conta.

## Plano do banco

`banco/54-cotas-origem-e-descadastro.sql` rodou no banco de **teste** em 29/12/2026, com o sim do Neto. **Não rodou em produção.**

1. Feito: o banco de teste tinha o `48`.
2. Feito: `54` rodado e conferido no banco de teste.
3. Gerar de novo `src/integrations/supabase/types.ts` e fazer as telas de cota e descadastro.
4. Produção só depois, com outro sim. Ela está no `19`: precisa receber antes os não fictícios do `20` ao `48`.

Para desfazer, basta apagar o que o `54` criou; nada antigo depende dele.

## Checklist antes de subir

Marcado = provado no ensaio local (`banco/ensaio-54.mjs`), num banco descartável com todos os arquivos menos o `49`, que só roda no Supabase.

**Isolamento**

- [x] A direção da empresa B não lê contatos, oportunidades, conversas, mensagens, canais, tarefas, envios, funis, automações, descadastros nem origens da A.
- [x] B não vê a cota da A, não registra nem desfaz descadastro da A.
- [x] Sem login, ninguém lê cota nem origem.
- [x] Cota, descadastro e origem com cinco logins do banco de teste.
- [ ] O `banco/conferir.mjs` inteiro: falta a senha do login `super` neste computador.
- [ ] Arquivos das conversas: B não abre arquivo da A.

**Avisos repetidos**

- [x] A mesma mensagem do WhatsApp entra uma vez só.
- [x] O mesmo formulário enviado duas vezes gera um lead.
- [ ] Dois avisos iguais ao mesmo tempo, no Supabase: o banco local só atende um por vez.
- [ ] Aviso do Asaas pago duas vezes não baixa duas cobranças (quando existir).

**Limites da revenda**

- [x] Usuário e canal além do plano são recusados.
- [x] A cota aceita até o limite exato, recusa o que passa e não soma o recusado; sem cota é sem limite.
- [x] Só quem administra os CRMs muda a cota; só o servidor consome.
- [ ] Dois consumos ao mesmo tempo no último pedaço da cota, no Supabase.

**Descadastro**

- [x] "Sair" e "PARAR" registram; "Vou sair agora" não.
- [x] Quem pediu não recebe boas-vindas, e o lead entra do mesmo jeito.
- [x] O pedido continua valendo se o contato for apagado e cadastrado de novo.
- [ ] O advogado confere as palavras aceitas e se um formulário novo pode reabrir o envio. Hoje não reabre: só a gestão desfaz.
- [ ] Teste com número real, quando os segredos do WhatsApp existirem.
