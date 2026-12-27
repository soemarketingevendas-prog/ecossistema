import type { Empresa } from "@/lib/acesso";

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

/** Espelho de public.da_equipe(): e-mails de quem trabalha no grupo e ainda depende de liberação para ver a ROTA. */
export function equipeDoGrupo(
  linhas: { email: string; perfil: string; empresa_id: string | null; ativo: boolean }[],
  empresas: Empresa[],
): string[] {
  const doGrupo = new Set(empresas.filter((e) => e.tipo === "propria").map((e) => e.id));
  const sempre = new Set(linhas.filter((l) => l.ativo && !l.empresa_id).map((l) => l.email));
  const equipe = linhas.filter(
    (l) =>
      l.ativo &&
      l.empresa_id !== null &&
      doGrupo.has(l.empresa_id) &&
      l.perfil !== "instrutor" &&
      l.perfil !== "aluno",
  );
  return [...new Set(equipe.map((l) => l.email))].filter((e) => !sempre.has(e)).sort();
}
