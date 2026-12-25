import { Navigate, Outlet, createFileRoute } from "@tanstack/react-router";

import { SemPermissao } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { useTempoReal } from "@/modulos/crm/dados/empresa";
import { Ligacoes } from "@/modulos/crm/telas/empresa/chamada";

export const Route = createFileRoute("/_authenticated/marca/$marcaId")({
  component: Marca,
});

function Marca() {
  const { marcaId } = Route.useParams();
  const { empresas, temModulo } = useAcesso();
  useTempoReal(marcaId, temModulo(marcaId, "crm"));
  // A Via Direta tem funil e telas próprias.
  if (marcaId === VIA) return <Navigate to="/painel" replace />;
  if (!empresas.some((e) => e.id === marcaId)) return <SemPermissao />;
  if (!temModulo(marcaId, "conversas")) return <Outlet />;
  return (
    <Ligacoes key={marcaId} empresa={marcaId}>
      <Outlet />
    </Ligacoes>
  );
}
