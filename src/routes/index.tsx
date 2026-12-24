import { createFileRoute, redirect } from "@tanstack/react-router";

// O portal não tem página pública: a entrada leva ao painel, que exige sessão.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/painel" });
  },
});
