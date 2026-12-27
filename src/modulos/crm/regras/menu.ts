import type { Acesso, Perfil } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";

const VENDAS: Perfil[] = ["admin", "comercial", "suporte"];
const EQUIPE: Perfil[] = [...VENDAS, "financeiro"];
const DE_SETOR: Perfil[] = ["cs", "social_media", "trafego", "treinador", "gestor_crm"];

/** Telas do CRM em /marca/<empresa>/<tela>. Valem para toda empresa com o módulo ligado. */
const TELAS: { tela: string; rotulo: string; modulo: string; perfis: Perfil[] }[] = [
  { tela: "pipeline", rotulo: "Pipeline", modulo: "crm", perfis: VENDAS },
  { tela: "inbox", rotulo: "Inbox", modulo: "conversas", perfis: EQUIPE },
  { tela: "ligacoes", rotulo: "Ligações", modulo: "conversas", perfis: EQUIPE },
  { tela: "contatos", rotulo: "Contatos", modulo: "crm", perfis: EQUIPE },
  { tela: "clientes", rotulo: "Clientes", modulo: "crm", perfis: ["admin", "cs"] },
  { tela: "agenda", rotulo: "Agenda", modulo: "crm", perfis: [...VENDAS, ...DE_SETOR] },
  { tela: "tarefas", rotulo: "Tarefas", modulo: "crm", perfis: [...EQUIPE, ...DE_SETOR] },
  {
    tela: "relatorios",
    rotulo: "Relatórios",
    modulo: "crm",
    perfis: ["admin", "gestor_comercial"],
  },
  { tela: "conexoes", rotulo: "Conexões", modulo: "conversas", perfis: ["admin", "gestor_crm"] },
];

export function telasDa(empresa: string, { ve, temModulo }: Acesso) {
  return TELAS.filter((t) => temModulo(empresa, t.modulo) && ve(empresa, ...t.perfis));
}

/** A Via Direta tem menu próprio. Do CRM, só estas, e só para os cargos de setor e a direção. */
export const telasDaVia = (a: Acesso) =>
  a.ve(VIA, "admin", ...DE_SETOR)
    ? telasDa(VIA, a)
        .filter((t) => ["clientes", "agenda", "tarefas"].includes(t.tela))
        // "Agenda" já é a dos instrutores.
        .map((t) => (t.tela === "agenda" ? { ...t, rotulo: "Agenda da equipe" } : t))
    : [];
