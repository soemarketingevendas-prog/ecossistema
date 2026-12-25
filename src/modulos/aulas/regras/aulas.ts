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

/** Prazo e taxa que o administrador define. Espelha a tabela regras_aula. */
export interface RegrasAula {
  prazo_cancelar_horas: number;
  prazo_remarcar_horas: number;
  /** Cancelar fora do prazo tira a aula do saldo do aluno. */
  tardia_consome: boolean;
}

const faltaMenosDe = (inicio: string, horas: number, agora: Date) =>
  new Date(inicio).getTime() - agora.getTime() < horas * 3_600_000;

/** Aula ainda não confirmada pode ser cancelada a qualquer hora sem perder o saldo. */
export function consomeAoCancelar(
  a: { status: string; inicio: string },
  regras: RegrasAula,
  agora: Date = new Date(),
): boolean {
  return (
    a.status === "confirmada" &&
    regras.tardia_consome &&
    faltaMenosDe(a.inicio, regras.prazo_cancelar_horas, agora)
  );
}

export function podeRemarcar(
  a: { status: string; inicio: string },
  regras: RegrasAula,
  agora: Date = new Date(),
): boolean {
  if (new Date(a.inicio) <= agora) return false;
  return (
    a.status === "agendada" ||
    (a.status === "confirmada" && !faltaMenosDe(a.inicio, regras.prazo_remarcar_horas, agora))
  );
}

/** A regra em palavras, para o aluno e para quem vende. */
export function textoDaRegra(r: RegrasAula): string {
  const cancelar = r.tardia_consome
    ? `Cancelar com menos de ${r.prazo_cancelar_horas} horas de antecedência consome a aula. `
    : "";
  return `${cancelar}O prazo para pedir outro horário é de ${r.prazo_remarcar_horas} horas antes.`;
}
