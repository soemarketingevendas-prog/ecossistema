# Plano: Clientes e CRMs (0.13.0)

Desenho: `docs/superpowers/specs/2026-12-27-clientes-e-crms-design.md`. Ramo `clientes-crm`, saindo de `teste`.

1. `banco/20-clientes-e-licencas.sql` e `banco/21-licencas-ficticias.sql`. Prova: ensaio local por perfil.
2. `src/modulos/base/regras/crms.ts` (situação, números, quem vê) e `dados/crms.ts` (leituras e gravações).
3. `src/modulos/base/telas/crms/`: lista e números, novo CRM, ficha, padrão, planos, cobranças.
4. Rota `/marca/soe-sales/crms`, menu, Acessos para o administrador do cliente, demonstração, tipos.
5. Testes de regra e de tela, conferência na demonstração, revisão independente, documentos e versão.

## Conferir de propósito

- Implantador não recebe valor em nenhuma resposta.
- Cliente e vendedor não leem nem mudam nada do painel.
- Cópia do padrão não traz produto nem funil da empresa do grupo.
- Limite: último lugar disputado, reativar pessoa, plano reduzido.
- Vencimento 31 em fevereiro; gerar o mês duas vezes.
