# Formulário que vira card: plano de construção

**Meta:** um formulário público por campanha cria o contato, o card e a atividade, com origem e autorização guardadas.

**Desenho:** `docs/superpowers/specs/2026-12-27-formulario-que-vira-card-design.md`, aprovado em 28/12/2026.

**Como:** as regras ficam em `banco/30-captacao.sql`. As tabelas novas não aceitam gravação direta; tudo passa por
funções. Só duas funções aceitam quem não tem login: `formulario` e `enviar_formulario`. Versão 0.19.0.

## Regras que valem para tudo

- O banco sobe antes da tela. O `30` vale para teste e produção; o `31` é fictício e só do teste.
- Nada de cor escrita nas telas; formulário público não cita a ROTA.
- Via Direta (módulo de aulas) fica fora: as funções recusam.

## Partes

1. **Banco** (`banco/30-captacao.sql`, ensaio em PGlite)
   - Tabelas `captacao_lgpd`, `campanhas`, `captacao_envios`, `captacao_limites`; coluna `contatos.repetido_de`.
   - `captacao_da(empresa)`: campanhas com números, texto da LGPD e opções do editor, sem dado de lead.
   - `salvar_campanha(empresa, p)`, `ligar_campanha(id, ligar)`, `salvar_lgpd(empresa, p)`.
   - `formulario(codigo)` e `enviar_formulario(codigo, p)`, para `anon`.
   - `juntar_contatos(fica, sai)`; `tg_negocio` só deixa trocar de contato durante a junção.
   - Origem obrigatória em `salvar_contato` e na gravação direta; antigos viram "Não informada".
2. **Telas**: `src/modulos/crm/{regras,dados}/captacao.ts`, `telas/empresa/captacao.tsx`, `telas/formulario.tsx`,
   rota `/f/$codigo`, `public/formulario.js`, menu e rota da empresa.
3. **Ficha do contato**: origem com sugestões, "De onde veio", "Pode ser repetido" e "Juntar com outro".
4. **Demonstração, testes, manual, ROTA.md e pendências.**
5. **Teste no ar**: SQL no banco de teste, publicação, conferência no navegador e código numa página de exemplo.

## O que mais pode dar errado (cada um com teste)

- Dois envios iguais ao mesmo tempo: um card só.
- Etapa, funil, produto ou responsável da campanha apagados depois de ligada: o lead entra mesmo assim.
- Texto da LGPD trocado enquanto a pessoa preenche: pede para aceitar de novo, sem perder o que foi escrito.
- Resposta gigante, pergunta que não existe na campanha ou opção fora da lista: recusa.
- Juntar dois contatos com conversa aberta no mesmo canal: nenhuma mensagem se perde.
