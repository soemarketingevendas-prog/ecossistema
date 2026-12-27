import { createFileRoute, redirect } from "@tanstack/react-router";

import { ENTRADA_POR_EMPRESA, lembrarPorta } from "@/lib/chaves";
import { idDe } from "@/modulos/base/regras/entrada";
import { Entrada } from "@/modulos/base/telas/entrada";

export const Route = createFileRoute("/entrada")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { empresa?: string } =>
    typeof s["empresa"] === "string" ? { empresa: idDe(s["empresa"]) } : {},
  beforeLoad: () => {
    if (!ENTRADA_POR_EMPRESA) throw redirect({ to: "/auth" });
    lembrarPorta(null);
  },
  head: () => ({
    meta: [
      { title: "Entrar — ROTA" },
      { name: "description", content: "Entrada do portal interno ROTA." },
    ],
  }),
  component: Pagina,
});

function Pagina() {
  const { empresa } = Route.useSearch();
  return <Entrada inicial={empresa ?? ""} />;
}
