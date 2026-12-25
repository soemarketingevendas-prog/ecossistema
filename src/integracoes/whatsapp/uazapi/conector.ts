import {
  type Arquivo,
  type ChavesCanal,
  type ConectorWhatsapp,
  ErroWhatsapp,
  type EstadoConexao,
  type Evento,
  type MensagemParaEnviar,
  type ResultadoEnvio,
} from "../contrato.ts";
import { conferirAssinatura } from "./assinatura.ts";
import {
  type InboxExterna,
  type MensagemExterna,
  traduzirAviso,
  traduzirConexao,
  traduzirErro,
  traduzirSituacao,
} from "./traducao.ts";

const EVENTOS = [
  "message.received",
  "message.sent",
  "message.status",
  "message.failed",
  "inbox.status",
];
const TIPO_ENVIO = {
  texto: "text",
  imagem: "image",
  audio: "voice",
  video: "video",
  arquivo: "document",
} as const;
const PRAZO_MS = 25_000;

export interface ConfiguracaoUazapi {
  /** Endereço do servidor, como aparece no painel. Ex.: https://conta.orkesio.dev */
  url: string;
  /** Administra o servidor inteiro. Só no segredo da plataforma. */
  adminToken: string;
  fetch?: typeof fetch;
}

type Quem = { admin: true } | { chaves: ChavesCanal };

export function criarConectorUazapi(configuracao: ConfiguracaoUazapi): ConectorWhatsapp {
  const base = configuracao.url.replace(/\/+$/, "");
  if (!base.startsWith("https://"))
    throw new Error("O endereço da UAZAPI precisa começar com https://");
  const buscar = configuracao.fetch ?? fetch;

  async function pedir<T>(
    metodo: string,
    caminho: string,
    quem: Quem,
    corpo?: unknown,
  ): Promise<{ status: number; dados: T }> {
    const headers: Record<string, string> =
      "admin" in quem
        ? { admintoken: configuracao.adminToken }
        : { token: quem.chaves.token, inboxid: quem.chaves.idExterno };
    if (corpo !== undefined) headers["content-type"] = "application/json";
    let resposta: Response;
    let texto: string;
    try {
      resposta = await buscar(base + caminho, {
        method: metodo,
        headers,
        body: corpo === undefined ? null : JSON.stringify(corpo),
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      texto = await resposta.text();
    } catch {
      // O erro original fica de fora de propósito: ele pode carregar o pedido com o token.
      throw new ErroWhatsapp("sem_resposta", "A UAZAPI não respondeu.", { incerto: true });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- resposta externa, conferida campo a campo
    let dados: any;
    try {
      dados = texto ? JSON.parse(texto) : undefined;
    } catch {
      dados = undefined;
    }
    if (!resposta.ok) {
      const codigo: string = dados?.error ?? `http_${resposta.status}`;
      throw new ErroWhatsapp(codigo, traduzirErro(codigo), {
        podeRepetir: resposta.status === 429 || resposta.status === 503,
        incerto: resposta.status >= 500 && resposta.status !== 501 && resposta.status !== 503,
      });
    }
    if (texto && dados === undefined) {
      throw new ErroWhatsapp("resposta_invalida", "A UAZAPI respondeu algo inesperado.", {
        incerto: true,
      });
    }
    return { status: resposta.status, dados: dados as T };
  }

  return {
    async criar(nome) {
      const { dados } = await pedir<InboxExterna>(
        "POST",
        "/inbox/create",
        { admin: true },
        { name: nome },
      );
      if (!dados?.id || !dados.token)
        throw new ErroWhatsapp("resposta_invalida", "A UAZAPI não devolveu o acesso do número.");
      return { token: dados.token, idExterno: dados.id };
    },

    async ligarAvisos(chaves, url) {
      const pedido = {
        name: "Ecossistema",
        url,
        events: EVENTOS,
        exclude: ["groups"],
        enabled: true,
        retries: 3,
      };
      const criar = () =>
        pedir<{ id: string; secret?: string }>("POST", "/webhooks", { chaves }, pedido);
      const primeira = await criar();
      const status = primeira.status;
      let dados = primeira.dados;
      if (status === 200) {
        // Já existia: o segredo vem mascarado. Se temos o nosso, ele continua valendo.
        if (chaves.segredoAviso) return chaves.segredoAviso;
        await pedir("DELETE", `/webhooks/${encodeURIComponent(dados.id)}`, { chaves });
        ({ dados } = await criar());
      }
      if (!/^whsec_[A-Za-z0-9+/]+=*$/.test(dados.secret ?? "")) {
        throw new ErroWhatsapp("resposta_invalida", "A UAZAPI não devolveu o segredo dos avisos.");
      }
      return dados.secret!;
    },

    async conectar(chaves): Promise<EstadoConexao> {
      const atual = (await pedir<InboxExterna>("GET", "/inbox/status", { chaves })).dados;
      // A documentação pede para não repetir o pedido durante a conexão.
      if (atual.status === "connected" || atual.status === "connecting")
        return traduzirConexao(atual);
      // 1 dia é o menor histórico aceito. Não assinamos os avisos de histórico, então nada antigo entra no CRM.
      const { dados } = await pedir<InboxExterna>(
        "POST",
        "/inbox/connect",
        { chaves },
        { history_days: 1 },
      );
      return traduzirConexao(dados);
    },

    async consultar(chaves): Promise<EstadoConexao> {
      return traduzirConexao((await pedir<InboxExterna>("GET", "/inbox/status", { chaves })).dados);
    },

    async desconectar(chaves): Promise<EstadoConexao> {
      await pedir("POST", "/inbox/disconnect", { chaves });
      return { situacao: "desligado" };
    },

    async enviar(chaves, mensagem: MensagemParaEnviar): Promise<ResultadoEnvio> {
      const destino = mensagem.destino.includes("@")
        ? mensagem.destino
        : mensagem.destino.replace(/\D/g, "");
      if (!destino) throw new ErroWhatsapp("sem_destino", "Este contato não tem telefone.");
      if (mensagem.tipo === "texto" ? !mensagem.texto?.trim() : !mensagem.arquivoUrl) {
        throw new ErroWhatsapp("mensagem_vazia", "A mensagem está vazia.");
      }
      const corpo: Record<string, unknown> = {
        to: destino,
        type: TIPO_ENVIO[mensagem.tipo],
        track_source: "ecossistema",
        track_id: mensagem.id,
      };
      // Mensagem de voz não tem legenda.
      if (mensagem.texto && mensagem.tipo !== "audio") corpo["text"] = mensagem.texto;
      if (mensagem.tipo !== "texto") corpo["url"] = mensagem.arquivoUrl;
      if (mensagem.tipo === "arquivo" && mensagem.arquivoNome)
        corpo["filename"] = mensagem.arquivoNome;
      const { dados } = await pedir<MensagemExterna>("POST", "/messages", { chaves }, corpo);
      if (!dados?.id)
        throw new ErroWhatsapp("resposta_invalida", "A UAZAPI não devolveu o id da mensagem.", {
          incerto: true,
        });
      return { idExterno: dados.id, situacao: traduzirSituacao(dados.status) };
    },

    async linkDoArquivo(chaves, idExterno): Promise<Arquivo> {
      const { dados } = await pedir<{ url: string; mime_type: string }>(
        "POST",
        "/messages/media",
        { chaves },
        { message_id: idExterno },
      );
      if (!dados?.url?.startsWith("https://"))
        throw new ErroWhatsapp("resposta_invalida", "O link do arquivo não é seguro.");
      return { url: dados.url, mime: dados.mime_type };
    },

    async lerAviso(chaves, cabecalhos, corpo, agora): Promise<Evento> {
      await conferirAssinatura(chaves.segredoAviso ?? "", cabecalhos, corpo, agora);
      return traduzirAviso(JSON.parse(corpo));
    },
  };
}
