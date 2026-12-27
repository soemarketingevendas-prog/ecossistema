# Clientes e CRMs (0.13.0)

Aprovado pelo Neto em 27/12/2026. A SOE Sales administra todos os CRMs, do grupo e vendidos.

## O que entra

1. **Lista:** todos os CRMs, com empresa responsável, plano, módulos, usuários, canais e situação.
2. **Novo CRM:** interno (empresa do grupo, liga módulos) ou externo (cliente, empresa que vendeu, plano,
   módulos, administrador, primeiro vencimento).
3. **Padrão por empresa:** funis, checklist, produtos, campos, etiquetas e departamentos, copiados para o
   cliente novo. Mudar o padrão depois não mexe em quem já é cliente.
4. **Planos e cobrança:** preço, setup, limites, adicionais; cobranças do mês; pagamento marcado à mão.
5. **Usuários do cliente:** o administrador dele cadastra a equipe em Acessos; o painel também cadastra.
6. **Números:** clientes ativos, receita mensal, recebido no mês, atrasado e clientes por empresa.

## Regras

- Cria e muda CRM: diretor do grupo, implantador e direção da SOE Sales (`gere_crms`).
- Vê e mexe em valores: diretor do grupo, direção da SOE Sales e quem tem o Financeiro dela
  (`ve_valores`). O implantador não vê valores, nem pela auditoria.
- Suspender bloqueia a entrada e não apaga nada.
- Limite do plano é conferido no banco. Vazio é sem limite.
- Ninguém da equipe do grupo vira usuário de um cliente pelo painel: entra só por suporte liberado.
- O primeiro vencimento define o dia de todos. Mês sem esse dia vence no último dia.
- Preço novo do plano vale só para contrato novo. Limite novo vale na hora.
- Mensalidade cancelada não volta quando se gera o mês de novo.

## Decisões minhas

- O padrão é uma empresa do tipo `padrao`, uma por marca, separada da operação da própria empresa: o funil
  em que a SOE vende consultoria não é o que a autoescola usa. Reaproveita a tela Configurar.
- Tudo por função do banco: as tabelas novas não têm acesso direto. É o que esconde valores do implantador.
- Limites de Basic, Business e Scale nascem vazios: o Neto ainda não informou.

## Fora

Asaas, multa e juros, nota fiscal, contrato, tela do suporte com permissão, fluxos e agentes de IA no padrão
(entram com esses módulos), endereço e visual próprios do cliente.

## Caminhos considerados

- **Funções no banco e uma tela na SOE Sales (escolhido).**
- Copiar da própria empresa em vez de um padrão: levaria produtos e funil internos para o cliente.
- Portar planos e faturas do VB Solution: outra tecnologia e cobrança por Stripe.
