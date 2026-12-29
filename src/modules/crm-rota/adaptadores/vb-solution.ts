import type {
  SituacaoCanal,
  SituacaoMensagem,
  TipoMensagem,
} from "@/integracoes/whatsapp/contrato";

import type {
  ChannelConnection,
  Contact,
  Conversation,
  Deal,
  Message,
  Recurso,
} from "../contratos";

// Passa registros exportados do VB Solution para o formato da ROTA. Só traduz: não lê, não grava e não usa código de lá.
// Os campos foram conferidos em backend/src/models da cópia de 01/12/2026.

export interface VbContact {
  name: string;
  number: string;
  email?: string | null;
  isGroup?: boolean;
  channel?: string | null;
}
/** Grupo de WhatsApp não é contato. */
export function contatoDoVb(
  c: VbContact,
  empresa_id: string,
): Pick<Contact, "empresa_id" | "nome" | "telefone" | "email" | "origem"> | null {
  if (c.isGroup) return null;
  // Em Instagram, Facebook e Telegram o "number" é o código da pessoa na rede, não um telefone.
  const temTelefone = !c.channel || c.channel.startsWith("whatsapp");
  return {
    empresa_id,
    nome: c.name.trim() || c.number,
    telefone: temTelefone ? `+${c.number.replace(/\D/g, "")}` : null,
    email: c.email?.trim().toLowerCase() || null,
    origem: "Importado do VB Solution",
  };
}

export interface VbLeadSale {
  name: string;
  value?: number | string | null;
  /** A chave da etapa. O VB não tem uma coluna de ganho ou perdido. */
  status: string;
}
/** As etapas que contam como ganho e perdido mudam por funil: quem importa informa. */
export function negocioDoVb(
  l: VbLeadSale,
  fim: { ganho: string[]; perdido: string[] },
): Pick<Deal, "titulo" | "valor" | "situacao"> & { etapa: string } {
  const valor = Number(l.value ?? 0);
  if (!Number.isFinite(valor) || valor < 0) throw new Error(`Valor inválido em ${l.name}`);
  return {
    titulo: l.name,
    valor,
    etapa: l.status,
    situacao: fim.ganho.includes(l.status)
      ? "ganho"
      : fim.perdido.includes(l.status)
        ? "perdido"
        : "aberto",
  };
}

/** open, pending, closed, nps e chatbot. Desconhecido vira pendente: aparece na fila em vez de sumir. */
export function situacaoDaConversa(status: string): Conversation["situacao"] {
  if (status === "open") return "aberta";
  return status === "closed" || status === "nps" ? "encerrada" : "pendente";
}

const TIPO: Record<string, TipoMensagem> = {
  image: "imagem",
  sticker: "imagem",
  audio: "audio",
  video: "video",
  document: "arquivo",
  application: "arquivo",
};
export interface VbMessage {
  wid: string;
  body: string;
  fromMe: boolean;
  isPrivate?: boolean;
  mediaType?: string | null;
  /** -1 falhou, 0 na fila, 1 enviada, 2 e 3 entregue, 4 e 5 lida. */
  ack: number;
}
export function mensagemDoVb(m: VbMessage): Pick<Message, "direcao" | "id_externo" | "texto"> & {
  tipo: TipoMensagem;
  situacao: SituacaoMensagem | "recebida" | "interna";
} {
  const base = {
    id_externo: m.wid,
    texto: m.body,
    tipo: TIPO[(m.mediaType ?? "").replace(/Message$/, "")] ?? "texto",
  };
  if (m.isPrivate) return { ...base, direcao: "interna", situacao: "interna" };
  if (!m.fromMe) return { ...base, direcao: "entrada", situacao: "recebida" };
  const situacao: SituacaoMensagem =
    // Importar uma antiga como "na fila" faria a ROTA enviá-la de novo.
    m.ack <= 0 ? "falhou" : m.ack === 1 ? "enviada" : m.ack <= 3 ? "entregue" : "lida";
  return { ...base, direcao: "saida", situacao };
}

/** As chaves de conexão do VB ficam de fora de propósito: cada número é ligado de novo na ROTA. */
export function canalDoVb(
  w: { name: string; number?: string | null; channel: string },
  empresa_id: string,
):
  | (Pick<ChannelConnection, "empresa_id" | "nome" | "numero" | "tipo"> & {
      situacao: SituacaoCanal;
    })
  | null {
  const tipo = {
    whatsapp: "whatsapp_qr",
    whatsapp_oficial: "whatsapp_oficial",
    instagram: "instagram",
    facebook: "messenger",
  }[w.channel];
  // Telegram, LinkedIn e SMS ainda não existem na ROTA.
  return tipo
    ? { empresa_id, nome: w.name, numero: w.number ?? null, tipo, situacao: "desligado" }
    : null;
}

/** Uma linha de BrainTokenLogs, pronta para public.consumir_cota(). */
export const consumoDoVb = (l: {
  totalTokens: number;
}): { recurso: Recurso; quantidade: number } => ({
  recurso: "tokens_ia",
  quantidade: l.totalTokens,
});
