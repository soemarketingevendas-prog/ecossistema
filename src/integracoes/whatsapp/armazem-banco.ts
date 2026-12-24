import type { ChavesCanal, SituacaoMensagem, TipoMensagem } from "./contrato.ts";
import type { Armazem } from "./servico.ts";

// Liga as regras ao banco pelas funções `whatsapp_*` (banco/proposta-whatsapp.sql).
// Usa a chave de serviço: só roda na função do servidor, dentro do Lovable.

const BALDE = "whatsapp";
const LINK_VALE_SEGUNDOS = 600;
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
  from(tabela: string): {
    update(dados: Record<string, unknown>): {
      eq(coluna: string, valor: string): Resposta<unknown>;
    };
  };
  storage: {
    from(balde: string): {
      upload(
        caminho: string,
        dados: Blob,
        opcoes: { contentType: string; upsert: boolean },
      ): Resposta<unknown>;
      createSignedUrl(caminho: string, segundos: number): Resposta<{ signedUrl: string }>;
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
  return {
    async lerChaves(canalId) {
      const texto = await ok<string>(banco.rpc("whatsapp_ler_chaves", { p_canal: canalId }));
      return texto ? (JSON.parse(texto) as ChavesCanal) : null;
    },
    async guardarChaves(canalId, chaves) {
      await ok(
        banco.rpc("whatsapp_guardar_chaves", {
          p_canal: canalId,
          p_provedor: provedor,
          p_id_externo: chaves.idExterno,
          p_chaves: JSON.stringify(chaves),
        }),
      );
    },
    async guardarConexao(canalId, estado) {
      // O QR Code não é gravado: ele dá acesso ao WhatsApp da empresa.
      await ok(
        banco.rpc("whatsapp_conexao", {
          p_canal: canalId,
          p_situacao: estado.situacao,
          p_numero: estado.numero ?? null,
          p_motivo: estado.motivo ?? null,
        }),
      );
    },
    async receberMensagem(canalId, m) {
      const linhas = await ok<{ id: string; nova: boolean }[]>(
        banco.rpc("whatsapp_receber", {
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
        }),
      );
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
      await ok(
        banco
          .from("mensagens")
          .update({ arquivo: caminho, arquivo_tipo: arquivo.mime })
          .eq("id", mensagemId),
      );
    },
    async mudarSituacao(canalId, m) {
      const total = await ok<number>(
        banco.rpc("whatsapp_situacao", {
          p_canal: canalId,
          p_ids: m.idsExternos,
          p_situacao: m.situacao,
          p_erro: m.erro ?? null,
          p_rastreio: m.rastreio ?? null,
        }),
      );
      return total ?? 0;
    },
    async reservarEnvio(mensagemId) {
      const linhas = await ok<
        {
          canal_id: string;
          destino: string | null;
          tipo: TipoMensagem;
          texto: string | null;
          arquivo: string | null;
          arquivo_nome: string | null;
        }[]
      >(banco.rpc("whatsapp_reservar", { p_mensagem: mensagemId }));
      const linha = linhas?.[0];
      if (!linha) return null;
      const link = linha.arquivo
        ? await ok(banco.storage.from(BALDE).createSignedUrl(linha.arquivo, LINK_VALE_SEGUNDOS))
        : null;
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
      await ok(
        banco.rpc("whatsapp_concluir", {
          p_mensagem: mensagemId,
          p_situacao: r.situacao,
          p_id_externo: r.idExterno ?? null,
          p_erro: r.erro ?? null,
          p_liberar: r.liberar ?? false,
        }),
      );
    },
  };
}
