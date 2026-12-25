import { createFileRoute } from "@tanstack/react-router";

import { Vendas } from "@/modulos/aulas/telas/vendas";

interface Busca {
  negocio?: string;
  instrutor?: string;
  nova?: true;
}

export const Route = createFileRoute("/_authenticated/vendas")({
  validateSearch: (s: Record<string, unknown>): Busca => ({
    ...(typeof s["negocio"] === "string" ? { negocio: s["negocio"] } : {}),
    ...(typeof s["instrutor"] === "string" ? { instrutor: s["instrutor"] } : {}),
    ...(s["nova"] ? { nova: true as const } : {}),
  }),
  head: () => ({ meta: [{ title: "Vendas — Via Direta" }] }),
  component: Pagina,
});

function Pagina() {
  const busca = Route.useSearch();
  return <Vendas {...busca} />;
}
