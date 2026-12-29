import type { Acesso, Perfil } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";

const VENDAS: Perfil[] = ["admin", "comercial", "suporte"];
const EQUIPE: Perfil[] = [...VENDAS, "financeiro"];
const DE_SETOR: Perfil[] = ["cs", "social_media", "trafego", "treinador", "gestor_crm"];

/** Telas do CRM em /marca/<empresa>/<tela>. Valem para toda empresa com o módulo ligado. */
const TELAS: { tela: string; rotulo: string; modulo: string; perfis: Perfil[] }[] = [
  // Primeiro: quem pode ver cai nos indicadores ao entrar na empresa.
  {
    tela: "relatorios",
    rotulo: "Indicadores",
    modulo: "crm",
    perfis: ["admin", "gestor_comercial"],
  },
  { tela: "pipeline", rotulo: "Pipeline", modulo: "crm", perfis: VENDAS },
  { tela: "inbox", rotulo: "Inbox", modulo: "conversas", perfis: [...EQUIPE, "cs"] },
  { tela: "ligacoes", rotulo: "Ligações", modulo: "conversas", perfis: EQUIPE },
  { tela: "contatos", rotulo: "Contatos", modulo: "crm", perfis: EQUIPE },
  {
    tela: "captacao",
    rotulo: "Captação",
    modulo: "crm",
    perfis: ["admin", "gestor_comercial", "trafego"],
  },
  // Mesmos cargos da Captação: é o banco que decide, por cuida_da_captacao().
  {
    tela: "trafego",
    rotulo: "Tráfego",
    modulo: "crm",
    perfis: ["admin", "gestor_comercial", "trafego"],
  },
  {
    tela: "clientes",
    rotulo: "Clientes",
    modulo: "crm",
    perfis: ["admin", "comercial", ...DE_SETOR],
  },
  { tela: "agenda", rotulo: "Agenda", modulo: "crm", perfis: [...VENDAS, ...DE_SETOR] },
  { tela: "tarefas", rotulo: "Atividades", modulo: "crm", perfis: [...EQUIPE, ...DE_SETOR] },
  // Mesmos cargos de banco/48-automacoes.sql.
  {
    tela: "automacoes",
    rotulo: "Automações",
    modulo: "conversas",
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
        .filter(
          (t) =>
            ["agenda", "tarefas"].includes(t.tela) ||
            // Lá a venda é de aulas e não se divide em partes: só a direção e o CS têm o que ver.
            (t.tela === "clientes" && a.ve(VIA, "admin", "cs")),
        )
        // "Agenda" já é a dos instrutores.
        .map((t) => (t.tela === "agenda" ? { ...t, rotulo: "Agenda da equipe" } : t))
    : [];
