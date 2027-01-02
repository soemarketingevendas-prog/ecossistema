# Ganhos da equipe, contratos e "Meus clientes"

Situação: o Neto aprovou as seis tabelas em 01/01/2027. Estão no banco de teste (`banco/73`). As telas foram aprovadas no mesmo dia e entram na 0.44.0.

## Por quê

A equipe interna é paga com a receita dos clientes. O Neto quer que a direção e o Luan montem a forma de pagamento de
cada pessoa, que o pagamento do cliente libere a parte de cada um, e que cada profissional veja na ROTA os clientes dele,
o que precisa fazer e quanto vai receber, sem ver o resto.

## O que ele definiu

- Nada fixo no código: percentual, fixo sim ou não, valor por cliente e valor por implantação são campos.
- A comissão do vendedor vale só no primeiro pagamento, o do fechamento. Repetir todo mês é uma opção.
- O fixo se repete todo mês. Não repetir também é uma opção.
- R$ 50 de suporte por cliente ativo: se o cliente atrasar, a diretoria decide, com um campo de observação.
- O percentual da gestora comercial também é campo, inclusive sobre o que ele incide.
- Design: valor combinado por cliente, entre a diretoria e o profissional.
- Conta a data em que o cliente **pagou**, não a da venda. O que foi pago num mês é repassado até o dia 10 do mês seguinte.
- O Luan acompanha contratos, vencimentos, datas de abertura e de corte e a previsão de pagamento.
- Tráfego, design, suporte e financeiro não veem o funil nem precisam entrar na empresa para trabalhar.

## Exemplo da data

Venda em janeiro, cliente paga em fevereiro: em janeiro aparece como previsão; em fevereiro é liberada; é paga até 10 de março.
É a minha leitura das duas falas do Neto ("recebo até o dia 10 de janeiro o que vendi em dezembro" e "entra só no mês em
que ele pagou"). **Confirmar.**

## Banco: seis tabelas novas, nenhuma coluna em tabela antiga

| Tabela              | Guarda                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `formas_de_ganho`   | Por pessoa e empresa: tipo, valor, uma vez ou todo mês, sobre o que incide, se depende do pagamento, observação |
| `contratos`         | Cliente, serviço, valor do fechamento, mensalidade, vencimento, abertura, corte e situação                      |
| `contrato_parcelas` | Cada cobrança do contrato: valor, vencimento, data e forma do pagamento                                         |
| `contrato_pessoas`  | Quem trabalha em cada contrato e o valor combinado, quando for diferente do padrão                              |
| `ganhos`            | O que cada pessoa tem a receber: previsto, liberado, segurado ou pago, com a origem e quem decidiu              |
| `fechamentos`       | O mês de repasse: abertura, corte, data limite (padrão dia 10) e quem fechou                                    |

- A cobrança dos CRMs continua em `cobrancas`; o ganho aponta para ela ou para a parcela. Nada é lançado duas vezes.
- Quem trabalha no cliente já é escolhido na venda (`partes_da_venda`). O contrato nasce com essas pessoas.
- O valor do ganho é gravado na hora: mudar a forma de pagamento depois não mexe no que já foi liberado.
- Desfazer o pagamento do cliente volta o ganho para previsto. Se ele já foi pago à pessoa, o sistema recusa e avisa.

## Quem vê

| Pessoa                    | Vê                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Matias                    | Tudo: entradas e saídas de todas as empresas                                           |
| Luan                      | Contratos, cobranças, ganhos e repasses de todas; sem conversas                        |
| Neto                      | Como Implantador, só os próprios ganhos. No teste, vê tudo pelo login da administração |
| Cada profissional         | Só os próprios ganhos. De outra pessoa ou do contrato, nenhum valor                    |
| Gestora comercial         | Só os próprios ganhos                                                                  |
| Equipe de empresa cliente | Nada disto                                                                             |

A forma de ganho é definida pelo Matias e pelo Luan. Segurar ou liberar com cliente em atraso é só do Matias.

## Telas

1. **Financeiro** (Matias e Luan): contratos, a receber, a pagar à equipe e fechamento do mês.
2. **Formas de pagamento** (Matias e Luan): uma pessoa por vez, com quantas formas ela tiver.
3. **Meus ganhos** (cada um): previsto, liberado, pago e a data limite.
4. **Meus clientes** (cada um): os clientes ativos dele em todas as empresas, o que foi contratado, o que é dele, as
   atividades em aberto e o próximo prazo. Abre o cliente sem entrar na empresa. Usa `clientes_da_empresa()` e as
   atividades que já existem: não precisa de tabela nova.

## Ordem

1. Meus clientes. 2. Contratos e cobranças. 3. Formas de pagamento e ganhos. 4. Fechamento do mês.
   Cada etapa: ensaio no banco descartável, banco de teste, tela e prova de que uma pessoa não lê o ganho da outra.

## Fora desta entrega

Cobrança automática pelo Asaas, nota fiscal, imposto, folha de pagamento, assinatura digital do contrato e transferência
de dinheiro: o sistema calcula e registra; quem paga é o Luan, no banco.
