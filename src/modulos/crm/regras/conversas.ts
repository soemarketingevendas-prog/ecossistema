export interface RespostaRapida {
  id: string;
  titulo: string;
  texto: string;
}

const simples = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** O que mostrar enquanto a pessoa digita "/" no campo da mensagem. Sem a barra no começo, nada. */
export function sugestoes(texto: string, respostas: RespostaRapida[]): RespostaRapida[] {
  if (!texto.startsWith("/")) return [];
  const termo = simples(texto.slice(1).trim());
  return respostas.filter((r) => simples(`${r.titulo} ${r.texto}`).includes(termo));
}

const JANELA = 24 * 60 * 60 * 1000;

/**
 * Só no WhatsApp oficial: passadas 24 horas da última mensagem do cliente, a Meta só aceita mensagem-modelo.
 * Quem nunca escreveu também está fora da janela.
 */
export function foraDaJanela(
  tipoDoCanal: string | undefined,
  mensagens: { direcao: string; criado_em: string }[],
  agora = Date.now(),
): boolean {
  if (tipoDoCanal !== "whatsapp_oficial") return false;
  const ultima = mensagens.filter((m) => m.direcao === "entrada").at(-1);
  return !ultima || agora - Date.parse(ultima.criado_em) > JANELA;
}

export const FILTROS = [
  { v: "todas", l: "Todas" },
  { v: "nao_lidas", l: "Não lidas" },
  { v: "minhas", l: "Minhas" },
  { v: "sem_atendente", l: "Sem atendente" },
  { v: "encerradas", l: "Encerradas" },
] as const;
export type Filtro = (typeof FILTROS)[number]["v"];

export function noFiltro(
  filtro: Filtro,
  c: { atendente: string | null; situacao: string; nao_lidas: number },
  email: string | null | undefined,
): boolean {
  if (filtro === "nao_lidas") return c.nao_lidas > 0;
  if (filtro === "minhas") return c.atendente === email;
  if (filtro === "sem_atendente") return !c.atendente && c.situacao !== "encerrada";
  if (filtro === "encerradas") return c.situacao === "encerrada";
  return true;
}

/** Limite de espera de quem ainda não definiu o seu. Espelha banco/46-supervisao-das-conversas.sql. */
export const LIMITE_PADRAO = 15;

/** Minutos que o cliente espera resposta. Nulo quando ninguém espera ou a conversa está encerrada. */
export function espera(
  c: { situacao: string; esperando_desde?: string | null },
  agora = Date.now(),
): number | null {
  if (c.situacao === "encerrada" || !c.esperando_desde) return null;
  return Math.max(0, Math.floor((agora - Date.parse(c.esperando_desde)) / 60_000));
}

export function fmtEspera(min: number): string {
  if (min < 1) return "menos de 1 min";
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${min % 60} min`;
  return `${Math.floor(min / 1440)} d`;
}

export interface LinhaDoQuadro {
  atendente: string | null;
  esperando: number;
  acima: number;
  em_atendimento: number;
  encerradas_hoje: number;
}
export const NUMEROS_DO_QUADRO = [
  { v: "esperando", l: "Esperando resposta" },
  { v: "acima", l: "Acima do limite" },
  { v: "em_atendimento", l: "Em atendimento" },
  { v: "encerradas_hoje", l: "Encerradas hoje" },
] as const;

export const totalDoQuadro = (
  linhas: LinhaDoQuadro[],
  qual: (typeof NUMEROS_DO_QUADRO)[number]["v"],
) => linhas.reduce((t, l) => t + l[qual], 0);
