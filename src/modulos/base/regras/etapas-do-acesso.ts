import type { Departamentos, Perfil } from "@/lib/acesso";

export interface FunilComEtapas {
  id: string;
  nome: string;
  etapas: { id: string; nome: string }[];
}

const DO_FUNIL: Perfil[] = ["comercial", "gestor_comercial", "suporte"];

/** Só quem abre o funil pode ter as etapas limitadas: tráfego, design, financeiro e CS não o veem. */
export const usaFunil = (
  perfil: Perfil,
  /** Os da pessoa e os do cargo criado. */
  d: Departamentos = {},
) => DO_FUNIL.includes(perfil) || !!(d.comercial || d.atendimento || d.operacao);

/** As etapas marcadas que ainda existem, na ordem da tela. As apagadas do funil ficam de fora. */
export const etapasValidas = (marcadas: string[], funis: FunilComEtapas[]) =>
  funis.flatMap((f) => f.etapas).flatMap((e) => (marcadas.includes(e.id) ? [e.id] : []));

/** O resumo da linha da pessoa. Sem limite, ela vê todas. */
export function resumoDasEtapas(marcadas: string[] | undefined, funis: FunilComEtapas[]): string {
  if (!marcadas) return "todas";
  return `${etapasValidas(marcadas, funis).length} de ${funis.flatMap((f) => f.etapas).length}`;
}
