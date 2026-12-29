import { caminhoDeEnvio } from "./armazem-banco.ts";
import { ErroWhatsapp } from "./contrato.ts";
import {
  conectarCanal,
  consultarCanal,
  type Dependencias,
  desconectarCanal,
  enviarMensagem,
  receberAviso,
} from "./servico.ts";

// Recebe os pedidos da tela e os avisos do fornecedor. Aqui se decide quem pode pedir o quê.

/** O que a pessoa que pediu pode fazer, conferido no banco com o login dela. */
export interface Acesso {
  /** `null` se o canal não existe ou a pessoa não administra a empresa dele. */
  canal(id: string): Promise<{ id: string; nome: string } | null>;
  /** Verdadeiro só para uma saída que a própria pessoa escreveu e ainda enxerga. */
  mensagemMinha(id: string): Promise<boolean>;
  /** `null` se a pessoa não enxerga a mensagem ou ela não tem arquivo. */
  arquivoDa(mensagem: string): Promise<{ caminho: string; tipo: string; nome: string } | null>;
  /** O canal da conversa, se é a própria pessoa quem atende e ela não foi encerrada. */
  canalDaMinhaConversa(id: string): Promise<string | null>;
}

export interface Porta {
  /** `null` se não há login válido. */
  entrar(pedido: Request): Promise<Acesso | null>;
  dependencias(): Promise<Dependencias>;
  urlDosAvisos(canalId: string): string;
  /** Só recebe textos sem dados de cliente. */
  registrar(texto: string): void;
}

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const AVISO = new RegExp(`/avisos/(${UUID})$`, "i");
const FILA = /\/fila$/;
const SO_UUID = new RegExp(`^${UUID}$`, "i");
const LIGACOES = ["ligar", "atender", "recusar", "desligar"];
// O login vai no cabeçalho, não em cookie: liberar a origem não dá acesso a ninguém.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

const responder = (corpo: unknown, status = 200) =>
  Response.json(corpo, { status, headers: { ...CORS, "cache-control": "no-store" } });
const recusar = (status: number, mensagem: string) => responder({ mensagem }, status);

export async function atender(porta: Porta, pedido: Request): Promise<Response> {
  const canalDoAviso = AVISO.exec(new URL(pedido.url).pathname)?.[1];
  if (canalDoAviso) {
    try {
      return await receberAviso(await porta.dependencias(), canalDoAviso, pedido);
    } catch {
      porta.registrar(`Aviso sem banco: canal ${canalDoAviso}`);
      // 503 é um dos códigos que o fornecedor tenta de novo.
      return new Response(null, { status: 503 });
    }
  }
  // O agendador do banco chama aqui a cada minuto, sem login. Não recebe nada de quem chama: só envia
  // o que o banco já deixou na fila, e cada mensagem sai uma vez só.
  if (pedido.method === "POST" && FILA.test(new URL(pedido.url).pathname)) {
    try {
      const deps = await porta.dependencias();
      let enviadas = 0;
      // Primeiro a IA responde o que ficou para trás; o que ela não conseguir enviar sai logo abaixo.
      if (deps.agente) {
        try {
          for (const id of await deps.agente.pendentes()) await deps.agente.atender(id);
        } catch {
          porta.registrar("Agente falhou na passada");
        }
      }
      for (const id of await deps.armazem.filaAutomatica()) {
        try {
          if ((await enviarMensagem(deps, id)) !== "ja_reservada") enviadas++;
        } catch {
          porta.registrar("Envio automático falhou");
        }
      }
      return responder({ enviadas });
    } catch {
      porta.registrar("Fila sem banco");
      return new Response(null, { status: 503 });
    }
  }
  if (pedido.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (pedido.method !== "POST") return recusar(405, "Pedido não aceito.");
  try {
    return await atenderTela(porta, pedido);
  } catch (erro) {
    if (erro instanceof ErroWhatsapp) return recusar(422, erro.message);
    porta.registrar("Pedido da tela falhou");
    return recusar(500, "O serviço do WhatsApp falhou. Tente de novo.");
  }
}

async function atenderTela(porta: Porta, pedido: Request): Promise<Response> {
  const acesso = await porta.entrar(pedido);
  if (!acesso) return recusar(401, "Entre de novo para continuar.");
  const corpo = (await pedido.json().catch(() => null)) as Record<string, unknown> | null;
  const acao = corpo?.["acao"];
  const id = (campo: string) => {
    const valor = corpo?.[campo];
    return typeof valor === "string" && SO_UUID.test(valor) ? valor : null;
  };

  if (acao === "conectar" || acao === "consultar" || acao === "desconectar") {
    const canalId = id("canal");
    const canal = canalId && (await acesso.canal(canalId));
    if (!canal) return recusar(403, "Seu perfil não permite mexer nesta conexão.");
    const deps = await porta.dependencias();
    const estado =
      acao === "conectar"
        ? await conectarCanal(deps, canal, porta.urlDosAvisos(canal.id))
        : acao === "consultar"
          ? await consultarCanal(deps, canal.id)
          : await desconectarCanal(deps, canal.id);
    return responder({ situacao: estado.situacao, qr: estado.qrCode, motivo: estado.motivo });
  }
  if (acao === "enviar") {
    const mensagem = id("mensagem");
    if (!mensagem || !(await acesso.mensagemMinha(mensagem)))
      return recusar(403, "Você não pode enviar esta mensagem.");
    return responder({ situacao: await enviarMensagem(await porta.dependencias(), mensagem) });
  }
  if (acao === "arquivo") {
    const mensagem = id("mensagem");
    const arquivo = mensagem && (await acesso.arquivoDa(mensagem));
    if (!arquivo) return recusar(403, "Você não pode abrir este arquivo.");
    const { armazem } = await porta.dependencias();
    // Documento sempre baixa: um arquivo de fora não pode abrir como página.
    const baixarComo = arquivo.tipo === "arquivo" ? arquivo.nome : undefined;
    return responder({ url: await armazem.linkParaVer(arquivo.caminho, baixarComo) });
  }
  if (acao === "anexar") {
    const conversa = id("conversa");
    const canal = conversa && (await acesso.canalDaMinhaConversa(conversa));
    if (!canal) return recusar(403, "Só quem atende a conversa pode enviar arquivos.");
    const caminho = caminhoDeEnvio(canal, conversa);
    const { armazem } = await porta.dependencias();
    return responder({ caminho, token: await armazem.liberarSubida(caminho) });
  }
  if (typeof acao === "string" && LIGACOES.includes(acao))
    return recusar(501, "As ligações ainda não estão ligadas ao WhatsApp.");
  return recusar(400, "Ação desconhecida.");
}
