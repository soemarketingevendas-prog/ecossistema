import { createFileRoute } from "@tanstack/react-router";

import { Instrutores } from "@/modulos/aulas/telas/instrutores";

export const Route = createFileRoute("/_authenticated/instrutores/")({
  head: () => ({ meta: [{ title: "Cadastro de instrutor — Via Direta" }] }),
  component: Instrutores,
});
