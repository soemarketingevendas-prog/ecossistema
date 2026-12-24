import { createFileRoute } from "@tanstack/react-router";

import { EncontrarInstrutor } from "@/modulos/aulas/telas/encontrar-instrutor";

export const Route = createFileRoute("/_authenticated/encontrar-instrutor")({
  head: () => ({ meta: [{ title: "Encontrar instrutor — Via Direta" }] }),
  component: EncontrarInstrutor,
});
