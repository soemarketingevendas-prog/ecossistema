import { useQueries } from "@tanstack/react-query";

import type { Empresa } from "@/lib/acesso";
import { lerClientes, useTarefasDe } from "@/modulos/crm/dados/empresa";
import type { ClienteDaPessoa } from "@/modulos/financeiro/regras/meus-clientes";

/** Clientes e atividades das empresas juntos. Mesma chave das telas de cada empresa: gravar lá atualiza aqui. */
export function useClientesDe(empresas: Empresa[]) {
  const q = useQueries({
    queries: empresas.map((e) => ({
      queryKey: ["crm", e.id, "clientes"],
      queryFn: () => lerClientes(e.id),
    })),
  });
  const tarefas = useTarefasDe(empresas.map((e) => e.id));
  return {
    isPending: q.some((x) => x.isPending) || tarefas.isPending,
    error: q.find((x) => x.error)?.error ?? tarefas.error,
    clientes: q.flatMap((x, i) =>
      (x.data ?? []).map((c): ClienteDaPessoa => ({
        ...c,
        empresa_id: empresas[i]!.id,
        empresa: empresas[i]!.nome,
      })),
    ),
    tarefas: tarefas.data,
  };
}
