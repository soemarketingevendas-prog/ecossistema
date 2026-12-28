import { createFileRoute } from "@tanstack/react-router";

import { PaginaDoFormulario } from "@/modulos/crm/telas/formulario";

/** Formulário de uma campanha, aberto a quem não tem login. O nome da empresa entra depois de carregar. */
export const Route = createFileRoute("/f/$codigo")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Formulário" },
      { name: "description", content: "Preencha para falarmos com você." },
      { property: "og:title", content: "Formulário" },
      { property: "og:description", content: "Preencha para falarmos com você." },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <PaginaDoFormulario codigo={Route.useParams().codigo} />;
}
