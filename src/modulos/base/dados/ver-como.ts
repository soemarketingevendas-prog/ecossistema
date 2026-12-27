import { useQuery } from "@tanstack/react-query";

import type { Perfil } from "@/lib/acesso";
import { PORTA, VER_COMO } from "@/lib/chaves";
import { executar } from "@/lib/executar";
import { banco } from "@/modulos/crm/dados/empresa";

export interface Nivel {
  email: string;
  /** Quem da equipe tem este nível. */
  nome: string | null;
  perfil: Perfil;
  empresas: string;
  /** Equipe de quem comprou o CRM. */
  cliente: boolean;
  atual: boolean;
}

/** Vazio para quem não é Diretor do grupo. Fora do site de teste, nem pergunta ao banco. */
export const useVerComo = () =>
  useQuery({
    queryKey: ["ver-como"],
    enabled: VER_COMO,
    queryFn: async (): Promise<Nivel[]> => {
      const { data, error } = await banco.rpc("ver_como_opcoes");
      if (error) throw error;
      return data;
    },
  });

/** Recarrega a página: tudo o que estava carregado era do nível anterior. */
export async function mudarNivel(email: string) {
  if (await executar(() => banco.rpc("mudar_ver_como", { p_email: email })))
    window.location.assign(PORTA);
}
