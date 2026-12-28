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
