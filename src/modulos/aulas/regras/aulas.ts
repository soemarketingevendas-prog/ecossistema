/** Situações que ocupam uma aula do pacote. Espelha saldo_pacote() do banco. */
const DEVOLVEM = ["cancelada", "falta_instrutor"];

export function saldo(aulasDoPacote: number, marcadas: { status: string }[]): number {
  return aulasDoPacote - marcadas.filter((a) => !DEVOLVEM.includes(a.status)).length;
}

export type Grupo = "resolver" | "proximas" | "encerradas";

const ENCERRADAS = ["concluida", "falta_aluno", "falta_instrutor", "cancelada", "cancelada_tardia"];

/** Separa o que precisa da central, o que ainda vai acontecer e o que já acabou. */
export function grupoDaAula(
  a: { status: string; inicio: string; fim: string },
  agora: Date = new Date(),
): Grupo {
  if (ENCERRADAS.includes(a.status)) return "encerradas";
  if (a.status === "divergente" || a.status === "aguardando_validacao") return "resolver";
  // Ninguém confirmou a tempo, ou a aula terminou e ninguém validou.
  const limite = a.status === "agendada" ? a.inicio : a.fim;
  return new Date(limite) <= agora ? "resolver" : "proximas";
}

/** O que falta para a aula poder ser paga, em palavras simples. */
export function situacaoDaAula(
  a: { status: string; inicio: string; fim: string },
  lados: string[],
  agora: Date = new Date(),
): string | null {
  if (a.status === "divergente") return "Um lado disse que a aula não aconteceu. A central decide.";
  if (a.status === "agendada" && new Date(a.inicio) <= agora) {
    return "O horário passou sem o instrutor confirmar. Cancele e marque de novo.";
  }
  if (["confirmada", "aguardando_validacao"].includes(a.status) && new Date(a.fim) <= agora) {
    const faltam = [
      !lados.includes("aluno") && "o aluno",
      !lados.includes("instrutor") && "o instrutor",
    ].filter(Boolean);
    return `Falta ${faltam.join(" e ")} validar.`;
  }
  return null;
}

export type EstadoAgenda =
  "reservada" | "aguardando" | "concluida" | "divergente" | "cancelada" | "falta";

/** Como a aula aparece na agenda. Depois do fim, a confirmada já espera validação. */
export function estadoNaAgenda(
  a: { status: string; fim: string },
  agora: Date = new Date(),
): EstadoAgenda {
  if (a.status === "aguardando_validacao") return "aguardando";
  if (a.status === "confirmada" && new Date(a.fim) <= agora) return "aguardando";
  if (a.status === "concluida" || a.status === "divergente") return a.status;
  if (a.status.startsWith("cancelada")) return "cancelada";
  if (a.status.startsWith("falta")) return "falta";
  return "reservada";
}

/** Só com o sim do aluno e do instrutor a aula pode ser paga. */
export function validadaPelosDois(validacoes: { lado: string; aconteceu: boolean }[]): boolean {
  return ["aluno", "instrutor"].every((l) => validacoes.some((v) => v.lado === l && v.aconteceu));
}

/** Cancelar aula confirmada com menos de 24 horas consome a aula do aluno. */
export function consomeAoCancelar(
  a: { status: string; inicio: string },
  agora: Date = new Date(),
): boolean {
  return a.status === "confirmada" && new Date(a.inicio).getTime() - agora.getTime() < 86_400_000;
}
