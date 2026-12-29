import { Navigate, createFileRoute } from "@tanstack/react-router";

import { Cabecalho, Vazio } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { telaDeImplantacao } from "@/modulos/base/regras/implantacao";
import { telasDa } from "@/modulos/crm/regras/menu";

export const Route = createFileRoute("/_authenticated/marca/$marcaId/")({
  component: Inicio,
});

function Inicio() {
  const { marcaId } = Route.useParams();
  const acesso = useAcesso();
  const primeira = telasDa(marcaId, acesso)[0];
  if (primeira)
    return (
      <Navigate to="/marca/$marcaId/$tela" params={{ marcaId, tela: primeira.tela }} replace />
    );
  if (telaDeImplantacao(marcaId, acesso) === "cliente")
    return (
      <Navigate to="/marca/$marcaId/$tela" params={{ marcaId, tela: "implantacao" }} replace />
    );
  return (
    <div>
      <Cabecalho titulo={acesso.empresas.find((e) => e.id === marcaId)?.nome ?? ""} />
      <Vazio>Módulo em preparação</Vazio>
    </div>
  );
}
