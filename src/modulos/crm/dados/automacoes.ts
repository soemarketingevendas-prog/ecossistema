import { useQuery } from "@tanstack/react-query";

import { banco } from "@/modulos/crm/dados/empresa";
import type { Automacao, Execucao } from "@/modulos/crm/regras/automacoes";

/** As regras da empresa. As chaves começam por ["crm", empresa]: gravar já atualiza a tela. */
export const useAutomacoesDa = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "automacoes"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("automacoes")
        .select("id,nome,texto,campanhas,ativa")
        .eq("empresa_id", empresa)
        .order("nome");
      if (error) throw error;
      return data as unknown as Automacao[];
    },
  });

/** As 100 últimas vezes que alguma regra rodou. */
export const useHistoricoDasAutomacoes = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "automacoes-historico"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("historico_das_automacoes", { p_empresa: empresa });
      if (error) throw error;
      return data as Execucao[];
    },
  });
