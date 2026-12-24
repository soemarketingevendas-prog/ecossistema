import { createFileRoute } from "@tanstack/react-router";

import { Funil } from "@/modulos/crm/telas/funil";

export const Route = createFileRoute("/_authenticated/funil")({
  validateSearch: (s: Record<string, unknown>): { aba?: "instrutores" } =>
    s["aba"] === "instrutores" ? { aba: "instrutores" } : {},
  head: () => ({ meta: [{ title: "Funil comercial — Via Direta" }] }),
  component: Pagina,
});

function Pagina() {
  const { aba } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Funil
      aba={aba ?? "alunos"}
      trocarAba={(v) =>
        void navigate({ to: ".", search: v === "instrutores" ? { aba: "instrutores" } : {} })
      }
    />
  );
}
