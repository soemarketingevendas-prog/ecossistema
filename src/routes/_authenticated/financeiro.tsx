import { createFileRoute } from "@tanstack/react-router";

import { SemPermissao } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { noGrupo, veDinheiro } from "@/modulos/financeiro/regras/acesso";
import { Financeiro } from "@/modulos/financeiro/telas/financeiro";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro" }] }),
  component: TelaFinanceiro,
});

function TelaFinanceiro() {
  const acesso = useAcesso();
  if (!noGrupo(veDinheiro, acesso)) return <SemPermissao />;
  return <Financeiro />;
}
