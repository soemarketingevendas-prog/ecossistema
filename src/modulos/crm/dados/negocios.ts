import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { executar } from "@/lib/executar";
import { VIA } from "@/lib/rotulos";
import type { Etapa } from "@/modulos/crm/regras/etapas";

async function lerFunis() {
  const { data, error } = await supabase
    .from("funis")
    .select("id,nome,ordem,funil_etapas(id,chave,nome,ordem,tipo,automatica)")
    .eq("empresa_id", VIA)
    .eq("modelo", "via_direta")
    .eq("ativo", true)
    .order("ordem")
    .order("nome");
  if (error) throw error;
  return data.map(({ funil_etapas, ...f }) => ({
    ...f,
    etapas: [...funil_etapas].sort((a, b) => a.ordem - b.ordem) as Etapa[],
  }));
}

export type FunilComEtapas = Awaited<ReturnType<typeof lerFunis>>[number];

const FUNIS = { queryKey: ["funis", VIA], staleTime: 300_000, queryFn: lerFunis };

/** O primeiro é o principal: é nele que o banco põe o aluno novo. */
export function useFunis() {
  return useQuery(FUNIS);
}

/** Etapas do funil principal. */
export function useEtapas() {
  return useQuery({ ...FUNIS, select: (funis) => funis[0]?.etapas ?? [] });
}

async function lerNegocios() {
  const { data, error } = await supabase
    .from("negocios")
    .select(
      `id,contato_id,funil_id,etapa_id,responsavel,situacao,motivo_perda,proximo_contato,etapa_desde,criado_em,
       etapa:funil_etapas(id,chave,nome,ordem,tipo,automatica),
       contato:contatos(id,nome,telefone,email,cidade,bairro,origem,observacao,responsavel,
         aluno:alunos!alunos_contato_id_fkey(categoria,cambio,modelos,horarios,licenca_aprendizagem))`,
    )
    .eq("empresa_id", VIA)
    .order("etapa_desde", { ascending: false })
    .order("id")
    .limit(1000);
  if (error) throw error;
  // O banco só entrega o contato a quem pode ver o negócio, então ele sempre vem junto.
  return data.flatMap((n) =>
    n.contato && n.etapa ? [{ ...n, contato: n.contato, etapa: n.etapa }] : [],
  );
}

export type Negocio = Awaited<ReturnType<typeof lerNegocios>>[number];

export function useNegocios() {
  return useQuery({ queryKey: ["negocios", VIA], queryFn: lerNegocios });
}

/** Muda a etapa. O cartão troca de coluna na hora e volta se o banco recusar. */
export function useMoverEtapa() {
  const qc = useQueryClient();
  return async (id: string, destino: Etapa, motivo?: string): Promise<boolean> => {
    qc.setQueryData<Negocio[]>(["negocios", VIA], (lista) =>
      lista?.map((n) => (n.id === id ? { ...n, etapa_id: destino.id, etapa: destino } : n)),
    );
    const ok = await executar(
      () =>
        supabase
          .from("negocios")
          .update({ etapa_id: destino.id, ...(motivo ? { motivo_perda: motivo } : {}) })
          .eq("id", id)
          .select("id"),
      `Movido para ${destino.nome}.`,
    );
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["negocios"] }),
      qc.invalidateQueries({ queryKey: ["negocio-historico", id] }),
    ]);
    return ok;
  };
}
