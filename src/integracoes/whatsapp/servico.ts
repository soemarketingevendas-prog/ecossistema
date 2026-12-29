import {
  AvisoInvalido,
  type Arquivo,
  type ChavesCanal,
  type ConectorWhatsapp,
  ErroWhatsapp,
  type EstadoConexao,
  type Evento,
  type MensagemParaEnviar,
  type SituacaoMensagem,
} from "./contrato.ts";
import type { Agente } from "../ia/agente.ts";

// As regras da conexão, sem saber qual é o fornecedor nem como o banco grava.
// Roda no servidor. Não usa processo contínuo: cada função atende um pedido e termina.
// Antes de chamar `conectarCanal`, `consultarCanal`, `desconectarCanal` ou `enviarMensagem`, quem
// chama confere no banco se a pessoa pode mexer naquele canal ou naquela conversa.

export type MensagemRecebida = Extract<Evento, { tipo: "mensagem" }>;

export interface Armazem {
  lerChaves(canalId: string): Promise<ChavesCanal | null>;
  guardarChaves(canalId: string, chaves: ChavesCanal): Promise<void>;
  guardarConexao(canalId: string, estado: EstadoConexao): Promise<void>;
  /** Grava uma vez só. `nova` é falso quando o aviso é repetido. */
  receberMensagem(
    canalId: string,
    mensagem: MensagemRecebida,
  ): Promise<{ id: string; nova: boolean }>;
  /** Copia o arquivo para o nosso armazenamento privado: o link do fornecedor vence. */
  guardarArquivo(canalId: string, mensagemId: string, arquivo: Arquivo): Promise<void>;
  /** Link temporário para a tela. Com `baixarComo`, o navegador baixa em vez de abrir. */
  linkParaVer(caminho: string, baixarComo?: string): Promise<string>;
  /** Permite à tela subir um arquivo, uma vez, exatamente nesse caminho. */
  liberarSubida(caminho: string): Promise<string>;
  /** Nunca volta para trás (lida não vira entregue). Devolve quantas mensagens reconheceu. */
  mudarSituacao(
    canalId: string,
    mudanca: {
      idsExternos: string[];
      rastreio?: string | undefined;
      situacao: SituacaoMensagem;
      erro?: string | undefined;
    },
  ): Promise<number>;
  /** Reserva a mensagem para um único envio. `null` se já foi reservada ou não está na fila. */
  reservarEnvio(
    mensagemId: string,
  ): Promise<{ canalId: string; mensagem: MensagemParaEnviar } | null>;
  /** As mensagens que as automações deixaram na fila, da mais antiga para a mais nova. */
  filaAutomatica(): Promise<string[]>;
  concluirEnvio(
    mensagemId: string,
    resultado: {
      idExterno?: string;
      situacao: SituacaoMensagem;
      erro?: string | undefined;
      liberar?: boolean;
    },
  ): Promise<void>;
}

export interface Dependencias {
  conector: ConectorWhatsapp;
  armazem: Armazem;
  /** Só recebe textos sem dados de cliente. */
  registrar?: (texto: string) => void;
  /** Termina a tarefa depois da resposta. Sem ele, a resposta espera. */
  depois?: (tarefa: Promise<void>) => void;
  /** O agente de IA do primeiro atendimento. Sem ele, só pessoas respondem. */
  agente?: Agente;
}

const TAMANHO_MAXIMO = 2_000_000;
const ESPERA_CORRIDA_MS = 60_000;

function exigirChaves(chaves: ChavesCanal | null): ChavesCanal {
  if (!chaves) throw new ErroWhatsapp("sem_conexao", "Este número ainda não foi conectado.");
  return chaves;
}
const chavesDo = async (canalId: string, armazem: Armazem) =>
  exigirChaves(await armazem.lerChaves(canalId));

/** Botão "Conectar": cria o acesso na primeira vez, liga os avisos e devolve o QR Code. */
export async function conectarCanal(
  { conector, armazem }: Dependencias,
  canal: { id: string; nome: string },
  urlDosAvisos: string,
): Promise<EstadoConexao> {
  let chaves = await armazem.lerChaves(canal.id);
  if (!chaves) {
    chaves = await conector.criar(canal.nome);
    // Guarda já: se algo falhar depois, a próxima tentativa usa o mesmo acesso.
    await armazem.guardarChaves(canal.id, chaves);
  }
  const segredoAviso = await conector.ligarAvisos(chaves, urlDosAvisos);
  if (segredoAviso !== chaves.segredoAviso) {
    chaves = { ...chaves, segredoAviso };
    await armazem.guardarChaves(canal.id, chaves);
  }
  const estado = await conector.conectar(chaves);
  await armazem.guardarConexao(canal.id, estado);
  return estado;
}

/** A tela chama a cada 5 segundos, só enquanto o QR Code está aberto. */
export async function consultarCanal(
  { conector, armazem }: Dependencias,
  canalId: string,
): Promise<EstadoConexao> {
  const estado = await conector.consultar(await chavesDo(canalId, armazem));
  await armazem.guardarConexao(canalId, estado);
  return estado;
}

export async function desconectarCanal(
  { conector, armazem }: Dependencias,
  canalId: string,
): Promise<EstadoConexao> {
  const estado = await conector.desconectar(await chavesDo(canalId, armazem));
  await armazem.guardarConexao(canalId, estado);
  return estado;
}

/** Envia uma mensagem que já está gravada como `na_fila`. Chamar duas vezes não envia duas vezes. */
export async function enviarMensagem(
  { conector, armazem }: Dependencias,
  mensagemId: string,
): Promise<SituacaoMensagem | "ja_reservada"> {
  const reserva = await armazem.reservarEnvio(mensagemId);
  if (!reserva) return "ja_reservada";
  let chaves: ChavesCanal | null;
  try {
    chaves = await armazem.lerChaves(reserva.canalId);
  } catch (erro) {
    // Nada saiu ainda: solta a reserva, senão a mensagem fica presa na fila.
    await armazem.concluirEnvio(mensagemId, {
      situacao: "na_fila",
      erro: "Não foi possível enviar agora. Tente de novo.",
      liberar: true,
    });
    throw erro;
  }
  try {
    const resultado = await conector.enviar(exigirChaves(chaves), reserva.mensagem);
    await armazem.concluirEnvio(mensagemId, resultado);
    return resultado.situacao;
  } catch (erro) {
    if (!(erro instanceof ErroWhatsapp)) throw erro;
    if (erro.incerto) {
      // Pode ter saído. Fica reservada e o aviso `message.sent` ou `message.failed` resolve.
      await armazem.concluirEnvio(mensagemId, {
        situacao: "na_fila",
        erro: "Aguardando confirmação do WhatsApp.",
      });
      return "na_fila";
    }
    const situacao = erro.podeRepetir ? "na_fila" : "falhou";
    await armazem.concluirEnvio(mensagemId, {
      situacao,
      erro: erro.message,
      liberar: erro.podeRepetir,
    });
    return situacao;
  }
}

const responder = (status: number) => new Response(null, { status });

/** Porta de entrada dos avisos do fornecedor. */
export async function receberAviso(
  { conector, armazem, registrar = () => {}, depois, agente }: Dependencias,
  canalId: string,
  pedido: Request,
  agora: number = Date.now(),
): Promise<Response> {
  if (pedido.method !== "POST") return responder(405);
  if (Number(pedido.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO) return responder(413);
  // O corpo cru entra na assinatura: não reescrever o JSON.
  const corpo = await pedido.text();
  if (corpo.length > TAMANHO_MAXIMO) return responder(413);

  try {
    const chaves = await armazem.lerChaves(canalId);
    if (!chaves?.segredoAviso) return responder(401);
    const evento = await conector.lerAviso(chaves, pedido.headers, corpo, agora);

    if (evento.tipo === "conexao") {
      await armazem.guardarConexao(canalId, evento.estado);
    } else if (evento.tipo === "situacao") {
      const achadas = await armazem.mudarSituacao(canalId, evento);
      // O recibo pode chegar antes de gravarmos o id do envio: pede para tentar de novo.
      if (achadas === 0 && agora - Date.parse(evento.criadoEm) < ESPERA_CORRIDA_MS)
        return responder(503);
    } else if (evento.tipo === "mensagem") {
      const { id, nova } = await armazem.receberMensagem(canalId, evento);
      if (nova && evento.temArquivo) {
        // A mensagem já está salva. Perder o arquivo não pode derrubar o aviso.
        const copia = conector
          .linkDoArquivo(chaves, evento.idExterno)
          .then((arquivo) => armazem.guardarArquivo(canalId, id, arquivo))
          .catch(() => registrar(`Arquivo não copiado: mensagem ${id}`));
        // O fornecedor desiste do aviso em 30 segundos e não repete.
        if (depois) depois(copia);
        else await copia;
      }
      if (nova && evento.direcao === "entrada" && agente) {
        // A mensagem já está salva. Se a IA falhar agora, a passada de cada minuto tenta de novo.
        const resposta = agente.atender(id).catch(() => registrar(`Agente falhou: mensagem ${id}`));
        if (depois) depois(resposta);
        else await resposta;
      }
    }
    return responder(204);
  } catch (erro) {
    if (erro instanceof AvisoInvalido) return responder(401);
    // 503 é um dos códigos que o fornecedor tenta de novo.
    registrar(`Aviso não gravado: canal ${canalId}`);
    return responder(503);
  }
}
