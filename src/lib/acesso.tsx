import { createContext, useContext } from "react";
import type { Database, Enums } from "@/integrations/supabase/types";

export type Perfil = Enums<"perfil">;
/** Uma linha por empresa e perfil, como o banco devolve em minhas_empresas(). */
export type LinhaAcesso = Database["public"]["Functions"]["minhas_empresas"]["Returns"][number];

/** Já entram, mas ainda não têm telas. Cada entrega tira daqui o cargo que ganhou a parte dele. */
export const CARGOS_EM_PREPARACAO: Perfil[] = ["estrategista", "consultor"];

export type Setor = "comercial" | "marketing" | "sucesso" | "treinamento" | "atendimento";
/** Espelho de public.cargos_dos(): quem o supervisor de cada setor pode acompanhar. */
const CARGOS_DO_SETOR: Partial<Record<Setor, Perfil[]>> = {
  atendimento: ["suporte"],
  sucesso: ["cs"],
  marketing: ["trafego", "social_media"],
  treinamento: ["treinador"],
};
/** Cargos em que se escolhe o setor no cadastro, e o que dá para escolher. */
export const SETORES_DE: Partial<Record<Perfil, Setor[]>> = {
  supervisor: ["atendimento", "sucesso", "marketing", "treinamento"],
  consultor: ["comercial", "marketing"],
};
export const GRUPOS_DE_CARGO: { nome: string; perfis: Perfil[] }[] = [
  { nome: "Direção", perfis: ["super", "admin", "socio", "financeiro"] },
  { nome: "Setor", perfis: ["gestor_comercial", "supervisor"] },
  {
    nome: "Operação",
    perfis: [
      "comercial",
      "cs",
      "suporte",
      "gestor_crm",
      "trafego",
      "social_media",
      "treinador",
      "estrategista",
    ],
  },
  { nome: "Parceiro", perfis: ["consultor"] },
  { nome: "Via Direta", perfis: ["instrutor", "aluno"] },
];
const SO_O_SUPER_LIBERA: Perfil[] = ["super", "gestor_crm", "admin", "socio", "financeiro"];

export interface Empresa {
  id: string;
  nome: string;
  tipo: string;
  modulos: string[];
}

export interface Acesso {
  email: string;
  empresas: Empresa[];
  souSuper: boolean;
  /** Espelho de public.pode(): só esconde menus e botões. Quem decide é o banco. */
  pode: (empresa: string, ...perfis: Perfil[]) => boolean;
  temModulo: (empresa: string, modulo: string) => boolean;
  perfis: (empresa: string) => Perfil[];
  /** Os setores escolhidos no cadastro. Vazio para os cargos que não escolhem. */
  setores: (empresa: string, perfil: Perfil) => Setor[];
}

/** O banco antigo não devolve a coluna. */
const setoresDa = (l: LinhaAcesso) => (l.setores ?? []) as Setor[];

export function montarAcesso(email: string, linhas: LinhaAcesso[]): Acesso {
  const empresas = [
    ...new Map(
      linhas.map((l) => [
        l.empresa_id,
        { id: l.empresa_id, nome: l.nome, tipo: l.tipo, modulos: l.modulos },
      ]),
    ).values(),
  ];
  const da = (empresa: string) => linhas.filter((l) => l.empresa_id === empresa);
  return {
    email,
    empresas,
    souSuper: linhas.some((l) => l.perfil === "super"),
    // O super entra em tudo das marcas do grupo, mas não nos dados de cliente final.
    // O gestor comercial pode tudo o que o vendedor pode. Sócio e financeiro, o que o diretor pode.
    // O supervisor, o que podem os cargos dos setores dele.
    pode: (empresa, ...perfis) =>
      da(empresa).some(
        (l) =>
          (l.perfil === "super" && l.tipo === "propria") ||
          perfis.includes(l.perfil) ||
          (l.perfil === "gestor_comercial" && perfis.includes("comercial")) ||
          (l.tipo === "propria" &&
            (((l.perfil === "socio" || l.perfil === "financeiro") && perfis.includes("admin")) ||
              (l.perfil === "supervisor" &&
                setoresDa(l).some((s) => CARGOS_DO_SETOR[s]?.some((c) => perfis.includes(c)))))),
      ),
    temModulo: (empresa, modulo) =>
      empresas.some((e) => e.id === empresa && e.modulos.includes(modulo)),
    perfis: (empresa) => [...new Set(da(empresa).map((l) => l.perfil))],
    setores: (empresa, perfil) => [
      ...new Set(
        da(empresa)
          .filter((l) => l.perfil === perfil)
          .flatMap(setoresDa),
      ),
    ],
  };
}

/** Espelho de quem pode cadastrar ou mudar um acesso das empresas do grupo. */
export function podeLiberar(a: Acesso, empresa: string | null, perfil: Perfil, email: string) {
  if (a.souSuper) return empresa === null || a.pode(empresa, "admin") || email !== a.email;
  return (
    empresa !== null &&
    email !== a.email &&
    !SO_O_SUPER_LIBERA.includes(perfil) &&
    a.pode(empresa, "admin")
  );
}

const Ctx = createContext<Acesso | null>(null);
export const AcessoProvider = Ctx.Provider;

export function useAcesso(): Acesso {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAcesso fora do AcessoProvider");
  return v;
}
