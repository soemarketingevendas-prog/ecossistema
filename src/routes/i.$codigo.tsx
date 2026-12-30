import { createFileRoute } from "@tanstack/react-router";

import { PaginaDaImplantacao } from "@/modulos/base/telas/formulario-implantacao";

/** Formulário de implantação do CRM, aberto ao cliente por um link, sem login. */
export const Route = createFileRoute("/i/$codigo")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Implantação do CRM" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Envie os dados da sua empresa para a implantação do CRM." },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  return <PaginaDaImplantacao codigo={Route.useParams().codigo} />;
}
