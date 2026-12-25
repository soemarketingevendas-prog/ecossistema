import { createFileRoute } from "@tanstack/react-router";

import { Inicio } from "@/modulos/base/telas/inicio";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => ({ meta: [{ title: "Início — Ecossistema" }] }),
  component: Inicio,
});
