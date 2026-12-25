import { createFileRoute, redirect } from "@tanstack/react-router";

// O portal não tem página pública: a entrada leva à capa, que exige sessão.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/inicio" });
  },
});
