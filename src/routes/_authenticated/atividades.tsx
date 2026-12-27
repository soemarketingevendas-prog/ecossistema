import { createFileRoute } from "@tanstack/react-router";

import { Tarefas } from "@/modulos/crm/telas/empresa/tarefas";

export const Route = createFileRoute("/_authenticated/atividades")({
  head: () => ({ meta: [{ title: "Atividades" }] }),
  component: () => <Tarefas />,
});
