import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/geral")({
  beforeLoad: () => {
    throw redirect({ to: "/inicio" });
  },
});
