import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { Perfil } from "@/lib/acesso";
import { executar } from "@/lib/executar";
import type { Cobranca, ConsumoDosCrms, PainelCrms } from "@/modulos/base/regras/crms";
import { banco } from "@/modulos/crm/dados/empresa";

// As tabelas não abrem direto: tudo passa pelas funções do 20-clientes-e-licencas.sql.
async function chamar<T>(funcao: string, p: object = {}): Promise<T> {
  const { data, error } = await banco.rpc(funcao, p);
  if (error) throw error;
  return data as T;
}

export const usePainelCrms = (ligado = true) =>
  useQuery({
    queryKey: ["crms", "painel"],
    enabled: ligado,
    queryFn: () => chamar<PainelCrms>("painel_crms"),
  });

/** Consumo do mês, limite e exceção de cada empresa (banco/59). Sem preço. */
export const useConsumoDosCrms = () =>
  useQuery({
    queryKey: ["crms", "consumo"],
    queryFn: () => chamar<ConsumoDosCrms>("consumo_dos_crms"),
  });

/** Sem empresa: as abertas até o mês e as do mês (aaaa-mm). Com empresa: todas as dela. */
export const useCobrancas = (mes: string, empresa: string | null, ligado: boolean) =>
  useQuery({
    queryKey: ["crms", "cobrancas", mes, empresa],
    enabled: ligado,
    queryFn: () =>
      chamar<Cobranca[]>("cobrancas_dos_crms", { p_mes: `${mes}-01`, p_empresa: empresa }),
  });

/** Só o diretor do grupo lê: minhas_empresas() devolve apenas as ativas. */
export const useDesativadas = () =>
  useQuery({
    queryKey: ["crms", "desativadas"],
    queryFn: async () => {
      const { data, error } = await banco
        .from("empresas")
        .select("id,nome")
        .eq("tipo", "propria")
        .eq("ativa", false)
        .order("nome");
      if (error) throw error;
      return data as { id: string; nome: string }[];
    },
  });

export const useAcessosDoCrm = (empresa: string, ligado: boolean) =>
  useQuery({
    queryKey: ["crms", "acessos", empresa],
    enabled: ligado,
    queryFn: () =>
      chamar<{ email: string; perfil: Perfil; ativo: boolean }[]>("acessos_do_crm", {
        p_empresa: empresa,
      }),
  });

/** Grava, avisa e atualiza o painel e o menu, que lista as empresas e os módulos. */
export function useGravarCrm() {
  const qc = useQueryClient();
  return async (funcao: string, p: object, ok?: string): Promise<boolean> => {
    const deu = await executar(() => banco.rpc(funcao, p), ok);
    await Promise.all(
      [["crms"], ["meu-acesso"]].map((queryKey) => qc.invalidateQueries({ queryKey })),
    );
    return deu;
  };
}
