import type { Acesso, Perfil } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";

const VENDAS: Perfil[] = ["admin", "comercial", "suporte"];
const EQUIPE: Perfil[] = [...VENDAS, "financeiro"];
const DE_SETOR: Perfil[] = ["cs", "social_media", "trafego", "treinador", "gestor_crm"];

/** Telas do CRM em /marca/<empresa>/<tela>. Valem para toda empresa com o módulo ligado. */
const TELAS: {
  tela: string;
  rotulo: string;
  modulo: string;
  /** Módulo sensível: nas empresas do grupo quem decide é cuidaDoSensivel(), e estes cargos valem só no CRM de cliente. */
  sensivel?: true;
  /** Nas empresas do grupo, some para quem é só do financeiro. Espelho de so_financeiro(), em banco/72. */
  foraDoFinanceiro?: true;
  perfis: Perfil[];
}[] = [
  // Primeiro: quem pode ver cai nos indicadores ao entrar na empresa.
  {
    tela: "relatorios",
    rotulo: "Indicadores",
    modulo: "crm",
    perfis: ["admin", "gestor_comercial"],
  },
  { tela: "pipeline", rotulo: "Pipeline", modulo: "crm", perfis: VENDAS },
  {
    tela: "inbox",
    rotulo: "Inbox",
    modulo: "conversas",
    foraDoFinanceiro: true,
    perfis: [...EQUIPE, "cs"],
  },
  {
    tela: "ligacoes",
    rotulo: "Ligações",
    modulo: "conversas",
    foraDoFinanceiro: true,
    perfis: EQUIPE,
  },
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
  // Mesma regra de cuida_das_automacoes(), em banco/63-modulos-sensiveis.sql.
  {
    tela: "automacoes",
    rotulo: "Automações",
    modulo: "conversas",
    sensivel: true,
    perfis: ["admin", "gestor_comercial"],
  },
  {
    tela: "fluxos",
    rotulo: "Fluxos",
    modulo: "conversas",
    sensivel: true,
    perfis: ["admin", "gestor_comercial"],
  },
  {
    tela: "conexoes",
    rotulo: "Conexões",
    modulo: "conversas",
    sensivel: true,
    perfis: ["admin", "gestor_crm"],
  },
];

export function telasDa(empresa: string, { ve, temModulo, cuidaDoSensivel, empresas }: Acesso) {
  const doGrupo = empresas.find((e) => e.id === empresa)?.tipo === "propria";
  const soFinanceiro =
    doGrupo &&
    ve(empresa, "financeiro") &&
    !ve(empresa, "admin", "gestor_comercial", "comercial", "suporte", "cs");
  return TELAS.filter(
    (t) =>
      temModulo(empresa, t.modulo) &&
      !(t.foraDoFinanceiro && soFinanceiro) &&
      (t.sensivel && doGrupo ? cuidaDoSensivel(empresa) : ve(empresa, ...t.perfis)),
  );
}

/** A Via Direta tem o CRM das outras, menos o Pipeline: o funil dela é o de alunos e instrutores, em /funil. */
export const telasDaVia = (a: Acesso) =>
  telasDa(VIA, a)
    .filter(
      (t) =>
        t.tela !== "pipeline" &&
        // Lá a venda é de aulas e não se divide em partes: só a direção e o CS têm o que ver.
        (t.tela !== "clientes" || a.ve(VIA, "admin", "cs")),
    )
    // "Agenda" já é a dos instrutores.
    .map((t) => (t.tela === "agenda" ? { ...t, rotulo: "Agenda da equipe" } : t));
