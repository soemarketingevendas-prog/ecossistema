import { createFileRoute } from "@tanstack/react-router";

import { Cabecalho, SemPermissao, Vazio } from "@/components/base";
import { useAcesso } from "@/lib/acesso";

export const Route = createFileRoute("/_authenticated/marca/$marcaId")({
  head: () => ({ meta: [{ title: "Módulo em preparação — Ecossistema" }] }),
  component: Marca,
});

function Marca() {
  const { marcaId } = Route.useParams();
  const { empresas } = useAcesso();
  const empresa = empresas.find((e) => e.id === marcaId);
  if (!empresa) return <SemPermissao />;
  return (
    <div>
      <Cabecalho titulo={empresa.nome} />
      <Vazio>Módulo em preparação</Vazio>
    </div>
  );
}
