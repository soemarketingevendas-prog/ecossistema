import type { Acesso, Perfil } from "@/lib/acesso";

const VENDAS: Perfil[] = ["admin", "comercial", "suporte"];
const EQUIPE: Perfil[] = [...VENDAS, "financeiro"];

/** Telas do CRM em /marca/<empresa>/<tela>. Valem para toda empresa com o módulo ligado. */
const TELAS: { tela: string; rotulo: string; modulo: string; perfis: Perfil[] }[] = [
  { tela: "pipeline", rotulo: "Pipeline", modulo: "crm", perfis: VENDAS },
  { tela: "inbox", rotulo: "Inbox", modulo: "conversas", perfis: EQUIPE },
  { tela: "ligacoes", rotulo: "Ligações", modulo: "conversas", perfis: EQUIPE },
  { tela: "contatos", rotulo: "Contatos", modulo: "crm", perfis: EQUIPE },
  { tela: "agenda", rotulo: "Agenda", modulo: "crm", perfis: VENDAS },
  { tela: "tarefas", rotulo: "Tarefas", modulo: "crm", perfis: EQUIPE },
  {
    tela: "relatorios",
    rotulo: "Relatórios",
    modulo: "crm",
    perfis: ["admin", "gestor_comercial"],
  },
  { tela: "conexoes", rotulo: "Conexões", modulo: "conversas", perfis: ["admin"] },
];

export function telasDa(empresa: string, { pode, temModulo }: Acesso) {
  return TELAS.filter((t) => temModulo(empresa, t.modulo) && pode(empresa, ...t.perfis));
}
