import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { instanteSP, somarDias } from "@/lib/formato";

/** Horários da semana e tudo que ocupa a agenda do instrutor entre `de` e `de + dias`. */
export function useAgenda(instrutor: string, de: string, dias: number) {
  return useQuery({
    queryKey: ["agenda", instrutor, de, dias],
    enabled: instrutor !== "",
    queryFn: async () => {
      const ini = instanteSP(de, "00:00").toISOString();
      const fim = instanteSP(somarDias(de, dias), "00:00").toISOString();
      const [i, d, o, a] = await Promise.all([
        supabase.from("instrutores").select("antecedencia_horas").eq("id", instrutor).single(),
        supabase
          .from("disponibilidade")
          .select("dia_semana,inicio,fim")
          .eq("instrutor_id", instrutor),
        supabase.rpc("agenda_ocupada", { p_instrutor: instrutor, p_de: ini, p_ate: fim }),
        supabase
          .from("aulas")
          .select("id,inicio,fim,status,contato:contatos(nome)")
          .eq("instrutor_id", instrutor)
          .in("status", ["agendada", "confirmada", "aguardando_validacao", "concluida"])
          .gte("inicio", ini)
          .lt("inicio", fim),
      ]);
      if (i.error) throw i.error;
      if (d.error) throw d.error;
      if (o.error) throw o.error;
      if (a.error) throw a.error;
      return {
        antecedencia: i.data.antecedencia_horas,
        janelas: d.data,
        ocupados: o.data,
        aulas: a.data,
      };
    },
  });
}
