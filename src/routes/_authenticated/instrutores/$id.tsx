import { createFileRoute } from "@tanstack/react-router";

import { FichaInstrutor } from "@/modulos/aulas/telas/ficha-instrutor";

export const Route = createFileRoute("/_authenticated/instrutores/$id")({
  head: () => ({ meta: [{ title: "Instrutor — Via Direta" }] }),
  component: Pagina,
});

function Pagina() {
  const { id } = Route.useParams();
  return <FichaInstrutor key={id} id={id} />;
}
