export interface Automacao {
  id: string;
  nome: string;
  texto: string;
  /** Nulo = todas as campanhas da empresa. */
  campanhas: string[] | null;
  ativa: boolean;
}

export interface Execucao {
  id: string;
  automacao_id: string;
  criado_em: string;
  contato: string;
  resultado: string;
  motivo: string | null;
}

/** Como o lead vai ler. Espelha banco/48-automacoes.sql: {nome} vira o primeiro nome. */
export const previa = (texto: string, nome: string) =>
  texto.split("{nome}").join(nome.trim().split(/\s+/)[0] ?? "");

const RESULTADOS: Record<string, string> = {
  na_fila: "Na fila",
  enviada: "Enviada",
  entregue: "Entregue",
  lida: "Lida",
  falhou: "Falhou",
  nao_enviou: "Não enviou",
  apagada: "Mensagem apagada",
};
export const resultadoDa = (e: Pick<Execucao, "resultado" | "motivo">) =>
  [RESULTADOS[e.resultado] ?? e.resultado, e.motivo].filter(Boolean).join(": ");

/** Para quais campanhas a regra vale, em palavras. Campanha apagada some da conta. */
export function alcance(
  a: Pick<Automacao, "campanhas">,
  campanhas: { id: string; nome: string }[],
) {
  if (!a.campanhas) return "Todas as campanhas";
  const nomes = campanhas.filter((c) => a.campanhas!.includes(c.id)).map((c) => c.nome);
  return nomes.length ? `Só: ${nomes.join(", ")}` : "Nenhuma campanha que ainda exista";
}
