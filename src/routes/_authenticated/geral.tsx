import { createFileRoute } from "@tanstack/react-router";

import { Capa } from "@/modulos/base/telas/capa";

export const Route = createFileRoute("/_authenticated/geral")({
  head: () => ({ meta: [{ title: "Painel geral — Ecossistema" }] }),
  component: Capa,
});
