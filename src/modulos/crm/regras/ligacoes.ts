/** Duração em mm:ss (ou h:mm:ss) entre dois instantes. */
export function fmtTempo(inicio: string | null, fim: string | number | null): string {
  if (!inicio || fim === null) return "00:00";
  const s = Math.max(0, Math.floor((new Date(fim).getTime() - new Date(inicio).getTime()) / 1000));
  const dois = (n: number) => String(n).padStart(2, "0");
  const resto = `${dois(Math.floor(s / 60) % 60)}:${dois(s % 60)}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${resto}` : resto;
}
