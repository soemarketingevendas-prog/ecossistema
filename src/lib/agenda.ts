import { diaSemana, instanteSP } from "./formato";

export interface Janela {
  dia_semana: number;
  inicio: string;
  fim: string;
}
export interface Ocupado {
  inicio: string;
  fim: string;
}
export type Situacao = "livre" | "ocupado" | "passou";
export interface Faixa {
  inicio: Date;
  fim: Date;
  situacao: Situacao;
}

/**
 * Faixas de uma hora do dia. "passou" é o horário que já foi ou que está
 * dentro da antecedência mínima do instrutor: não dá mais para marcar.
 */
export function agendaDoDia(
  data: string,
  janelas: Janela[],
  ocupados: Ocupado[],
  aPartirDe: Date = new Date(),
): Faixa[] {
  const dow = diaSemana(data);
  const faixas: Faixa[] = [];
  const doDia = janelas
    .filter((j) => j.dia_semana === dow)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  for (const j of doDia) {
    let t = instanteSP(data, j.inicio).getTime();
    const fim = instanteSP(data, j.fim).getTime();
    while (t < fim) {
      const f = Math.min(t + 3_600_000, fim);
      const ocupado = ocupados.some(
        (o) => new Date(o.inicio).getTime() < f && new Date(o.fim).getTime() > t,
      );
      const situacao = ocupado ? "ocupado" : t < aPartirDe.getTime() ? "passou" : "livre";
      faixas.push({ inicio: new Date(t), fim: new Date(f), situacao });
      t = f;
    }
  }
  return faixas;
}

export function comAntecedencia(horas: number, agora: Date = new Date()): Date {
  return new Date(agora.getTime() + horas * 3_600_000);
}
