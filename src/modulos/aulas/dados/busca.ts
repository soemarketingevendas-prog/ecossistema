import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export interface Filtro {
  cidade: string;
  categoria: string;
  cambio: string;
  bairro: string;
}

/** Só instrutores aprovados e sem pendência. O banco ignora acento e maiúscula na cidade. */
export function useBuscaInstrutores(f: Filtro | null) {
  return useQuery({
    queryKey: ["buscar-instrutores", f],
    enabled: f !== null,
    queryFn: async () => {
      if (!f) return [];
      const { data, error } = await supabase.rpc("buscar_instrutores", {
        p_cidade: f.cidade,
        p_categoria: f.categoria,
        p_cambio: f.cambio || "tanto_faz",
        ...(f.bairro ? { p_bairro: f.bairro } : {}),
      });
      if (error) throw error;
      return data;
    },
  });
}
