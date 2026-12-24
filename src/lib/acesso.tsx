import { createContext, useContext } from "react";
import type { Enums, Tables } from "@/integrations/supabase/types";

export type Perfil = Enums<"perfil">;

export interface Acesso {
  email: string;
  acessos: Tables<"acessos">[];
  marcas: Tables<"marcas">[];
  souSuper: boolean;
  /** Espelho de public.pode(): só esconde menus e botões; quem decide é o banco. */
  pode: (marca: string, ...perfis: Perfil[]) => boolean;
  perfis: (marca: string) => Perfil[];
}

export function montarAcesso(
  email: string,
  acessos: Tables<"acessos">[],
  marcas: Tables<"marcas">[],
): Acesso {
  const souSuper = acessos.some((a) => a.perfil === "super");
  return {
    email,
    acessos,
    marcas,
    souSuper,
    pode: (marca, ...perfis) =>
      souSuper || acessos.some((a) => a.marca_id === marca && perfis.includes(a.perfil)),
    perfis: (marca) => [
      ...new Set(
        acessos.filter((a) => a.perfil === "super" || a.marca_id === marca).map((a) => a.perfil),
      ),
    ],
  };
}

const Ctx = createContext<Acesso | null>(null);
export const AcessoProvider = Ctx.Provider;

export function useAcesso(): Acesso {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAcesso fora do AcessoProvider");
  return v;
}
