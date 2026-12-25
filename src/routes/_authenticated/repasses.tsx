import { createFileRoute } from "@tanstack/react-router";

import { Repasses } from "@/modulos/aulas/telas/repasses";

export const Route = createFileRoute("/_authenticated/repasses")({
  head: () => ({ meta: [{ title: "Repasses — Via Direta" }] }),
  component: Repasses,
});
