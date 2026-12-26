import { createFileRoute } from "@tanstack/react-router";

import { Registros } from "@/modulos/base/telas/registros";

export const Route = createFileRoute("/_authenticated/registros")({
  head: () => ({ meta: [{ title: "Registros — ROTA" }] }),
  component: Registros,
});
