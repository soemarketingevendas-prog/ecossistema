import { simplificar } from "@/lib/semana";

/** Na ordem da tela. As chaves são as que o banco aceita. */
export const PRIORIDADES = [
  { v: "urgente", l: "Urgente" },
  { v: "alta", l: "Alta" },
  { v: "media", l: "Média" },
  { v: "baixa", l: "Baixa" },
] as const;

/** "1.500,50" e "1.500" como se escreve aqui. NaN quando não dá para entender. */
export function lerReais(texto: string): number {
  const t = texto.replace(/R\$|\s/g, "");
  const milhar = /^\d{1,3}(\.\d{3})+(,\d*)?$/.test(t);
  return Number((milhar ? t.replaceAll(".", "") : t).replace(",", "."));
}

/** Conta em centavos: em reais, 3 x 0,10 daria 0,30000000000000004. */
export function somaDosProdutos(itens: { quantidade: number; preco: number }[]): number {
  return itens.reduce((t, i) => t + Math.round(i.quantidade * i.preco * 100), 0) / 100;
}

export function chaveDoCampo(nome: string): string {
  return simplificar(nome)
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

/** O banco recusa chave sem cadastro, e o card pode guardar a de um campo já apagado. */
export function soCadastrados(
  valores: Record<string, string>,
  campos: { chave: string }[],
): Record<string, string> {
  return Object.fromEntries(
    campos.flatMap(({ chave }) => {
      const v = (valores[chave] ?? "").trim();
      return v ? [[chave, v]] : [];
    }),
  );
}

interface TarefaDoCard {
  negocio_id: string | null;
  vence_em: string | null;
  feita_em: string | null;
}

export function proximaTarefa<T extends TarefaDoCard>(negocio: string, tarefas: T[]) {
  return tarefas
    .filter((t) => t.negocio_id === negocio && !t.feita_em)
    .sort((a, b) => (a.vence_em ?? "9999").localeCompare(b.vence_em ?? "9999"))[0];
}

export function atrasada(
  n: { id: string; situacao: string; proximo_contato: string | null },
  tarefas: TarefaDoCard[],
  agora: Date,
): boolean {
  if (n.situacao !== "aberto") return false;
  const venceu = (quando: string | null | undefined) => !!quando && new Date(quando) < agora;
  return venceu(n.proximo_contato) || venceu(proximaTarefa(n.id, tarefas)?.vence_em);
}

export function faltaNoChecklist<T extends { id: string }>(
  itens: T[],
  feitos: { item_id: string }[],
): T[] {
  return itens.filter((i) => !feitos.some((f) => f.item_id === i.id));
}
