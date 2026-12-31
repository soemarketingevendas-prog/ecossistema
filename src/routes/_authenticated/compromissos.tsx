import { createFileRoute } from "@tanstack/react-router";

import { AgendaDoGrupo } from "@/modulos/crm/telas/empresa/agenda";

export const Route = createFileRoute("/_authenticated/compromissos")({
  head: () => ({ meta: [{ title: "Agenda" }] }),
  component: AgendaDoGrupo,
});
