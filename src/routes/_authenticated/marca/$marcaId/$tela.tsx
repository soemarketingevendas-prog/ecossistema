import { createFileRoute } from "@tanstack/react-router";

import { SemPermissao } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { telasDa } from "@/modulos/crm/regras/menu";
import { Agenda } from "@/modulos/crm/telas/empresa/agenda";
import { Clientes } from "@/modulos/crm/telas/empresa/clientes";
import { Conexoes } from "@/modulos/crm/telas/empresa/conexoes";
import { Contatos } from "@/modulos/crm/telas/empresa/contatos";
import { Inbox } from "@/modulos/crm/telas/empresa/inbox";
import { ListaDeLigacoes } from "@/modulos/crm/telas/empresa/ligacoes";
import { Pipeline } from "@/modulos/crm/telas/empresa/quadro";
import { Relatorios } from "@/modulos/crm/telas/empresa/relatorios";
import { Tarefas } from "@/modulos/crm/telas/empresa/tarefas";

export const Route = createFileRoute("/_authenticated/marca/$marcaId/$tela")({
  validateSearch: (s: Record<string, unknown>): { conversa?: string } =>
    typeof s["conversa"] === "string" ? { conversa: s["conversa"] } : {},
  head: () => ({ meta: [{ title: "CRM — Ecossistema" }] }),
  component: Tela,
});

const TELAS: Record<string, (p: { empresa: string }) => React.ReactNode> = {
  pipeline: Pipeline,
  contatos: Contatos,
  clientes: Clientes,
  agenda: Agenda,
  tarefas: Tarefas,
  relatorios: Relatorios,
  ligacoes: ListaDeLigacoes,
  conexoes: Conexoes,
  inbox: InboxNaRota,
};

function Tela() {
  const { marcaId, tela } = Route.useParams();
  const acesso = useAcesso();
  const Componente = TELAS[tela];
  if (!Componente || !telasDa(marcaId, acesso).some((t) => t.tela === tela))
    return <SemPermissao />;
  return <Componente key={marcaId} empresa={marcaId} />;
}

/** A conversa aberta fica no endereço: o voltar do celular funciona e dá para mandar o link. */
function InboxNaRota({ empresa }: { empresa: string }) {
  const { conversa } = Route.useSearch();
  const navegar = Route.useNavigate();
  return (
    <Inbox
      empresa={empresa}
      aberta={conversa}
      abrir={(id) => void navegar({ search: id ? { conversa: id } : {} })}
    />
  );
}
