import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { dataSP } from "@/lib/formato";
import { VIA } from "@/lib/rotulos";
import { saldo } from "@/modulos/aulas/regras/aulas";

async function lerPacotes() {
  const { data, error } = await supabase
    .from("pacotes")
    .select(
      `id,negocio_id,instrutor_id,contato_id,aulas,preco_total,forma,status,cobranca_id,pago_em,valido_ate,vendido_por,criado_em,
       contato:contatos(nome),instrutor:instrutores(nome),marcadas:aulas!aulas_pacote_id_fkey(status)`,
    )
    .eq("empresa_id", VIA)
    .order("criado_em", { ascending: false })
    .order("id")
    .limit(1000);
  if (error) throw error;
  const hoje = dataSP(new Date());
  return data.map((p) => {
    const vencido = p.valido_ate !== null && p.valido_ate < hoje;
    const restam = saldo(p.aulas, p.marcadas);
    return {
      ...p,
      aluno: p.contato?.nome ?? "Aluno de outro vendedor",
      nomeInstrutor: p.instrutor?.nome ?? "Instrutor",
      vencido,
      restam,
      podeMarcar: p.status === "pago" && !vencido && restam > 0,
    };
  });
}

export type Pacote = Awaited<ReturnType<typeof lerPacotes>>[number];

export function usePacotes(enabled = true) {
  return useQuery({ queryKey: ["pacotes", VIA], queryFn: lerPacotes, enabled });
}

/** Venda, pagamento e aula mexem em várias telas ao mesmo tempo. */
export function useRecarregarOperacao() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [
        "pacotes",
        "aulas",
        "minhas-aulas",
        "agenda",
        "negocios",
        "negocio-historico",
        "repasses",
        "painel",
        "buscar-instrutores",
      ].map((k) => qc.invalidateQueries({ queryKey: [k] })),
    );
}
