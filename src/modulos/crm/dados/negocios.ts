import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { VIA } from "@/lib/rotulos";

export function useEtapas() {
  return useQuery({
    queryKey: ["etapas", VIA],
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("funis")
        .select("id,funil_etapas(id,chave,nome,ordem,tipo,automatica)")
        .eq("empresa_id", VIA)
        .eq("modelo", "via_direta")
        .eq("ativo", true)
        .order("ordem")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return [...(data?.funil_etapas ?? [])].sort((a, b) => a.ordem - b.ordem);
    },
  });
}

async function lerNegocios() {
  const { data, error } = await supabase
    .from("negocios")
    .select(
      `id,contato_id,etapa_id,responsavel,situacao,motivo_perda,proximo_contato,etapa_desde,criado_em,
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
