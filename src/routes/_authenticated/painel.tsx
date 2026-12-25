import { createFileRoute } from "@tanstack/react-router";

import { Painel } from "@/modulos/aulas/telas/painel";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({ meta: [{ title: "Painel da central — Via Direta" }] }),
  component: Painel,
});
