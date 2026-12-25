import { createFileRoute } from "@tanstack/react-router";

import { Agenda } from "@/modulos/aulas/telas/agenda";

export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => ({ meta: [{ title: "Agenda do instrutor — Via Direta" }] }),
  component: Agenda,
});
