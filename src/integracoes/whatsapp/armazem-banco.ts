import {
  type ChavesCanal,
  ErroWhatsapp,
  type SituacaoMensagem,
  type TipoMensagem,
} from "./contrato.ts";
import type { Armazem } from "./servico.ts";

// Liga as regras ao banco por uma porta só: a função `servidor_whatsapp`.
// Roda no servidor do app, com a conta técnica (veja `cliente-servidor.ts`). Nunca no navegador.

const BALDE = "whatsapp";
const LINK_VALE_SEGUNDOS = 600;
const LINK_DA_TELA_SEGUNDOS = 3600;
const ARQUIVO_MAXIMO = 20_000_000;

/**
 * Onde o servidor guarda um arquivo que a equipe vai enviar. O banco recusa qualquer outro caminho,
 * para ninguém enviar arquivo de outra conversa. O nome original vai em `arquivo_nome`, não aqui.
 */
export function caminhoDeEnvio(canalId: string, conversaId: string): string {
  return `${canalId}/envio/${conversaId}/${crypto.randomUUID()}`;
}

type Resposta<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

/** A parte do cliente do banco que usamos. O cliente `@supabase/supabase-js` atende. */
export interface ClienteBanco {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rpc(funcao: string, parametros: Record<string, unknown>): Resposta<any>;
  storage: {
    from(balde: string): {
      upload(
        caminho: string,
        dados: Blob,
        opcoes: { contentType: string; upsert: boolean },
      ): Resposta<unknown>;
      createSignedUrl(
        caminho: string,
        segundos: number,
        opcoes?: { download: string },
      ): Resposta<{ signedUrl: string }>;
      createSignedUploadUrl(caminho: string): Resposta<{ token: string }>;
    };
  };
}

async function ok<T>(resposta: Resposta<T>): Promise<T | null> {
  const { data, error } = await resposta;
  if (error) throw new Error(error.message);
  return data;
}

export function criarArmazemBanco(
  banco: ClienteBanco,
  provedor: string,
  buscar: typeof fetch = fetch,
): Armazem {
  const chamar = <T>(acao: string, p: Record<string, unknown>) =>
    ok<T>(banco.rpc("servidor_whatsapp", { p_acao: acao, p }));

  return {
    async lerChaves(canalId) {
      const texto = await chamar<string>("ler_chaves", { p_canal: canalId });
      return texto ? (JSON.parse(texto) as ChavesCanal) : null;
    },
    async guardarChaves(canalId, chaves) {
      await chamar("guardar_chaves", {
        p_canal: canalId,
        p_provedor: provedor,
        p_id_externo: chaves.idExterno,
        p_chaves: JSON.stringify(chaves),
      });
    },
    async guardarConexao(canalId, estado) {
      // O QR Code não é gravado: ele dá acesso ao WhatsApp da empresa.
      await chamar("conexao", {
        p_canal: canalId,
        p_situacao: estado.situacao,
        p_numero: estado.numero ?? null,
        p_motivo: estado.motivo ?? null,
      });
    },
    async receberMensagem(canalId, m) {
      const linhas = await chamar<{ id: string; nova: boolean }[]>("receber", {
        p_canal: canalId,
        p_id_externo: m.idExterno,
        p_conversa_externa: m.conversaExterna,
        p_direcao: m.direcao,
        p_tipo: m.conteudo,
        p_texto: m.texto ?? null,
        p_telefone: m.telefone ?? null,
        p_nome: m.nome ?? null,
        p_enviada_em: m.enviadaEm,
        p_arquivo_nome: m.arquivoNome ?? null,
        p_origem: m.anuncio ? "anuncio" : null,
        p_rastreio: m.rastreio ?? null,
      });
      if (!linhas?.[0]) throw new Error("O banco não confirmou a mensagem");
      return linhas[0];
    },
    async guardarArquivo(canalId, mensagemId, arquivo) {
      const resposta = await buscar(arquivo.url, { signal: AbortSignal.timeout(15_000) });
      if (!resposta.ok) throw new Error("Arquivo indisponível");
      if (Number(resposta.headers.get("content-length") ?? 0) > ARQUIVO_MAXIMO)
        throw new Error("Arquivo grande demais");
      const dados = await resposta.blob();
      if (dados.size > ARQUIVO_MAXIMO) throw new Error("Arquivo grande demais");
      const caminho = `${canalId}/recebido/${mensagemId}`;
      await ok(
        banco.storage
          .from(BALDE)
          .upload(caminho, dados, { contentType: arquivo.mime, upsert: true }),
      );
      const gravado = await chamar<string>("anexar", {
        p_canal: canalId,
        p_mensagem: mensagemId,
        p_tipo: arquivo.mime,
      });
      if (gravado !== caminho) throw new Error("O banco não confirmou o arquivo");
    },
    async linkParaVer(caminho, baixarComo) {
      const link = await ok(
        banco.storage
          .from(BALDE)
          .createSignedUrl(
            caminho,
            LINK_DA_TELA_SEGUNDOS,
            baixarComo ? { download: baixarComo } : undefined,
          ),
      );
      if (!link) throw new Error("O banco não devolveu o link");
      return link.signedUrl;
    },
    async liberarSubida(caminho) {
      const subida = await ok(banco.storage.from(BALDE).createSignedUploadUrl(caminho));
      if (!subida) throw new Error("O banco não liberou o arquivo");
      return subida.token;
    },
    async mudarSituacao(canalId, m) {
      const total = await chamar<number>("situacao", {
        p_canal: canalId,
        p_ids: m.idsExternos,
        p_situacao: m.situacao,
        p_erro: m.erro ?? null,
        p_rastreio: m.rastreio ?? null,
      });
      return total ?? 0;
    },
    // Fora da porta `servidor_whatsapp`, que sempre pede um canal: a fila é de todos os canais.
    async filaAutomatica() {
      return (await ok<string[]>(banco.rpc("automacoes_fila", {}))) ?? [];
    },
    async reservarEnvio(mensagemId) {
      const linhas = await chamar<
        {
          canal_id: string;
          destino: string | null;
          tipo: TipoMensagem;
          texto: string | null;
          arquivo: string | null;
          arquivo_nome: string | null;
        }[]
      >("reservar", { p_mensagem: mensagemId });
      const linha = linhas?.[0];
      if (!linha) return null;
      let link: { signedUrl: string } | null = null;
      if (linha.arquivo) {
        try {
          link = await ok(
            banco.storage.from(BALDE).createSignedUrl(linha.arquivo, LINK_VALE_SEGUNDOS),
          );
        } catch {
          // Nada saiu ainda: solta a reserva, senão a mensagem fica presa na fila.
          const erro = "O arquivo não está disponível. Tente de novo ou anexe outra vez.";
          await chamar("concluir", {
            p_mensagem: mensagemId,
            p_situacao: "na_fila",
            p_erro: erro,
            p_liberar: true,
          });
          throw new ErroWhatsapp("sem_arquivo", erro);
        }
      }
      return {
        canalId: linha.canal_id,
        mensagem: {
          id: mensagemId,
          destino: linha.destino ?? "",
          tipo: linha.tipo,
          texto: linha.texto ?? undefined,
          arquivoUrl: link?.signedUrl,
          arquivoNome: linha.arquivo_nome ?? undefined,
        },
      };
    },
    async concluirEnvio(
      mensagemId,
      r: { idExterno?: string; situacao: SituacaoMensagem; erro?: string; liberar?: boolean },
    ) {
      await chamar("concluir", {
        p_mensagem: mensagemId,
        p_situacao: r.situacao,
        p_id_externo: r.idExterno ?? null,
        p_erro: r.erro ?? null,
        p_liberar: r.liberar ?? false,
      });
    },
  };
}
