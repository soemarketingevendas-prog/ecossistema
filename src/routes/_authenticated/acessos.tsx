import { createFileRoute } from "@tanstack/react-router";

import { Acessos } from "@/modulos/base/telas/acessos";

export const Route = createFileRoute("/_authenticated/acessos")({
  head: () => ({ meta: [{ title: "Acessos — Ecossistema" }] }),
  component: Acessos,
});
