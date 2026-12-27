import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { montarAcesso } from "@/lib/acesso";
import { PORTA, lembrarPorta, portaDeSaida } from "@/lib/chaves";
import { casaDe } from "@/modulos/base/regras/navegacao";
import { useVerComo } from "@/modulos/base/dados/ver-como";
import { banco } from "@/modulos/crm/dados/empresa";

/** O acesso de quem entrou. No site de teste, o do nível escolhido em "Ver como". */
export function useMeuAcesso(login: string) {
  const nivel = useVerComo();
  const email = nivel.data?.find((n) => n.atual)?.email ?? login;
  const q = useQuery({
    queryKey: ["meu-acesso", email],
    queryFn: async () => {
      const [empresas, rota] = await Promise.all([
        supabase.rpc("minhas_empresas"),
        banco.rpc("ve_rota"),
      ]);
      if (empresas.error) throw empresas.error;
      if (!empresas.data.length) return null;
      // Sem resposta, a ROTA fica escondida: o erro não pode mostrar o que a pessoa não deve ver.
      const acesso = montarAcesso(email, empresas.data, rota.data === true);
      const casa = casaDe(acesso);
      if (!acesso.rota && portaDeSaida() === PORTA)
        lembrarPorta(acesso.empresas.find((e) => e.id === casa)?.marca ?? casa);
      return acesso;
    },
  });
  return {
    carregando: q.isPending || nivel.isLoading,
    erro: q.error,
    acesso: q.data ?? null,
  };
}
