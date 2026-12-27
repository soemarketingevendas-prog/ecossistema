import { createFileRoute, redirect } from "@tanstack/react-router";

import { ENTRADA_POR_EMPRESA, lembrarPorta } from "@/lib/chaves";
import { nomeDaMarca } from "@/marcas";
import { idDe } from "@/modulos/base/regras/entrada";
import { Entrada } from "@/modulos/base/telas/entrada";

/** O link que se manda para fora: só a empresa, sem citar a ROTA nem no título da aba. */
export const Route = createFileRoute("/entrar/$empresa")({
  ssr: false,
  beforeLoad: ({ params }) => {
    if (!ENTRADA_POR_EMPRESA) throw redirect({ to: "/auth" });
    lembrarPorta(idDe(params.empresa));
  },
  head: ({ params }) => {
    const nome = nomeDaMarca(idDe(params.empresa));
    const titulo = nome ? `Entrar — ${nome}` : "Entrar";
    const texto = nome ? `Acesso ao sistema da ${nome}.` : "Acesso ao sistema.";
    return {
      meta: [
        { title: titulo },
        { name: "description", content: texto },
        { property: "og:title", content: titulo },
        { property: "og:description", content: texto },
      ],
    };
  },
  component: Pagina,
});

function Pagina() {
  const empresa = idDe(Route.useParams().empresa);
  return <Entrada key={empresa} empresa={empresa} />;
}
