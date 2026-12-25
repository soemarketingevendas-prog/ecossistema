import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { VIA } from "@/lib/rotulos";

export function useRegrasAula() {
  return useQuery({
    queryKey: ["regras-aula"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("regras_aula")
        .select("prazo_cancelar_horas,prazo_remarcar_horas,tardia_consome")
        .eq("empresa_id", VIA)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

/** Pedidos do aluno para mudar o horário. O banco só devolve os das aulas que a pessoa enxerga. */
export function usePedidos() {
  return useQuery({
    queryKey: ["aulas", "pedidos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pedidos_remarcacao")
        .select("id,aula_id,inicio,motivo,situacao,resposta,criado_em")
        .order("criado_em", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return data;
    },
  });
}
export type Pedido = NonNullable<ReturnType<typeof usePedidos>["data"]>[number];
