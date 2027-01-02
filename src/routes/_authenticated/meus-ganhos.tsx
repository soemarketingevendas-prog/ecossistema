import { createFileRoute } from "@tanstack/react-router";

import { MeusGanhos } from "@/modulos/financeiro/telas/meus-ganhos";

export const Route = createFileRoute("/_authenticated/meus-ganhos")({
  head: () => ({ meta: [{ title: "Meus ganhos" }] }),
  component: () => <MeusGanhos />,
});
