# Rodízio de leads por campanha — desenho

Data: 28/12/2026 · Situação: aprovado pelo Neto em 28/12/2026 e construído na 0.21.0

## Para que serve

Hoje cada campanha de Captação tem um responsável fixo: todo lead novo vai para a mesma pessoa.
Com o rodízio, a campanha passa a ter uma fila de vendedores e cada lead novo vai para o próximo
da fila, na hora em que chega (formulário, Google, Meta ou outra plataforma).

## Formas avaliadas

1. **Rodízio por campanha (escolhida pelo Neto em 28/12/2026).** Fila por campanha, um lead para cada um.
2. Rodízio com limite de leads abertos por vendedor. Mais justo, mais regra para configurar. Fica para depois.
3. Quem pegar primeiro. Concentra nos mais rápidos. Descartada.

## Regras

- A campanha tem uma **fila**: uma ou mais pessoas que podem atender naquela empresa, em ordem.
  Com uma pessoa só, funciona como hoje.
- Lead novo vai para quem está **há mais tempo sem receber** entre os disponíveis. Empate: ordem da fila.
  Assim, quem entra na fila depois recebe o próximo e ninguém fica para trás ao mudar a lista.
- **Quem já atende o contato continua com ele** (regra que já existe). Esse lead não gasta a vez de ninguém.
- Cada pessoa da fila pode ser **pausada** naquela campanha (férias, folga). Pausada, é pulada.
- Quem perdeu o acesso à empresa é pulado sozinho, sem ninguém precisar mexer.
- **Ninguém disponível:** o lead entra sem responsável e o aviso vai para a direção e a gestão comercial,
  como já acontece hoje.
- Lead repetido (mesmo lead enviado duas vezes) não conta no rodízio.
- Dois leads no mesmo segundo nunca vão para a mesma vez: a campanha é travada enquanto escolhe.
- O aviso na hora, a atividade de 1 hora e a anotação continuam iguais, agora para quem recebeu.

## Telas

- **Formulário da campanha:** o campo "Responsável" vira "Quem atende": escolher várias pessoas,
  mudar a ordem, pausar e tirar.
- **Lista de campanhas:** mostra de quem é a próxima vez. Quantos leads cada um recebeu aparece ao editar a campanha.
- Só quem já pode criar e mudar campanha mexe na fila. O vendedor vê, não muda.

## Banco

- Arquivo novo `banco/34-rodizio-de-leads.sql` (teste e produção): tabela da fila
  (campanha, pessoa, ordem, pausada, última vez que recebeu); a fila nasce com o responsável atual de
  cada campanha; `entrar_lead`, `salvar_campanha` e `captacao_da` passam a usar a fila.
  A coluna `responsavel` da campanha fica com a primeira pessoa da fila, para não quebrar nada que já rodou.
- Arquivo `banco/35-rodizio-ficticio.sql` (só teste): duas campanhas fictícias com fila de três pessoas.

## Fora desta entrega

- Limite de leads abertos por vendedor, pesos (um recebe mais que outro) e horário de trabalho.
- Passar o lead adiante se ninguém atender em X minutos (entra com as automações).
- Rodízio para contatos criados à mão ou importados: só leads da Captação.
- Mensagem de boas-vindas (fica nas automações, "quando o lead chegar").

## Como será conferido

- Ensaio do banco: ordem do rodízio, pausa, pessoa sem acesso, contato com dono, fila vazia, lead repetido,
  dois leads ao mesmo tempo.
- Testes das telas: montar a fila, pausar, reordenar.
- No site de teste: enviar leads seguidos e ver cada vendedor receber o seu aviso.
