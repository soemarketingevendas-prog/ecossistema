const TZ = "America/Sao_Paulo";

/** dd/mm/aaaa, sempre no horário de São Paulo. */
export function fmtData(v: string | null | undefined): string {
  if (!v) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(v));
}

export function fmtHora(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

export function fmtDataHora(v: string | null | undefined): string {
  if (!v) return "—";
  return `${fmtData(v)} ${fmtHora(new Date(v))}`;
}

/** Data de São Paulo (aaaa-mm-dd) de um instante. */
export function dataSP(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Instante de uma data e hora de São Paulo (UTC-3, sem horário de verão). */
export function instanteSP(data: string, hora: string): Date {
  return new Date(`${data}T${hora.slice(0, 5)}:00-03:00`);
}

export function somarDias(data: string, n: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo, igual ao banco. */
export function diaSemana(data: string): number {
  return new Date(`${data}T12:00:00Z`).getUTCDay();
}

/** Valor para <input type="datetime-local"> no horário de São Paulo. */
export function paraInputLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${dataSP(d)}T${fmtHora(d)}`;
}

export function deInputLocal(v: string): string | null {
  return v ? new Date(`${v}:00-03:00`).toISOString() : null;
}

export function iniciais(nome: string): string {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? (p[p.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

export function msgErro(e: unknown): string {
  if (e instanceof TypeError) return "Sem conexão. Tente de novo.";
  if (e && typeof e === "object" && "message" in e && typeof e.message === "string") {
    return e.message;
  }
  return "Algo deu errado. Tente de novo.";
}
