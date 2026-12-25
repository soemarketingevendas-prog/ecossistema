# Agenda comercial: desenho e divisão do trabalho

Aprovado pelo Neto em 25/12/2026.

## Para quê

O vendedor abre o dia e vê num lugar só reuniões, tarefas e próximos contatos, sem deixar nada passar.

## O que a tela faz

- Item "Agenda" no menu do CRM (`/marca/<empresa>/agenda`). Semana de segunda a domingo, com
  Anterior, Hoje e Próxima. No celular, um dia embaixo do outro.
- Azul: reunião. Cinza: tarefa e próximo contato. Vermelho: atraso. Sempre com o nome escrito,
  nunca só a cor. Concluído aparece riscado.
- Atrasados de semanas anteriores aparecem numa lista acima da semana.
- **Novo compromisso:** reunião (título, contato, início, fim, responsável, link ou local,
  observação) ou tarefa (título, contato, prazo, responsável).
- **Tocar num item:** editar, concluir ou mudar a data. No próximo contato só a data muda.
- Reuniões da mesma pessoa que se cruzam: a tela avisa e deixa salvar.
- O vendedor vê só a própria agenda. O administrador vê a de todos, com filtro por vendedor, e
  pode marcar para outra pessoa.

## Fora desta entrega

Google Agenda, lembretes, Meet, apagar reunião, repetição e arrastar.

## Caminhos considerados

1. **Uma tela que junta as três fontes (escolhido).** Tarefa e próximo contato continuam onde estão.
2. Copiar tudo para uma tabela de agenda: duas cópias do mesmo prazo, que se desencontram.
3. Biblioteca de calendário: dependência nova para uma lista de sete dias.

## Limites

- As reuniões usam a tabela `reunioes`, que ainda precisa ser criada. A `agendamentos` do banco 3 é de
  atendimento com profissional: exige contato, só aceita horário futuro dentro do expediente e não
  tem título, responsável nem link.
- "Só a própria" vale na tela. Quem protege de verdade é a regra do banco.

## Divisão

**Claude (pronto antes da tela):** `regras/agenda.ts`, `dados/agenda.ts`, `regras/menu.ts`,
demonstração e testes das regras.

**Antigravity:**
- criar `src/modulos/crm/telas/empresa/agenda.tsx`, com `export function Agenda({ empresa }: { empresa: string })`;
- se passar de umas 250 linhas, pôr as janelas em `src/modulos/crm/telas/empresa/compromisso.tsx`;
- ligar `agenda: Agenda` em `src/routes/_authenticated/marca/$marcaId/$tela.tsx`;
- criar `src/modulos/crm/testes/agenda-tela.test.tsx`.
