import { createContext, useContext } from "react";
import type { Database, Enums } from "@/integrations/supabase/types";

export type Perfil = Enums<"perfil">;
/** Uma linha por empresa e perfil, como o banco devolve em minhas_empresas(). */
export type LinhaAcesso = Database["public"]["Functions"]["minhas_empresas"]["Returns"][number];

/** Já entram, mas ainda não têm telas. Cada entrega tira daqui o cargo que ganhou a parte dele. */
export const CARGOS_EM_PREPARACAO: Perfil[] = ["trafego", "estrategista", "consultor"];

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
}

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
    // O gestor comercial pode tudo o que o vendedor pode.
    pode: (empresa, ...perfis) =>
      da(empresa).some(
        (l) =>
          (l.perfil === "super" && l.tipo === "propria") ||
          perfis.includes(l.perfil) ||
          (l.perfil === "gestor_comercial" && perfis.includes("comercial")),
      ),
    temModulo: (empresa, modulo) =>
      empresas.some((e) => e.id === empresa && e.modulos.includes(modulo)),
    perfis: (empresa) => [...new Set(da(empresa).map((l) => l.perfil))],
  };
}

const Ctx = createContext<Acesso | null>(null);
export const AcessoProvider = Ctx.Provider;

export function useAcesso(): Acesso {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAcesso fora do AcessoProvider");
  return v;
}
