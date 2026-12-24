import { createFileRoute } from "@tanstack/react-router";

import { Aulas } from "@/modulos/aulas/telas/aulas";

export const Route = createFileRoute("/_authenticated/aulas")({
  head: () => ({ meta: [{ title: "Aulas e validação — Via Direta" }] }),
  component: Aulas,
});
