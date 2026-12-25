# Distribuição de tarefas da ROTA

Ordem e quatro cargos novos aprovados pelo Neto em 25/12/2026. Nada foi construído ainda.

## Para quê

Cada pessoa do grupo entra num lugar só, vê os números e as ferramentas do cargo dela, e nada além
disso. Quem tem acesso a tudo enxerga as cinco empresas e clica para detalhar.

São seis entregas separadas. Cada uma tem desenho, aprovação e revisão próprios.

## Cargos e acessos (proposta)

O banco já libera pessoa por empresa: a mesma pessoa pode ter várias empresas, com cargo diferente
em cada uma. Faltam quatro perfis. Perfil novo nasce sem ver nada, até a regra do banco liberar.

| Cargo | Perfil no banco | Vê | Não vê |
| --- | --- | --- | --- |
| Diretor do grupo | `super` (existe) | Tudo das cinco empresas | Dados de cliente final sem liberação |
| Diretor de uma empresa | `admin` (existe) | Tudo da empresa dele | Outras empresas |
| Gestor comercial | `gestor_comercial` (novo) | Funil, agenda, vendas e aulas de todos os vendedores. Conversas como um vendedor: as próprias e as sem dono | Financeiro, conexões |
| Executivo comercial | `comercial` (existe) | Os próprios leads, conversas e agenda | Carteira dos colegas |
| Gestor de tráfego | `trafego` (novo) | Clientes, contas de anúncio e resultados das empresas liberadas | Conversas, financeiro |
| Estrategista de marketing ou de vendas | `estrategista` (novo) | Indicadores, anúncios e Universidade, sem editar | Conversas, financeiro |
| Consultor externo | `consultor` (novo) | Só leitura do que for liberado, com data para acabar | O resto |
| Implantador | `gestor_crm` (existe) | Configuração de funis, canais e módulos | Conversas de cliente sem liberação |
| Financeiro | `financeiro` (existe) | Cobranças, documentos, conciliação e pagamentos | Configurações |
| Atendimento e CS | `suporte` (existe) | Conversas e clientes | Financeiro |

Caminhos considerados:

1. **Quatro perfis novos no banco (escolhido).** O banco protege de verdade e o padrão atual continua.
2. Só um nome de cargo na tela, usando os perfis atuais: rápido, mas o gestor de tráfego leria conversas.
3. Permissão marcada caixa por caixa para cada pessoa: flexível, difícil de conferir e fácil de errar.

## Ordem e responsáveis

Em toda entrega, `rota-engenharia` prova, `rota-seguranca` confere acessos e `rota-revisor` fecha.
Telas, visual e menu são executados pelo Antigravity.

### 0. Juntar o que está aberto

| Agente | Tarefa |
| --- | --- |
| estrutura | Juntar `agenda-comercial` (já tem WhatsApp e ROTA) com `banco-de-teste` e `banco-whatsapp` |
| engenharia | Rodar testes e build no resultado |

Depende de a outra conversa terminar o `banco-whatsapp`, que tem mudança não salva.
**Pronto quando:** um ramo só tem tudo, com os testes passando.

### 1. Cargos e acessos

| Ordem | Agente | Tarefa |
| --- | --- | --- |
| 1 | produto | Fechar a tabela de cargos e escrever o que cada um vê |
| 2 | banco | Arquivo novo em `banco/` com os perfis e as regras. Rodar no teste só com o sim do Neto |
| 3 | backend | Espelhar os perfis no acesso e criar uma pessoa fictícia por cargo |
| 4 | frontend | Tela Acessos: escolher pessoa, cargo, empresas e data final |
| 4 | navegacao | Menu e página de entrada de cada cargo |

**Pronto quando:** cada cargo entra no banco de teste e uma prova mostra o que ele vê e o que é negado.

### 2. Página inicial com indicadores

| Ordem | Agente | Tarefa |
| --- | --- | --- |
| 1 | produto | Escolher até seis números por departamento, com a conta de cada um |
| 1 | layout | Desenho para aprovar antes do código, a partir do "Painel geral" e do Dashboard Gerencial |
| 2 | backend | Consultas por empresa, período e departamento |
| 3 | frontend | Cartões que abrem o detalhe; filtro de empresa e período; celular |

Departamentos: Comercial, Marketing e tráfego, Financeiro, Operação e Atendimento. Número sem dado
real aparece como "ainda não ligado", nunca inventado. Os atalhos das empresas continuam.
**Pronto quando:** clicar num número abre a lista que forma aquele número, e cada cargo vê só o seu.

### 3. Central do gestor de tráfego

| Ordem | Agente | Tarefa |
| --- | --- | --- |
| 1 | banco | Contas de anúncio ligadas ao cliente e à empresa |
| 2 | backend | Ler e cadastrar contas |
| 3 | frontend | Empresa, lista de clientes, botão que abre o gerenciador do cliente |
| 4 | integracoes | Depois: gasto, leads e custo por lead vindos da Meta e do Google |

O atalho usa o login da pessoa na Meta ou no Google: ela precisa já ter acesso àquela conta.
**Pronto quando:** em três cliques o gestor sai da empresa e chega no gerenciador do cliente certo.

### 4. Conexões da empresa e dos clientes

| Ordem | Agente | Tarefa |
| --- | --- | --- |
| 1 | integracoes | WhatsApp por QR Code com número real (código pronto) |
| 2 | integracoes | Google Agenda |
| 3 | integracoes | WhatsApp oficial e coexistência, Instagram e Facebook |
| 3 | frontend | Tela Conexões com uma linha por canal e a situação de cada um |

QR Code não é o caminho oficial da Meta: há risco de bloqueio, e nada de disparo em massa. O item 3
depende de aplicativo e empresa verificados na Meta.
**Pronto quando:** cada canal conecta, recebe, envia e desconecta com conta real.

### 5. Universidade SOE

| Ordem | Agente | Tarefa |
| --- | --- | --- |
| 1 | integracoes | Ver o que a TheMembers permite, depois do login do Neto |
| 2 | produto | Quais cursos cada cargo e cada autoescola vê |
| 3 | navegacao, frontend | Item no menu e lista de cursos |

O conector serve ao Claude, não ao site. O site precisa da API da TheMembers ou começa por um atalho.
**Pronto quando:** a pessoa abre pelo menu e vê só o que o cargo permite.

### 6. Completar o CRM e a Via Direta

| Agente | Tarefa |
| --- | --- |
| produto | Comparar o nosso CRM com o da SOE Sales, tela a tela |
| banco, backend | Funis das outras empresas com as etapas que o time já usa |
| produto, banco, backend, frontend | Via Direta: indicação, crédito de recompra, ranking, avaliação e mapa |

**Pronto quando:** a lista de diferenças está aprovada e cada item virou entrega ou foi descartado.

`rota-ia` fica sem tarefa até o WhatsApp real funcionar: transcrição e qualificação dependem dele.

## O que os documentos mostraram

- **Código do CRM:** o conector entrega dados e ações, não código. O sistema é da GrowTalks. Vamos
  refazer as funções no nosso, sem copiar código.
- **Funis atuais:** são 7, para 4 empresas. A Via Direta não está lá. As etapas são quase as mesmas:
  Novo Lead, Contato e Qualificação, Diagnóstico agendado, Proposta a agendar, Proposta agendada,
  Decisão pendente, Aceite e dados, Contrato e formalização, Venda finalizada.
- **Erro nos funis atuais:** "Venda Finalizada" dos dois funis da ViagemAds não está marcada como
  ganho, e só o funil da SOE Sales marca "Venda Perdida" como perda. Relatório por esse marcador sai errado.
- **Página inicial:** o combinado de 25/12 era "só atalhos". O pedido novo muda isso.

## Só o Neto pode fazer

- Entrar no CRM da SOE Sales e na TheMembers.
- Dizer quem ocupa cada cargo e em quais empresas.
- Criar e verificar o aplicativo na Meta e no Google.
- Confirmar com o Matias e o Daniel antes de abrir para pessoas reais.

## Fora daqui

Aplicativo de celular, automação de anúncios, comissões e cobrança pelo Asaas.
