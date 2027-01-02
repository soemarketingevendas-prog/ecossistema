# Banco de teste (Supabase)

Projeto `supabase-teal-island`, plano grátis, só com dados fictícios. Não é o banco do Lovable.

| Arquivo                                   | O que faz                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-base-v3.sql`                          | A base v3 do Neto, para um banco vazio                                                                                                                                                                                                                      |
| `02-regras-do-aluno.sql`                  | Prazo e taxa configuráveis, pedido de remarcação e trava do repasse                                                                                                                                                                                         |
| `03-crm-telas.sql`                        | Ligações e tipo de uso do canal, que as telas do CRM já leem                                                                                                                                                                                                |
| `04-dados-ficticios.sql`                  | Pessoas, aulas e repasses inventados. Nunca rodar em banco real                                                                                                                                                                                             |
| `05-whatsapp.sql`                         | O que o serviço do WhatsApp usa: conta técnica, envio sem repetição e espaço de arquivos                                                                                                                                                                    |
| `06-reunioes.sql`                         | Reuniões da agenda comercial: cada um vê as suas, o administrador vê todas                                                                                                                                                                                  |
| `07-cargos.sql`                           | Os quatro cargos novos. Rode **sozinho**, antes do `08`: juntos, o banco recusa                                                                                                                                                                             |
| `08-regras-dos-cargos.sql`                | O que cada cargo novo vê e muda. Precisa do `06-reunioes.sql`, que cria a tabela da agenda                                                                                                                                                                  |
| `09-cargos-ficticios.sql`                 | Uma pessoa inventada por cargo novo. Nunca rodar em banco real                                                                                                                                                                                              |
| `10-totais.sql`                           | Contagens para tráfego e estrategista, sem nome nem telefone                                                                                                                                                                                                |
| `11-implantacao-ficticia.sql`             | O Implantador e duas empresas clientes inventadas. Nunca rodar em banco real                                                                                                                                                                                |
| `12-cargos-de-setor.sql`                  | Sócio, supervisor, CS, social media e treinador. Rode **sozinho**, antes do `13`                                                                                                                                                                            |
| `13-regras-dos-setores.sql`               | O que cada um deles vê e quem libera quem. O poder de direção que ele dá ao Financeiro sai no `17`: não pare no meio                                                                                                                                        |
| `14-setores-ficticios.sql`                | Uma pessoa inventada por cargo do `12`. Nunca rodar em banco real                                                                                                                                                                                           |
| `15-elevauto-e-elevare.sql`               | As duas empresas que faltavam no grupo, com CRM e funis. Vale para teste e produção                                                                                                                                                                         |
| `16-cargo-criado.sql`                     | O cargo criado pela direção. Rode **sozinho**, antes do `17`                                                                                                                                                                                                |
| `17-hierarquia-e-departamentos.sql`       | Cargos criados, departamentos liberados por pessoa ("só ver" ou "ver e mexer"), Implantador total no grupo e Financeiro sem poder de direção                                                                                                                |
| `18-hierarquia-ficticia.sql`              | Pessoas e cargos inventados para o `17`. Nunca rodar em banco real                                                                                                                                                                                          |
| `19-registros.sql`                        | Tabela de erros das telas e quem lê os Registros. Precisa do `17`                                                                                                                                                                                           |
| `20-clientes-e-licencas.sql`              | Planos, licenças, cobranças e o padrão que o cliente novo recebe. Precisa do `19`. Vale para teste e produção                                                                                                                                               |
| `21-licencas-ficticias.sql`               | Contrato e cobranças inventados para um cliente do `11`. Nunca rodar em banco real                                                                                                                                                                          |
| `22-empresa-do-grupo.sql`                 | Criar empresa do grupo pela tela de entrada, só para o Diretor do grupo. Precisa do `20`. Vale para teste e produção                                                                                                                                        |
| `23-editar-empresa-e-conversas-do-cs.sql` | Editar, desativar e excluir empresa do grupo, só para o Diretor do grupo, e leitura das conversas de quem já comprou pelo Sucesso do cliente. Precisa do `22`. Vale para teste e produção                                                                   |
| `24-quem-libera-acesso.sql`               | O Implantador e quem a direção marcar liberam acesso nas empresas do grupo, menos direção e financeiro. Precisa do `23`. Vale para teste e produção                                                                                                         |
| `25-ver-como-ficticio.sql`                | **Só no teste, nunca em banco real:** o login de teste navega como cada nível da hierarquia. Inclui pessoas e leads inventados. Precisa do `24`                                                                                                             |
| `26-quem-enxerga-a-rota.sql`              | Quem vê a visão de todas as empresas: o Diretor do grupo, o Implantador e quem eles liberarem. Precisa do `24`. Vale para teste e produção                                                                                                                  |
| `27-pessoas-do-teste.sql`                 | **Só no teste, nunca em banco real:** nomes da equipe no "Ver como", um CRM vendido pela ViagemAds e leads inventados. Precisa do `25` e do `26`                                                                                                            |
| `28-venda-com-responsaveis.sql`           | O que foi vendido, quem cuida de cada parte e quem vê cada cliente. Precisa do `26`. Vale para teste e produção                                                                                                                                             |
| `29-venda-ficticia.sql`                   | **Só no teste, nunca em banco real:** partes da venda e uma venda inventada na ViagemAds. Precisa do `27` e do `28`                                                                                                                                         |
| `30-captacao.sql`                         | Campanhas, formulário público, autorização de contato e junção de repetidos. Precisa do `28`. Vale para teste e produção                                                                                                                                    |
| `31-captacao-ficticia.sql`                | **Só no teste, nunca em banco real:** autorização de exemplo, uma campanha e dois envios inventados. Precisa do `29` e do `30`                                                                                                                              |
| `32-conexoes-de-anuncios.sql`             | Entradas de lead por plataforma de anúncio (Google, Meta e outras) e chegada do lead na hora. Precisa do `30`. Vale para teste e produção                                                                                                                   |
| `33-conexoes-ficticias.sql`               | **Só no teste, nunca em banco real:** duas entradas de exemplo e um lead inventado do Google. Precisa do `31` e do `32`                                                                                                                                     |
| `34-rodizio-de-leads.sql`                 | Fila de quem atende em cada campanha e rodízio dos leads novos. Precisa do `32`. Vale para teste e produção                                                                                                                                                 |
| `35-rodizio-ficticio.sql`                 | **Só no teste, nunca em banco real:** filas de exemplo em duas campanhas inventadas. Precisa do `33` e do `34`                                                                                                                                              |
| `36-pagina-da-campanha.sql`               | Landing page da campanha e contagem de visitas e cliques. Precisa do `34`. Vale para teste e produção                                                                                                                                                       |
| `37-pagina-ficticia.sql`                  | **Só no teste, nunca em banco real:** página de exemplo e visitas inventadas nas duas campanhas fictícias. Precisa do `35` e do `36`                                                                                                                        |
| `38-painel-de-trafego.sql`                | Investimento digitado por campanha, origem e mês, e a consulta do painel de tráfego. Precisa do `36`. Vale para teste e produção                                                                                                                            |
| `39-trafego-ficticio.sql`                 | **Só no teste, nunca em banco real:** investimento inventado nas duas campanhas fictícias. Precisa do `35` e do `38`                                                                                                                                        |
| `40-gerenciador-de-anuncios.sql`          | Endereço do gerenciador de anúncios (BM) de cada cliente, para o botão da tela Clientes. Precisa do `28`. Vale para teste e produção                                                                                                                        |
| `41-gerenciador-ficticio.sql`             | **Só no teste, nunca em banco real:** endereço de exemplo nos clientes fictícios da SOE e da ViagemAds. Precisa do `29` e do `40`                                                                                                                           |
| `42-lead-da-conversa.sql`                 | Mensagem recebida com o código de uma campanha ligada vira card pela campanha, com rodízio. Precisa do `34`. Vale para teste e produção                                                                                                                     |
| `43-conversa-ficticia.sql`                | **Só no teste, nunca em banco real:** uma conversa inventada na ViagemAds com a mensagem da landing page de exemplo. Precisa do `35` e do `42`                                                                                                              |
| `44-atender-mais-rapido.sql`              | Respostas rápidas por empresa, a lista de quem pode receber uma conversa e a nota interna da transferência. Precisa do `17`. Vale para teste e produção                                                                                                     |
| `45-respostas-ficticias.sql`              | **Só no teste, nunca em banco real:** três respostas rápidas inventadas em cada empresa que usa conversas e uma conversa inventada na SOE Sales. Precisa do `44`                                                                                            |
| `46-supervisao-das-conversas.sql`         | Supervisão das conversas: desde quando o cliente espera resposta, o limite de espera por empresa e o quadro da direção e do gestor comercial. Precisa do `44`                                                                                               |
| `47-espera-ficticia.sql`                  | **Só no teste, nunca em banco real:** uma conversa inventada na SOE Sales com o cliente esperando resposta. Precisa do `46`                                                                                                                                 |
| `48-automacoes.sql`                       | Automações, parte 1: regras de boas-vindas por empresa, a fila de mensagens automáticas e o histórico. Precisa do `46`                                                                                                                                      |
| `49-agendador-das-automacoes.sql`         | O agendador que chama o serviço do WhatsApp a cada minuto quando há mensagem automática na fila. Só roda no Supabase. Antes, guardar no cofre o endereço do projeto com o nome `url_do_projeto` e publicar o serviço `whatsapp` atualizado. Precisa do `48` |
| `50-automacao-ficticia.sql`               | **Só no teste, nunca em banco real:** uma regra de boas-vindas inventada e ligada em cada empresa que usa conversas. Precisa do `48`                                                                                                                        |
| `51-quando-ninguem-responde.sql`          | Automações, parte 2: horário de atendimento, as regras de lead sem primeiro contato e de cliente esperando resposta, e o histórico delas. Precisa do `48`                                                                                                   |
| `52-agendador-do-tempo.sql`               | O agendador que roda as regras de tempo a cada minuto. Só roda no Supabase. Precisa do `51` e do `49`                                                                                                                                                       |
| `53-tempo-ficticio.sql`                   | **Só no teste, nunca em banco real:** liga as duas regras de tempo, com atendimento todos os dias das 6h às 23h, em cada empresa que usa conversas. Precisa do `51`                                                                                         |
| `54-agente-de-ia.sql`                     | Automações, parte 3: o agente de IA de cada empresa, a marca de IA nas mensagens e nas conversas, a passagem para uma pessoa e a porta do serviço. Refaz a fila e a regra de tempo. Precisa do `51`                                                         |
| `55-agente-ficticio.sql`                  | **Só no teste, nunca em banco real:** liga um agente de IA na Auto Escola Exemplo. Precisa do `54`                                                                                                                                                          |
| `56-cotas-origem-e-descadastro.sql`       | Cota de consumo por mês, origem de cada oportunidade e descadastro de canais. Rodou só no teste, em 29/12/2026. Precisa do `48`. Vale para teste e produção. Prova local: `banco/ensaio-56.mjs`                                                             |
| `57-ia-respeita-descadastro.sql`          | O agente de IA não responde quem pediu para sair e passa a conversa para uma pessoa. Rodou só no teste, em 29/12/2026. Precisa do `54` e do `56`. Vale para teste e produção. Prova local: `banco/ensaio-56.mjs`                                            |
| `58-equipe-no-teste.sql`                  | **Só no teste, nunca em banco real:** apaga os logins inventados e cria a equipe com nome e hierarquia. Rodou em 29/12/2026. Precisa do `57`. Troque `HASH_DA_SENHA` e `EMAIL_DA_ADMINISTRACAO` antes de rodar. Prova local: `banco/ensaio-56.mjs`          |
| `59-limites-de-consumo.sql`               | Limite de mensagens e de IA no plano, contagem do consumo, avisos e parada do que é automático. Rodou só no teste, em 29/12/2026. Precisa do `57`. Vale para teste e produção. Prova local: `banco/ensaio-59.mjs`                                           |
| `60-avisos-de-consumo.sql` | Corrige quem recebe os avisos de consumo: a direção da empresa, quem administra os CRMs (cargo geral) e, sem ninguém, a administração geral. Rodou só no teste, em 29/12/2026. Precisa do `59`. Vale para teste e produção. Prova local: `banco/ensaio-59.mjs` |
| `61-implantacao.sql` | Implantação do CRM em 16 etapas: uma ficha por empresa cliente, com responsáveis, travas, parada e liberação. Sete etapas o sistema confere sozinho. Ensaio: `ensaio-61.mjs` | Teste e produção |
| `62-formulario-de-implantacao.sql` | Formulário de implantação: link por cliente, sem login, que guarda as respostas e marca a etapa 1. Confere CNPJ, e-mails e telefones. Precisa do `61`. Ensaio: `ensaio-62.mjs` | Teste e produção |
| `63-modulos-sensiveis.sql` | Automações, IA, conexões e desenho do funil só com o Diretor do grupo e o Implantador nas empresas do grupo; conversas ligadas em todas; captação e ficha de aluno na Via Direta. Precisa do `57`. Ensaio: `ensaio-63.mjs` | Teste e produção |
| `64-avisos-da-implantacao.sql` | Avisos da implantação por tarefa, lembretes de 7 dias, histórico da ficha e treinamento na agenda da equipe. Liga o agendador de 5 em 5 minutos onde existe o `pg_cron`. Precisa do `62`. Ensaio: `ensaio-64.mjs` | Teste e produção |
| `65-importar-contatos.sql` | Importar contatos de planilha: a mesma função confere e grava, sem repetir quem já existe. Só direção e gestão comercial. Precisa do `30` e do `63`. Ensaio: `ensaio-65.mjs` | Teste e produção |
| `66-entrada-no-cliente.sql` | Entrada do Diretor do grupo e do Implantador no CRM do cliente, com motivo e registro: livre ou com pedido aprovado pelo cliente, 24 horas. Muda `pode()`, `dirige()` e `minhas_empresas()`. Precisa do `23`. Ensaio: `ensaio-66.mjs` | Teste e produção |
| `67-fluxos-de-atendimento.sql` | Fluxos de atendimento: passos, gatilho nas automações e o andamento de cada conversa. Só quem cuida das automações. Precisa do `63`. Ensaio: `ensaio-67.mjs` | Teste e produção |
| `68-fluxo-ficticio.sql` | **Só no teste.** Um fluxo de exemplo na SOE Sales, com a automação desligada. Precisa do `67` | Só teste |
| `69-quadro-de-atividades.sql` | Quadro de atividades: a tarefa ganha situação (A fazer, Fazendo, Feito), descrição, participantes e comentários. O participante vê, comenta e move; não muda o resto. Precisa do `28`. Ensaio: `ensaio-69.mjs`. |
| `70-agenda-com-participantes.sql` | Agenda com participantes: colegas e convidados de fora na reunião, marca de visto e cancelamento com quem cancelou. O participante vê e pode sair; não edita. Precisa do `69`. Ensaio: `ensaio-70.mjs`. |
| `71-limite-por-etapa.sql` | Limite por etapa do funil, pessoa por pessoa e empresa por empresa. Só acrescenta: sem linha em `acesso_etapas`, nada muda. O contato continua visível. Precisa do `70`. Ensaio: `ensaio-71.mjs` |
| `72-acesso-por-funcao.sql` | Financeiro das empresas do grupo sem conversas e sem leads; departamento Design, sem captação nem tráfego. Troca um trecho de `departamentos_validos` e `cargos_dos`. Precisa do `71`. Ensaio: `ensaio-72.mjs` |
| `73-contratos-e-ganhos.sql` | Contratos, parcelas e pessoas do contrato, formas de ganho, ganhos e fechamento do mês: seis tabelas. Acrescenta um gatilho em `cobrancas`, uma regra que só restringe em `auditoria` e uma linha em `juntar_contatos()`. Precisa do `72`. Ensaio: `ensaio-73.mjs` |
| `74-google-agenda.sql` | Google Agenda: a conta Google de cada pessoa (chave no cofre, sem leitura pelo navegador) e o evento de cada reunião. Só o serviço `google-agenda` alcança as chaves, com a prova dele. Precisa do `70`. Ensaio: `ensaio-74.mjs`. |
| `conferir-isolamento.sql` | **Só no teste:** entra como cada pessoa do `58` e como um cliente, confere 128 provas de isolamento e desfaz tudo. Termina em erro de propósito: "TUDO CERTO" é o resultado bom. Precisa do `58` e do `73` |

Rode na ordem. Mudança nova vira um arquivo novo: não edite um que já rodou.

## Testar no computador

Crie `.env.local` na raiz (o Git ignora) com `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e
`VITE_TESTE_SENHA`. Rode `npm run dev` e abra `/auth`: aparece um botão por perfil (depois do `58`, só os de instrutor e aluno entram; os outros usam e-mail e senha). Esses botões não
existem no site publicado.

## Site de teste

A branch `teste` publica na Vercel usando este banco: entra com e-mail (`<nome>@teste.example`, a lista está no `58`) e a
senha de teste. Quem decide é a variável `VITE_DEMONSTRACAO=0`, cadastrada na Vercel para essa branch
e para a `producao`. Sem ela, a montagem usa a demonstração.

## Banco de produção

Projeto `rota-producao` (São Paulo), usado só pela branch `producao`. Recebeu os arquivos 01, 02, 03, 05, 06,
07, 08, 10, 12, 13, 15, 16, 17 e 19 em 26/12/2026. Os fictícios (04, 09, 11, 14, 18, 21, 25, 27, 29, 31 e 33) e o `conferir.mjs` nunca rodam nele. Arquivo novo entra
primeiro no banco de teste e depois aqui, antes de publicar a tela que precisa dele.

`node banco/conferir-equipe.mjs` entra como cada pessoa do `58` e confere empresas, vendas, financeiro e quem libera acesso.

`node banco/conferir.mjs` prova todas as regras com um login por perfil. Ele usa os logins que o `58` apaga: rode em um banco
de teste novo, com os arquivos até o `57`.

O login Comercial também entra na SOE Sales, para testar o CRM como vendedor. Num banco novo, rode depois do `04`:

```sql
insert into public.acessos(email, perfil, empresa_id)
values ('comercial@teste.example', 'comercial', 'soe-sales') on conflict do nothing;
```

## Conta técnica do WhatsApp

Depois do `05`, crie em **Authentication > Users** um usuário só para o serviço, com senha própria e e-mail
confirmado. Não dê a ele nenhum acesso de equipe. Depois rode, trocando o e-mail:

```sql
insert into public.contas_servidor(usuario_id, uso)
select id, 'whatsapp' from auth.users where email = 'EMAIL_DA_CONTA_TECNICA';
```

Para desligar na hora: `update public.contas_servidor set ativa = false;`

## Chaves

A chave `publishable` pode ficar no navegador: quem protege são as regras de acesso. Chave do Asaas, do
Orkesio e a `secret` do Supabase ficam só em **Edge Functions > Secrets**, no painel do Supabase.
