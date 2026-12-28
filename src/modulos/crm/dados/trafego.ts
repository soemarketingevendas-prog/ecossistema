import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { banco } from "@/modulos/crm/dados/empresa";
import type { Trafego } from "@/modulos/crm/regras/trafego";

/** Os números do período. A chave começa por ["crm", empresa]: salvar o investimento já atualiza. */
export const useTrafego = (empresa: string, de: string, ate: string) =>
  useQuery({
    queryKey: ["crm", empresa, "trafego", de, ate],
    enabled: !!de && !!ate && de <= ate,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data, error } = await banco.rpc("trafego_da", {
        p_empresa: empresa,
        p_de: de,
        p_ate: ate,
      });
      if (error) throw error;
      return data as Trafego;
    },
  });
