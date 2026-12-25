# Página inicial com números por cargo

Desenho aprovado pelo Neto em 25/12/2026, com o departamento Implantação. É a entrega 2 de
[Distribuição de tarefas](2026-12-25-distribuicao-de-tarefas-design.md).

## Para quê

A pessoa entra e vê, num lugar só, os atalhos das empresas dela e os números do cargo dela. Clicar num
número abre a lista que o forma. Número sem dado real aparece como "Ainda não ligado", nunca inventado.

## Quem vê o quê

O cargo vale por empresa: a mesma pessoa pode ver Comercial numa e Financeiro em outra.

| Cargo | Departamentos |
| --- | --- |
| Diretor do grupo | Todos |
| Diretor da empresa | Comercial, Marketing e tráfego, Financeiro, Operação, Atendimento |
| Gestor comercial | Comercial (time todo), Operação |
| Executivo comercial | Comercial, só o que está no nome dele |
| Financeiro | Financeiro |
| Atendimento e CS | Atendimento, Operação |
| Gestor de tráfego | Marketing e tráfego, só totais |
| Estrategista | Comercial e Marketing e tráfego, só totais |
| Implantador | Implantação |
| Consultor externo | Aviso, até o Neto definir |

Instrutor e aluno continuam em "Minhas aulas". Quem é de empresa cliente continua indo direto para a
empresa dele: esta página é da equipe do grupo.

## A conta de cada número

Período: 7, 30 ou 90 dias, contando hoje. "Agora" não muda com o período. **Venda** é pacote pago
onde existe o módulo de aulas (Via Direta) e negócio ganho nas outras empresas.

| Departamento | Número | Conta |
| --- | --- | --- |
| Comercial | Leads novos | Negócios criados no período, comparados com o período anterior |
| | Vendas | Vendas no período, comparadas com o período anterior |
| | Faturamento | Soma do valor dessas vendas |
| | Conversão | Dos leads que chegaram no período, quantos já compraram |
| | Leads parados | Agora: abertos, sem anotação nem mudança de etapa há 5 dias ou mais e sem próximo contato marcado para a frente |
| | Reuniões | Com data dentro do período, até este momento |
| Marketing e tráfego | Origem dos leads | Quantas origens trouxeram lead; a lista mostra quantos cada uma trouxe |
| | Gasto em anúncios, custo por lead | Ainda não ligados: Meta e Google |
| Financeiro | Recebido | Pacotes pagos no período |
| | A receber | Agora: pacotes aguardando pagamento |
| | Repasses a pagar | Agora: repasses que ainda não foram pagos |
| | Cobranças em atraso, contas a pagar | Ainda não ligados: Asaas |
| Operação | Aulas dadas | Aulas concluídas com início no período |
| | Aulas para resolver | Agora: a mesma conta do Painel da central |
| | Instrutores ativos | Agora: aprovados e ativos |
| | Cadastros com pendência | Agora: a mesma conta do Painel da central |
| Atendimento | Conversas abertas | Agora: todas as que não foram encerradas |
| | Sem responsável | Agora: dessas, as sem atendente |
| | Primeira resposta | Média entre a primeira mensagem do contato e a primeira resposta, nas conversas criadas no período |
| Implantação | Em implantação, prontos | Empresas clientes com algum dos cinco passos faltando, ou com todos feitos |
| | Sem WhatsApp | Clientes sem canal de WhatsApp ligado |
| | Esperando liberação | Pedidos de acesso ainda não liberados pelo cliente |
| | As 16 etapas | Ainda não ligado: falta a ficha de implantação |

Os cinco passos: algum módulo ligado, funil ativo, diretor com acesso ativo, setor com alguém da equipe,
WhatsApp ligado.

Abaixo do Comercial: "Onde estão os leads que chegaram no período" e, com mais de uma empresa, "Faturamento por empresa".

## O que mudou do desenho para cá

- **Empresa "ainda não ligada":** é a que está com o módulo de CRM desligado. No banco de teste as cinco
  estão com ele ligado, então SOE, Studio UFO e ViagemAds mostram zero, e não "ainda não ligada".
- **Financeiro:** só a Via Direta registra pagamento. Nas outras, venda não quer dizer dinheiro recebido.
  Por isso Recebido, A receber e Repasses só somam a Via Direta.
- **Conversão:** segue a conta que já existe em Vendas e Relatórios. Vendas divididas por leads passaria
  de 100% num mês com muitas vendas de leads antigos.

- **Funil de Prospecção:** fica fora do Comercial e do Marketing. Nele, "Qualificado" fecha como ganho, mas não
  é venda. Quem avança conta quando vira negócio no funil de vendas. Relatórios continua separado por funil.
- **Só totais:** a função do banco aceita apenas dias inteiros, no mínimo 7, e junta em "Outras" a origem
  que só um contato tem. Origem é texto livre e pode trazer um nome ou telefone. Comparar dois períodos
  deslocados em um dia ainda mostra as contagens daquele dia.
- **Esperando liberação:** o Implantador vê os pedidos dele; o diretor do grupo vê todos.
- **Dois cargos na mesma empresa:** estrategista que também vende vê os totais da empresa, sem listas.

## Caminhos considerados

1. **Ler as tabelas que cada cargo já pode ler, e uma função só de totais para tráfego e estrategista
   (escolhido).** O banco já protege as tabelas, e a lista sai das mesmas linhas do número.
2. Uma função no banco para todos os números: uma consulta só, mas repete todas as permissões.
3. Liberar as tabelas de vendas para tráfego e estrategista e esconder nomes na tela: nome e telefone
   chegariam ao navegador.

## Fora daqui

Ficha das 16 etapas, anúncios, Asaas, metas, exportar para planilha e escolher quais números aparecem.
O "Painel geral" sai: esta página o substitui. O "Painel da central" fica: é o trabalho do dia.
