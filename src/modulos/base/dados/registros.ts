import { useInfiniteQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useAcesso, type Setor } from "@/lib/acesso";
import { dataSP, instanteSP, somarDias } from "@/lib/formato";
import { tabelasDo } from "@/modulos/base/regras/registros";

export interface FiltroRegistros {
  /** null = todas as que a pessoa pode ver. */
  empresa: string | null;
  departamento: Setor | null;
  /** Parte do e-mail. Vazio = todos. */
  pessoa: string;
  /** Conta hoje. */
  dias: number;
}
export type Atividade = Tables<"auditoria">;
export type Erro = Tables<"erros">;
const POR_VEZ = 50;

const desde = (dias: number) =>
  instanteSP(somarDias(dataSP(new Date()), 1 - dias), "00:00").toISOString();
/** No ilike, % e _ valem por qualquer texto. */
const contem = (t: string) => `%${t.trim().replace(/[\\%_]/g, "\\$&")}%`;

/** Mais novos primeiro. A próxima leva começa no último lido: registro novo não repete nem pula linha. */
function useLevas<T extends { id: number }>(
  nome: string,
  f: FiltroRegistros,
  ler: (antesDe: number | null) => PromiseLike<{ data: T[] | null; error: unknown }>,
  ligado: boolean,
) {
  const { email } = useAcesso();
  return useInfiniteQuery({
    queryKey: ["registros", nome, email, f],
    enabled: ligado,
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await ler(pageParam);
      if (error) throw error;
      return data ?? [];
    },
    getNextPageParam: (ultima) =>
      ultima.length < POR_VEZ ? undefined : ultima[ultima.length - 1]?.id,
    select: (d) => d.pages.flat(),
  });
}

export const useAtividades = (f: FiltroRegistros, ligado = true) =>
  useLevas<Atividade>(
    "atividades",
    f,
    (antesDe) => {
      let q = supabase.from("auditoria").select("*").gte("criado_em", desde(f.dias));
      if (f.empresa) q = q.eq("empresa_id", f.empresa);
      if (f.departamento) q = q.in("tabela", tabelasDo(f.departamento));
      if (f.pessoa.trim()) q = q.ilike("autor", contem(f.pessoa));
      if (antesDe !== null) q = q.lt("id", antesDe);
      return q.order("id", { ascending: false }).limit(POR_VEZ);
    },
    ligado,
  );

export const useErros = (f: FiltroRegistros, ligado = true) =>
  useLevas<Erro>(
    "erros",
    f,
    (antesDe) => {
      let q = supabase.from("erros").select("*").gte("criado_em", desde(f.dias));
      if (f.empresa) q = q.eq("empresa_id", f.empresa);
      if (f.departamento) q = q.eq("departamento", f.departamento);
      if (f.pessoa.trim()) q = q.ilike("autor", contem(f.pessoa));
      if (antesDe !== null) q = q.lt("id", antesDe);
      return q.order("id", { ascending: false }).limit(POR_VEZ);
    },
    ligado,
  );
