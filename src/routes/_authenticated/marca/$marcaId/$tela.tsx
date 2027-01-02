import { createFileRoute } from "@tanstack/react-router";

import { SemPermissao } from "@/components/base";
import { useAcesso } from "@/lib/acesso";
import { nomeDaMarca } from "@/marcas";
import { veCrms } from "@/modulos/base/regras/crms";
import { veImplantacaoDa } from "@/modulos/base/regras/implantacao";
import { veAcessosDa, veRegistrosDa } from "@/modulos/base/regras/navegacao";
import { Acessos } from "@/modulos/base/telas/acessos";
import { Crms } from "@/modulos/base/telas/crms";
import { BotaoEditarEmpresa } from "@/modulos/base/telas/editar-empresa";
import { TelaDeImplantacao } from "@/modulos/base/telas/implantacao";
import { Registros } from "@/modulos/base/telas/registros";
import { telasDa } from "@/modulos/crm/regras/menu";
import { Agenda } from "@/modulos/crm/telas/empresa/agenda";
import { Automacoes } from "@/modulos/crm/telas/empresa/automacoes";
import { Captacao } from "@/modulos/crm/telas/empresa/captacao";
import { Clientes } from "@/modulos/crm/telas/empresa/clientes";
import { Conexoes } from "@/modulos/crm/telas/empresa/conexoes";
import { Contatos } from "@/modulos/crm/telas/empresa/contatos";
import { Fluxos } from "@/modulos/crm/telas/empresa/fluxos";
import { Inbox } from "@/modulos/crm/telas/empresa/inbox";
import { ListaDeLigacoes } from "@/modulos/crm/telas/empresa/ligacoes";
import { Pipeline } from "@/modulos/crm/telas/empresa/quadro";
import { Relatorios } from "@/modulos/crm/telas/empresa/relatorios";
import { Tarefas } from "@/modulos/crm/telas/empresa/tarefas";
import { Trafego } from "@/modulos/crm/telas/empresa/trafego";
import { veDinheiro, veMeusClientes, veMeusGanhos } from "@/modulos/financeiro/regras/acesso";
import { Financeiro } from "@/modulos/financeiro/telas/financeiro";
import { MeusClientes } from "@/modulos/financeiro/telas/meus-clientes";
import { MeusGanhos } from "@/modulos/financeiro/telas/meus-ganhos";

export const Route = createFileRoute("/_authenticated/marca/$marcaId/$tela")({
  validateSearch: (s: Record<string, unknown>): { conversa?: string } =>
    typeof s["conversa"] === "string" ? { conversa: s["conversa"] } : {},
  head: ({ params }) => ({
    meta: [{ title: ["CRM", nomeDaMarca(params.marcaId)].filter(Boolean).join(" — ") }],
  }),
  component: Tela,
});

const TELAS: Record<string, (p: { empresa: string }) => React.ReactNode> = {
  pipeline: Pipeline,
  contatos: Contatos,
  captacao: Captacao,
  trafego: Trafego,
  automacoes: Automacoes,
  fluxos: Fluxos,
  clientes: Clientes,
  agenda: Agenda,
  tarefas: Tarefas,
  relatorios: Relatorios,
  ligacoes: ListaDeLigacoes,
  conexoes: Conexoes,
  inbox: InboxNaRota,
};

/** Acessos, Registros, a implantação e o painel de CRMs não dependem do módulo de CRM: cada um tem a própria regra. */
const DA_EMPRESA: Record<string, typeof veAcessosDa> = {
  acessos: veAcessosDa,
  registros: veRegistrosDa,
  crms: veCrms,
  implantacao: veImplantacaoDa,
  "meus-clientes": veMeusClientes,
  "meus-ganhos": veMeusGanhos,
  financeiro: veDinheiro,
};

function Tela() {
  const { marcaId, tela } = Route.useParams();
  const acesso = useAcesso();
  // hasOwn: "constructor" e afins também são chaves de qualquer objeto.
  const daEmpresa = Object.hasOwn(DA_EMPRESA, tela) ? DA_EMPRESA[tela] : undefined;
  if (daEmpresa) {
    if (!daEmpresa(marcaId, acesso)) return <SemPermissao />;
    if (tela === "crms") return <Crms />;
    if (tela === "implantacao") return <TelaDeImplantacao key={marcaId} empresa={marcaId} />;
    if (tela === "meus-clientes") return <MeusClientes />;
    if (tela === "meus-ganhos") return <MeusGanhos />;
    if (tela === "financeiro") return <Financeiro key={marcaId} empresa={marcaId} />;
    return tela === "acessos" ? (
      <Acessos key={marcaId} empresa={marcaId} acao={<BotaoEditarEmpresa id={marcaId} />} />
    ) : (
      <Registros key={marcaId} empresa={marcaId} />
    );
  }
  const Componente = Object.hasOwn(TELAS, tela) ? TELAS[tela] : undefined;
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
