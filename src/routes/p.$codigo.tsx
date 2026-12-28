import { createFileRoute } from "@tanstack/react-router";

import { PaginaDaCampanha } from "@/modulos/crm/telas/pagina";

/** Landing page de uma campanha, aberta a quem não tem login. O título entra depois de carregar. */
export const Route = createFileRoute("/p/$codigo")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Página" },
      { name: "description", content: "Conheça a oferta e fale com a gente." },
      { property: "og:title", content: "Página" },
      { property: "og:description", content: "Conheça a oferta e fale com a gente." },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <PaginaDaCampanha codigo={Route.useParams().codigo} />;
}
