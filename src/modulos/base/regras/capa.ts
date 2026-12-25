export interface Cores {
  destaque: string;
  texto: string;
}

const HEX = /^#[0-9a-f]{6}$/i;
const PADRAO: Cores = { destaque: "#e9effb", texto: "#101c36" };

function luminosidade(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Cor da marca como está no banco, para detalhes sobre fundo claro. */
export function corDaMarca(marca: unknown): string {
  const cor = ((marca ?? {}) as Record<string, unknown>)["cor_destaque"];
  return typeof cor === "string" && HEX.test(cor) ? cor : PADRAO.destaque;
}

/**
 * Cores da faixa da marca na capa. Uma marca quase preta (Studio UFO) sumiria
 * no fundo azul-marinho, então nela o fundo e o texto trocam de lugar.
 */
export function coresDaFaixa(marca: unknown): Cores {
  const m = (marca ?? {}) as Record<string, unknown>;
  const { cor_destaque: destaque, cor_texto_destaque: texto } = m;
  if (typeof destaque !== "string" || !HEX.test(destaque)) return PADRAO;
  if (typeof texto !== "string" || !HEX.test(texto)) return PADRAO;
  return luminosidade(destaque) < 0.1 ? { destaque: texto, texto: destaque } : { destaque, texto };
}

const ORDEM = ["via-direta", "soe", "soe-sales", "studio-ufo", "viagemads"];

/** A mesma ordem na capa e na lista da barra lateral. Empresa nova vai para o fim. */
export function porOrdemDoGrupo(
  a: { id: string; nome: string },
  b: { id: string; nome: string },
): number {
  const lugar = (id: string) => (ORDEM.includes(id) ? ORDEM.indexOf(id) : ORDEM.length);
  return lugar(a.id) - lugar(b.id) || a.nome.localeCompare(b.nome);
}

/** Primeiro dia do mês de uma data (aaaa-mm-dd). */
export function primeiroDiaDoMes(data: string): string {
  return `${data.slice(0, 8)}01`;
}
