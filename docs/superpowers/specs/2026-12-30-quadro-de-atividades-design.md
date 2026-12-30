# Quadro de atividades

Situação: aprovado pelo Neto em 30/12/2026 e construído na 0.40.0 (`banco/69`). Diferença do desenho: os números 67 e a versão 0.39.0 foram usados pelos fluxos de atendimento.

## Por quê

O Neto quer (30/12/2026) um quadro de atividades na ROTA, parecido com o Trello: todos da equipe têm o quadro, cada
pessoa vê só as atividades em que foi incluída, e os gestores veem também as dos departamentos deles. A venda que
inclui CRM já vira atividade para o Implantador; isso continua.

## O que já existe

A tela Atividades é uma lista de tarefas. Cada tarefa tem um responsável só, título, prazo e "feita". A venda com
responsáveis (0.18.0) e a implantação (0.33.0 a 0.36.0) já criam tarefas para a pessoa certa. Quem coordena uma área
já enxerga as tarefas da equipe dela.

## O que muda

- **Dois jeitos de ver a mesma tela:** "Lista" (como hoje) e "Quadro". O sistema lembra a escolha de cada pessoa.
- **Quadro com três colunas fixas:** A fazer, Fazendo e Feito. O cartão mostra título, prazo, responsável, empresa e
  quantas pessoas estão nele. Prazo vencido aparece destacado. A coluna Feito mostra os últimos 30 dias.
- **Mover:** arrastando o cartão ou pelo botão "Mover para" dentro dele (para celular e teclado).
- **Participantes:** além do responsável, a atividade pode ter outras pessoas da equipe. Quem cria ou o responsável
  inclui e tira. Quem foi incluído vê a atividade, comenta e move; não apaga nem troca o responsável.
- **Descrição e comentários:** o cartão aberto tem um texto de descrição e uma lista de comentários com autor e hora.
- **Quem vê o quê:** a pessoa vê as atividades em que é responsável ou participante. O gestor ou coordenador vê as da
  equipe dele, como já é hoje. A direção da empresa vê todas da empresa. Nada muda nas regras de hoje; só se soma o
  participante.
- **Tarefas automáticas** (venda, implantação, avisos) entram na coluna A fazer, como qualquer outra.

## Caminhos considerados

1. **Quadro sobre as tarefas que já existem (escolhido).** Uma coluna de situação, a descrição, os participantes e os
   comentários. Aproveita tudo que já cria tarefa e todas as regras de quem vê.
2. **Quadro novo e separado**, com colunas criadas por cada equipe, checklists e anexos. Fica mais perto do Trello,
   mas duplica Atividades e as tarefas automáticas teriam de ser levadas para lá. Fica para depois, se fizer falta.
3. **Só a visão em quadro, sem participantes.** Menor, mas não atende "ver onde fui incluído".

## Banco (arquivo novo em `banco/`, número conferido na hora)

- `tarefas`: colunas novas `situacao` (`a_fazer`, `fazendo`, `feita`), `descricao` e `criada_por`. Tarefa já feita
  nasce em `feita`; as outras, em `a_fazer`. `feita_em` continua valendo e anda junto com a situação.
- `tarefa_participantes` (tarefa, e-mail) e `tarefa_comentarios` (tarefa, autor, texto, hora).
- Leitura: soma a regra "sou participante". Mover e comentar: responsável, participante ou quem já podia mexer.
  Incluir e tirar participante: quem criou, o responsável ou quem já podia mexer. Só entra quem é da equipe daquela
  empresa.

## Decisões minhas, para o Neto corrigir

- Colunas fixas (três), iguais para todos.
- Vale em todas as empresas com CRM, inclusive no CRM dos clientes, porque a tela é a mesma.
- Sem aviso por sininho, e-mail ou WhatsApp ao ser incluído: a atividade aparece no quadro da pessoa.

## Fora desta entrega

Colunas personalizadas, checklist dentro do cartão, anexos, etiquetas coloridas, repetição, avisos fora do sistema,
Google Agenda (projeto seguinte).

## Como conferir

Ensaio no banco descartável: participante vê e move, não apaga; quem não foi incluído não vê; gestor vê a da equipe;
só entra participante da equipe da empresa; mover para Feito grava `feita_em` e voltar apaga; tarefa automática nasce
em A fazer. Teste de tela: as três colunas, mover pelo botão, incluir participante e comentar.
