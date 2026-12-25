import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { dataSP, instanteSP, somarDias } from "@/lib/formato";
import { VIA } from "@/lib/rotulos";

const PAGINA = 1000;

/** O banco entrega no máximo 1000 linhas por vez. Indicador com linha faltando engana. */
async function lerTudo<T>(
  pagina: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: Error | null }>,
): Promise<T[]> {
  const tudo: T[] = [];
  for (;;) {
    const { data, error } = await pagina(tudo.length, tudo.length + PAGINA - 1);
    if (error) throw error;
    tudo.push(...(data ?? []));
    if (!data || data.length < PAGINA) return tudo;
  }
}

async function ler(dias: number) {
  const agora = new Date();
  const inicio = instanteSP(somarDias(dataSP(agora), 1 - dias), "00:00").toISOString();
  const [leads, vendas] = await Promise.all([
    lerTudo((de, ate) =>
      supabase
        .from("negocios")
        .select(
          "id,criado_em,responsavel,etapa:funil_etapas(nome,ordem),negocio_historico(criado_em)",
        )
        .eq("empresa_id", VIA)
        .gte("criado_em", inicio)
        .eq("negocio_historico.tipo", "etapa")
        .order("criado_em")
        .order("id")
        .order("criado_em", { referencedTable: "negocio_historico" })
        .limit(1, { referencedTable: "negocio_historico" })
        .range(de, ate),
    ),
    lerTudo((de, ate) =>
      supabase
        .from("pacotes")
        .select("negocio_id,preco_total")
        .eq("empresa_id", VIA)
        .eq("status", "pago")
        .gte("pago_em", inicio)
        .order("id")
        .range(de, ate),
    ),
  ]);
  return {
    agora,
    vendas,
    leads: leads.map((l) => ({
      id: l.id,
      criado_em: l.criado_em,
      responsavel: l.responsavel,
      etapa: l.etapa?.nome ?? "Sem etapa",
      ordem: l.etapa?.ordem ?? 0,
      atendido_em: l.negocio_historico[0]?.criado_em ?? null,
    })),
  };
}

/** A chave começa com "negocios" para recarregar junto com o funil e as vendas. */
export function useIndicadores(dias: number) {
  return useQuery({ queryKey: ["negocios", "indicadores", dias], queryFn: () => ler(dias) });
}
