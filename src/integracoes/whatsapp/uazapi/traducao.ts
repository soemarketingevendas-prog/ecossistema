import type { EstadoConexao, Evento, SituacaoMensagem, TipoMensagem } from "../contrato.ts";

// Formatos conferidos no SDK oficial @orkesio-labs/sdk-core 0.13.16 (nov/2026).
// Só estão aqui os campos que usamos. A lista de valores pode crescer: valor desconhecido não quebra.

export interface InboxExterna {
  id: string;
  token?: string;
  status: string;
  phone?: string;
  reason?: string;
  qr_code?: string;
  last_disconnect_reason?: string;
}

export interface MensagemExterna {
  id: string;
  chat_id: string;
  direction: "in" | "out";
  type: string;
  category?: string;
  status?: string;
  sent_at: string;
  text?: string;
  display_text?: string;
  filename?: string;
  track_id?: string;
  author?: { phone?: string; name?: string };
  referral?: { source_id?: string; ctwa_clid?: string };
  error?: { error: string; message: string };
}

interface ConversaExterna {
  id: string;
  type?: string;
  name?: string;
}

const MOTIVOS: Record<string, string> = {
  logged_out: "O aparelho foi desconectado no celular. Leia o QR Code de novo.",
  banned: "O WhatsApp bloqueou este número por um tempo.",
  plan_limit: "O plano da UAZAPI chegou ao limite de números conectados.",
  token_expired: "O acesso deste número venceu. Conecte de novo.",
};

export function traduzirConexao(inbox: Omit<InboxExterna, "id">): EstadoConexao {
  const situacao =
    inbox.reason === "banned" || inbox.reason === "plan_limit" || inbox.reason === "token_expired"
      ? "erro"
      : inbox.status === "connected"
        ? "ligado"
        : inbox.status === "connecting"
          ? "conectando"
          : inbox.status === "disconnected"
            ? "desligado"
            : "erro";
  const estado: EstadoConexao = { situacao };
  if (situacao === "conectando" && inbox.qr_code?.startsWith("data:image/"))
    estado.qrCode = inbox.qr_code;
  if (inbox.phone) estado.numero = inbox.phone;
  const motivo = inbox.reason ? MOTIVOS[inbox.reason] : undefined;
  if (motivo) estado.motivo = motivo;
  else if (situacao === "desligado" && /timeout/i.test(inbox.last_disconnect_reason ?? "")) {
    estado.motivo = "O tempo do QR Code acabou. Gere outro.";
  } else if (situacao === "erro") estado.motivo = "A conexão foi pausada pela UAZAPI.";
  return estado;
}

const TIPOS: Record<string, TipoMensagem> = {
  image: "imagem",
  sticker: "imagem",
  audio: "audio",
  voice: "audio",
  video: "video",
  video_note: "video",
  document: "arquivo",
};

const SITUACOES: Record<string, SituacaoMensagem> = {
  scheduled: "na_fila",
  queued: "na_fila",
  pending: "na_fila",
  sent: "enviada",
  delivered: "entregue",
  read: "lida",
  played: "lida",
  failed: "falhou",
};

export function traduzirSituacao(status: string | undefined): SituacaoMensagem {
  return SITUACOES[status ?? ""] ?? "na_fila";
}

const ERROS: Record<string, string> = {
  account_restricted:
    "O WhatsApp limitou este número: por enquanto ele não pode iniciar conversas novas.",
  new_chat_limit: "Este número chegou ao limite de conversas novas do WhatsApp.",
  recipient_unavailable: "Este contato não pode receber mensagens deste número.",
  disconnected: "O WhatsApp está desconectado. Leia o QR Code de novo.",
  rate_limited: "Muitos envios seguidos. Espere um pouco e tente de novo.",
  expired: "A mensagem não saiu a tempo porque o WhatsApp ficou desconectado.",
  unsupported_for_channel: "Este tipo de mensagem não é aceito neste número.",
  unauthorized: "A chave deste número não vale mais. Avise o administrador.",
};

export function traduzirErro(codigo: string | undefined): string {
  return ERROS[codigo ?? ""] ?? "O WhatsApp não aceitou a mensagem.";
}

function telefoneDaConversa(id: string): string | undefined {
  return /^(\d{8,15})@s\.whatsapp\.net$/.exec(id)?.[1];
}

function limpar<T extends object>(objeto: T): T {
  return Object.fromEntries(Object.entries(objeto).filter(([, v]) => v !== undefined)) as T;
}

function traduzirMensagem(mensagem: MensagemExterna, conversa: ConversaExterna): Evento {
  if (
    (conversa.type && conversa.type !== "direct") ||
    /@(g\.us|newsletter|broadcast)$/.test(conversa.id)
  ) {
    return { tipo: "ignorado", motivo: "não é conversa direta" };
  }
  if (mensagem.category && !["conversation", "unsent"].includes(mensagem.category)) {
    return { tipo: "ignorado", motivo: `registro ${mensagem.category}` };
  }
  const entrada = mensagem.direction === "in";
  const anuncio = mensagem.referral
    ? limpar({ id: mensagem.referral.source_id, clique: mensagem.referral.ctwa_clid })
    : undefined;
  return limpar({
    tipo: "mensagem" as const,
    direcao: entrada ? ("entrada" as const) : ("saida" as const),
    idExterno: mensagem.id,
    conversaExterna: conversa.id,
    // Na saída, o autor somos nós: o telefone do contato só pode vir da conversa.
    telefone: telefoneDaConversa(conversa.id) ?? (entrada ? mensagem.author?.phone : undefined),
    nome: conversa.name ?? (entrada ? mensagem.author?.name : undefined),
    conteudo: TIPOS[mensagem.type] ?? ("texto" as const),
    texto: mensagem.text || mensagem.display_text || undefined,
    temArquivo: mensagem.type in TIPOS,
    arquivoNome: mensagem.filename,
    enviadaEm: mensagem.sent_at,
    anuncio,
    rastreio: mensagem.track_id,
  });
}

/** Traduz um aviso já conferido. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function traduzirAviso(aviso: { type: string; created_at: string; data: any }): Evento {
  const { data } = aviso;
  switch (aviso.type) {
    case "message.received":
    case "message.sent":
      return traduzirMensagem(data.message, data.chat);
    case "message.status":
      return limpar({
        tipo: "situacao" as const,
        idsExternos: (data.messages ?? []).flatMap((m: { id?: string }) => m.id ?? []),
        situacao: traduzirSituacao(data.status),
        erro: data.status === "failed" ? traduzirErro(data.error?.error) : undefined,
        criadoEm: aviso.created_at,
      });
    case "message.failed":
      return limpar({
        tipo: "situacao" as const,
        idsExternos: [data.message.id],
        rastreio: data.message.track_id,
        situacao: "falhou" as const,
        erro: traduzirErro(data.message.error?.error),
        criadoEm: aviso.created_at,
      });
    case "inbox.status":
      return { tipo: "conexao", estado: traduzirConexao(data) };
    default:
      return { tipo: "ignorado", motivo: `aviso ${aviso.type}` };
  }
}
