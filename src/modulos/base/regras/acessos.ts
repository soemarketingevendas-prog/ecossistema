/** Na tela de Acessos de uma empresa: quem é dela e quem entra em todas (empresa_id nulo). */
export const linhasDaEmpresa = <T extends { empresa_id: string | null }>(
  linhas: T[],
  empresa: string,
): T[] => linhas.filter((l) => l.empresa_id === empresa || l.empresa_id === null);

/** Em que empresas o acesso novo é gravado. Com empresa fixa, só nela: a tela da empresa nunca grava fora. */
export function destinosDoAcesso(p: {
  doGrupo: boolean;
  precisaVinculo: boolean;
  empresa: string;
  selecionadas: string[];
  fixa?: string | undefined;
}): (string | null)[] {
  if (p.fixa) return [p.fixa];
  if (p.doGrupo) return [null];
  return p.precisaVinculo ? [p.empresa] : p.selecionadas;
}
