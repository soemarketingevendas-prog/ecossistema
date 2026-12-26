import { Navigate, Outlet, createFileRoute, useParams } from "@tanstack/react-router";

import { SemPermissao } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { useTempoReal } from "@/modulos/crm/dados/empresa";
import { veAcessosDa, veRegistrosDa } from "@/modulos/base/regras/navegacao";
import { telasDaVia } from "@/modulos/crm/regras/menu";
import { Ligacoes } from "@/modulos/crm/telas/empresa/chamada";

export const Route = createFileRoute("/_authenticated/marca/$marcaId")({
  component: Marca,
});

function Marca() {
  const { marcaId } = Route.useParams();
  const { tela } = useParams({ strict: false });
  const acesso = useAcesso();
  const { empresas, temModulo } = acesso;
  useTempoReal(marcaId, temModulo(marcaId, "crm"));
  // A Via Direta tem funil e telas próprias; do CRM, só passam as de telasDaVia().
  const daEmpresa =
    (tela === "acessos" && veAcessosDa(marcaId, acesso)) ||
    (tela === "registros" && veRegistrosDa(marcaId, acesso));
  if (marcaId === VIA && !daEmpresa && !telasDaVia(acesso).some((t) => t.tela === tela)) {
    return <Navigate to="/painel" replace />;
  }
  if (!empresas.some((e) => e.id === marcaId)) return <SemPermissao />;
  if (!temModulo(marcaId, "conversas")) return <Outlet />;
  return (
    <Ligacoes key={marcaId} empresa={marcaId}>
      <Outlet />
    </Ligacoes>
  );
}
