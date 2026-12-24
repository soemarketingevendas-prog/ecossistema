import { createFileRoute } from "@tanstack/react-router";

import { MinhasAulas } from "@/modulos/aulas/telas/minhas-aulas";

export const Route = createFileRoute("/_authenticated/minhas-aulas")({
  head: () => ({ meta: [{ title: "Minhas aulas — Via Direta" }] }),
  component: MinhasAulas,
});
