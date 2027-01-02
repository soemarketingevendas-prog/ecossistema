import { useQuery } from "@tanstack/react-query";

import { executar } from "@/lib/executar";
import type { FunilComEtapas } from "@/modulos/base/regras/etapas-do-acesso";
import { banco } from "@/modulos/crm/dados/empresa";

/** Acesso → etapas que a pessoa vê. Quem não está no mapa vê todas. */
export const useLimitesDeEtapa = () =>
  useQuery({
    queryKey: ["acesso-etapas"],
    // Banco sem o 71 não tem a tabela: a tela esconde o botão em vez de quebrar.
    retry: false,
    queryFn: async () => {
      const { data, error } = await banco.from("acesso_etapas").select("id,etapas").limit(1000);
      if (error) throw error;
      return new Map(
        (data as { id: string; etapas: string[] }[]).map((l) => [l.id, l.etapas] as const),
      );
    },
  });

/** Os funis ativos da empresa, com as etapas na ordem do quadro. */
export const useFunisComEtapas = (empresa: string) =>
  useQuery({
    queryKey: ["acesso-etapas", "funis", empresa],
    queryFn: async () => {
      const { data, error } = await banco
        .from("funis")
        .select("id,nome,etapas:funil_etapas(id,nome,ordem)")
        .eq("empresa_id", empresa)
        .eq("ativo", true)
        .order("ordem")
        .order("nome")
        .order("ordem", { referencedTable: "funil_etapas" });
      if (error) throw error;
      return data as FunilComEtapas[];
    },
  });

/** null tira o limite. A lista vazia o banco recusa: a pessoa ficaria sem ver nada. */
export const salvarEtapasDoAcesso = (acesso: string, empresa: string, etapas: string[] | null) =>
  executar(
    () =>
      etapas
        ? banco
            .from("acesso_etapas")
            .upsert({ id: acesso, empresa_id: empresa, etapas })
            .select("id")
        : banco.from("acesso_etapas").delete().eq("id", acesso).select("id"),
    etapas ? "Etapas atualizadas." : "Agora a pessoa vê todas as etapas.",
  );
