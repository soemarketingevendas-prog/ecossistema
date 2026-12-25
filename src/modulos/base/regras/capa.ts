import { MARCAS } from "@/marcas";

const ORDEM = Object.keys(MARCAS);

/** A mesma ordem na capa e na lista da barra lateral. Empresa nova vai para o fim. */
export function porOrdemDoGrupo(
  a: { id: string; nome: string },
  b: { id: string; nome: string },
): number {
  const lugar = (id: string) => (ORDEM.includes(id) ? ORDEM.indexOf(id) : ORDEM.length);
  return lugar(a.id) - lugar(b.id) || a.nome.localeCompare(b.nome);
}
