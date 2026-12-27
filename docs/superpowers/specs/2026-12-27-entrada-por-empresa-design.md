# Entrada por empresa (0.14.0)

Pedido do Neto em 27/12/2026, em modo aditivo: somar uma entrada com seletor de empresa, login no contexto dela,
módulos e cadastro de empresa, sem trocar nada do que existe. O inventário e a contagem estão em
[DELTA_ROTA.md](../../../DELTA_ROTA.md).

- **Chave:** `src/lib/chaves.ts`. Desligada, `/entrada` leva para `/auth` e nada muda.
- **Quem decide é o banco:** a escolha muda cor e destino. Depois do login, `minhas_empresas()` diz se a pessoa entra.
- **Cargo não se escolhe no login:** vem de `acessos`.
- **Empresa nova:** só pela função `criar_empresa_do_grupo`, que confere o Diretor do grupo no banco. Cliente que compra
  o CRM continua no painel Clientes e CRMs.
- **Criar senha e recuperar senha** continuam em `/auth`, com um link.
