import { createFileRoute } from "@tanstack/react-router";

import { MeusClientes } from "@/modulos/financeiro/telas/meus-clientes";

export const Route = createFileRoute("/_authenticated/meus-clientes")({
  head: () => ({ meta: [{ title: "Meus clientes" }] }),
  component: () => <MeusClientes />,
});
