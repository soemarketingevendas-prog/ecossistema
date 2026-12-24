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
export interface Faixa {
  inicio: Date;
  fim: Date;
  livre: boolean;
}

/** Faixas de uma hora do dia: só livre ou ocupado, nunca o motivo. */
export function agendaDoDia(data: string, janelas: Janela[], ocupados: Ocupado[]): Faixa[] {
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
      const livre = !ocupados.some(
        (o) => new Date(o.inicio).getTime() < f && new Date(o.fim).getTime() > t,
      );
      faixas.push({ inicio: new Date(t), fim: new Date(f), livre });
      t = f;
    }
  }
  return faixas;
}
