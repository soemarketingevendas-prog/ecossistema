import { diaSemana, somarDias } from "./formato";

/** Segunda-feira da semana de uma data (aaaa-mm-dd). Domingo pertence à semana que passou. */
export function segundaDe(data: string): string {
  return somarDias(data, -((diaSemana(data) + 6) % 7));
}

export function fmtReais(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "hoje", "há 1 dia", "há 6 dias" */
export function haQuantoTempo(iso: string, agora: Date = new Date()): string {
  const dias = Math.floor((agora.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return "hoje";
  return dias === 1 ? "há 1 dia" : `há ${dias} dias`;
}

/** Para busca: sem acento, sem maiúscula e sem espaço sobrando. */
export function simplificar(t: string | null | undefined): string {
  return (t ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
