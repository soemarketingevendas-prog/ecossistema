import { useQuery } from "@tanstack/react-query";

import { banco } from "@/modulos/crm/dados/empresa";
import type {
  AgenteIa,
  Automacao,
  Execucao,
  ExecucaoDoTempo,
  Tempo,
} from "@/modulos/crm/regras/automacoes";
import type { Fluxo } from "@/modulos/crm/regras/fluxos";

/** As regras da empresa. As chaves começam por ["crm", empresa]: gravar já atualiza a tela. */
export const useAutomacoesDa = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "automacoes"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("automacoes")
        .select("id,nome,tipo,texto,fluxo_id,campanhas,ativa")
        .eq("empresa_id", empresa)
        .order("nome");
      if (error) throw error;
      return data as unknown as Automacao[];
    },
  });

/** Os fluxos de atendimento da empresa (banco/66). */
export const useFluxosDa = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "fluxos"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("fluxos")
        .select("id,nome,passos")
        .eq("empresa_id", empresa)
        .order("nome");
      if (error) throw error;
      return data as unknown as Fluxo[];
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

/** O horário e as regras de tempo da empresa. Nulo enquanto ninguém salvou. */
export const useTempoDa = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "automacoes-tempo"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("automacoes_tempo")
        .select("dias,abre,fecha,sem_contato,sem_contato_min,sem_resposta")
        .eq("empresa_id", empresa)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as Tempo | null;
    },
  });

/** As 100 últimas vezes que uma regra de tempo agiu. */
export const useHistoricoDoTempo = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "automacoes-tempo-historico"],
    queryFn: async () => {
      const { data, error } = await banco.rpc("historico_do_tempo", { p_empresa: empresa });
      if (error) throw error;
      return data as ExecucaoDoTempo[];
    },
  });

/** O agente de IA da empresa. Nulo enquanto ninguém salvou. */
export const useAgenteDa = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "agente-ia"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("agentes_ia")
        .select("nome,saber,perguntas,canais,max_conversa,max_dia,ligado")
        .eq("empresa_id", empresa)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as AgenteIa | null;
    },
  });

/** O consumo do mês e o limite que vale (banco/59). Quem não pode ver recebe erro, e a tela não mostra nada. */
export const useConsumoDa = (empresa: string) =>
  useQuery({
    queryKey: ["crm", empresa, "consumo"],
    retry: false,
    queryFn: async () => {
      const { data, error } = await banco.rpc("cotas_da", { p_empresa: empresa });
      if (error) throw error;
      return data as { recurso: string; limite: number | null; usado: number }[];
    },
  });
