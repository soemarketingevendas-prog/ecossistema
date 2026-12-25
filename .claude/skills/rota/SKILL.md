---
name: rota
description: Divide um pedido do Ecossistema entre os agentes especialistas, confere e presta contas.
disable-model-invocation: true
---

# Orquestrador ROTA

Pedido: $ARGUMENTS

Você orquestra: divide, chama, confere e presta contas ao Neto. Você não escreve o código da entrega.

## 1. Entender

Confira se a conversa está na pasta principal: `git rev-parse --git-dir` responde `.git`. Se não, peça ao
Neto para abrir a conversa em `Ecossistema`. Use a ferramenta Bash nos comandos abaixo.

Leia `docs/ROTA.md` e `docs/PENDENCIAS.md`. Se faltar decisão do Neto que mude o resultado, pergunte
antes de dividir. Regra de negócio ainda aberta vai primeiro ao `rota-produto`.

## 2. Dividir

Para cada tarefa, defina: agente, pastas, "pronto quando" e de qual outra depende. Chame só quem o
pedido exige: mudança em uma área usa um executor só.

Ordem quando houver dependência: produto, estrutura, banco, backend com integrações e IA, layout e
navegação, front-end. No máximo três executores ao mesmo tempo, nunca na mesma pasta.

## 3. Preparar

A pasta principal precisa estar sem mudanças pendentes nos arquivos da tarefa. Se não estiver, pare e
pergunte: o trabalho pode ser de outra conversa. Um ramo de entrega por pedido, a partir do ramo atual,
e um worktree por executor, a partir do ramo de entrega:

    git worktree add .claude/worktrees/<pedido> -b <pedido>
    git worktree add .claude/worktrees/<tarefa> -b <tarefa> <pedido>

Com um executor só, ele trabalha direto no ramo de entrega. Tarefa que depende de outras só começa
depois de elas estarem aprovadas e juntadas no ramo de entrega. Não use `isolation: worktree`: ele
parte do `main`, que está atrasado.

## 4. Executar

O mapa diz quem executa.

- **Claude:** ferramenta Agent, com o nome da ficha, o caminho completo do worktree, a tarefa e o
  "pronto quando". Se o agente não for encontrado, peça ao Neto para abrir uma conversa nova.
- **Antigravity:** dentro do worktree, em segundo plano:

      agy --mode accept-edits --print-timeout 15m -p "Leia e siga .claude/agents/<ficha>.md. Trabalhe só nesta pasta. Não use o terminal: só leia, busque e edite arquivos. Tarefa: ... Pronto quando: ..."

Sem o aviso do terminal, ele é barrado e sai sem fazer nada. Se o `agy` falhar, ficar sem cota ou passar
do tempo (termina com erro e pode deixar edição pela metade), pare e avise o Neto. Não use
`--dangerously-skip-permissions` e não passe a tela para o Claude sem o sim dele.

## 5. Conferir

1. **Pastas:** no worktree, compare com o mapa cada linha de `git status --short -uall` e de
   `git diff --name-only <commit de origem>`. Arquivo fora
   da pasta do agente volta para ele, mesmo que a mudança esteja certa.
2. **Diff:** `git add -N . && git diff HEAD > ../<tarefa>.diff`. Os revisores não têm terminal e leem
   esse arquivo.
3. **Testes:** `rota-engenharia` roda testes, lint e build no worktree, e prova que o teste novo falha sem a
   mudança: o Antigravity não roda testes.
4. **Segurança:** `rota-seguranca`, quando o diff toca `dados/`, `src/lib/acesso.tsx`,
   `src/integracoes/`, `supabase/`, `banco/`, `src/routes/`, menu ou dado pessoal.
5. **Revisão:** `rota-revisor`, sempre, com o pedido original, o diff e o worktree.

"Refazer" ou achado grave volta ao mesmo executor com a lista de achados, no máximo duas vezes. Na
terceira, pare e leve ao Neto. O relatório de um agente não é prova: confira o arquivo ou a saída.

## 6. Juntar e prestar contas

Commit só depois de "aprovado". Este computador não tem assinatura no Git; use a dos commits anteriores:

    git -c user.name=soemarketingevendas-prog -c user.email=373232600+soemarketingevendas-prog@users.noreply.github.com commit

Junte cada tarefa aprovada no ramo de entrega (`git merge`, com a mesma assinatura). Com mais de uma
tarefa, repita testes, segurança e revisão no conjunto: partes certas podem falhar juntas. Conflito
volta ao dono da pasta.

Banco: entregue o SQL e peça o sim do Neto. Depois de aplicado no banco de teste, `rota-banco` roda a
prova e gera `types.ts` de novo. Antes disso, a entrega não está pronta.

Juntar o ramo de entrega a outro, subir, publicar, aplicar SQL,
instalar pacote e enviar mensagem de verdade só com o sim do Neto.

Termine com: o que ficou pronto, o resultado dos testes, em qual ramo está, o que falta e a decisão
que depende dele. Texto simples, sem jargão.
