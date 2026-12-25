import type { Etapa } from "./etapas";

export interface NegocioDoRelatorio {
  criado_em: string;
  situacao: string;
  valor: number;
  motivo_perda: string | null;
  responsavel: string | null;
  etapa: Etapa;
  origem: string | null;
  /** Textos "Etapa A para Etapa B", como o banco grava no histórico. */
  passagens: string[];
}

// Ficam fora do caminho da venda: estar nelas não significa ter avançado.
const DESVIOS = ["sem_resposta", "retomar"];

export function caminho(etapas: Etapa[]): Etapa[] {
  return etapas.filter((e) => e.tipo === "aberta" && !DESVIOS.includes(e.chave ?? ""));
}

/** A etapa mais avançada por onde o negócio passou, mesmo que depois tenha se perdido. */
export function maisLonge(n: NegocioDoRelatorio, etapas: Etapa[]): number {
  if (n.situacao === "ganho") return Number.POSITIVE_INFINITY;
  const passou = caminho(etapas).filter(
    (e) =>
      e.id === n.etapa.id ||
      n.passagens.some(
        (t) =>
          t.startsWith(`${e.nome} para `) ||
          t.endsWith(` para ${e.nome}`) ||
          t.includes(` para ${e.nome}: `),
      ),
  );
  return Math.max(0, ...passou.map((e) => e.ordem));
}

function contar(chaves: string[]): { nome: string; total: number }[] {
  const mapa = new Map<string, number>();
  for (const c of chaves) mapa.set(c, (mapa.get(c) ?? 0) + 1);
  return [...mapa]
    .map(([nome, total]) => ({ nome, total }))
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
}

/** Tudo é contado sobre quem chegou no período, para as porcentagens fecharem. */
export function relatorio(
  negocios: NegocioDoRelatorio[],
  etapas: Etapa[],
  dias: number,
  agora: Date,
) {
  const inicio = agora.getTime() - dias * 86_400_000;
  const lista = negocios.filter((n) => new Date(n.criado_em).getTime() >= inicio);
  const ganhos = lista.filter((n) => n.situacao === "ganho");
  const faturamento = ganhos.reduce((t, n) => t + n.valor, 0);
  const alcance = lista.map((n) => maisLonge(n, etapas));
  const agrupar = (chave: (n: NegocioDoRelatorio) => string) =>
    contar(lista.map(chave)).map((g) => ({
      ...g,
      vendas: ganhos.filter((n) => chave(n) === g.nome).length,
    }));
  return {
    leads: lista.length,
    vendas: ganhos.length,
    faturamento,
    ticket: ganhos.length ? faturamento / ganhos.length : null,
    funil: [
      ...caminho(etapas).map((e, i) => ({
        nome: e.nome,
        chave: e.chave,
        // Todo mundo que chegou conta na primeira etapa.
        total: i === 0 ? lista.length : alcance.filter((a) => a >= e.ordem).length,
      })),
      { nome: "Vendas", chave: "ganho", total: ganhos.length },
    ],
    origens: agrupar((n) => n.origem ?? "Sem origem"),
    vendedores: agrupar((n) => n.responsavel ?? "Sem responsável"),
    perdas: contar(
      lista.filter((n) => n.situacao === "perdido").map((n) => n.motivo_perda ?? "Sem motivo"),
    ),
  };
}

export function porcento(parte: number, todo: number): number {
  return todo === 0 ? 0 : Math.round((parte / todo) * 100);
}
