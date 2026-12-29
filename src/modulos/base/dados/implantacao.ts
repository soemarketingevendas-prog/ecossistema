import { useQuery } from "@tanstack/react-query";

import type { MinhaImplantacao, PainelDeImplantacao } from "@/modulos/base/regras/implantacao";
import { banco } from "@/modulos/crm/dados/empresa";

/** As implantações que a pessoa administra ou de que cuida (banco/61). Quem não cuida de nenhuma recebe a lista vazia. */
export async function lerImplantacoes(): Promise<PainelDeImplantacao> {
  const { data, error } = await banco.rpc("implantacoes_painel");
  if (error) throw error;
  const p = data as Partial<PainelDeImplantacao> | null;
  return {
    implantacoes: p?.implantacoes ?? [],
    pessoas: p?.pessoas ?? [],
    libera: p?.libera ?? false,
  };
}

// Dentro de "crms": useGravarCrm() atualiza depois de cada gravação.
export const useImplantacoes = (ligado = true) =>
  useQuery({ queryKey: ["crms", "implantacao"], enabled: ligado, queryFn: lerImplantacoes });

/** A ficha que a direção do cliente lê: só a situação de cada etapa. */
export const useMinhaImplantacao = (empresa: string) =>
  useQuery({
    queryKey: ["crms", "implantacao", empresa],
    queryFn: async () => {
      const { data, error } = await banco.rpc("minha_implantacao", { p_empresa: empresa });
      if (error) throw error;
      return data as MinhaImplantacao | null;
    },
  });
