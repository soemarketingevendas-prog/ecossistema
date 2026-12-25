export type TipoArquivo = "imagem" | "audio" | "video" | "arquivo";

/** O mesmo teto do servidor ao guardar o que chega. */
export const ARQUIVO_MAXIMO = 20_000_000;

const NOMES: Record<string, string> = {
  imagem: "Foto",
  audio: "Áudio",
  video: "Vídeo",
  arquivo: "Arquivo",
};
export const nomeDoTipo = (tipo: string) => NOMES[tipo] ?? "Arquivo";

/** Só vai como foto ou vídeo o que o WhatsApp abre na conversa. O resto vai como documento. */
export function tipoDoArquivo(mime: string): TipoArquivo {
  if (mime === "image/jpeg" || mime === "image/png") return "imagem";
  if (mime === "video/mp4") return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "arquivo";
}

export function recusaDoArquivo(arquivo: { size: number }): string | null {
  if (arquivo.size === 0) return "Este arquivo está vazio.";
  if (arquivo.size > ARQUIVO_MAXIMO) return "O arquivo passa de 20 MB. Escolha um menor.";
  return null;
}

/** O banco grava "[imagem]" quando o arquivo chega sem legenda. */
export function legenda(m: { tipo: string; texto: string | null }): string | null {
  return m.tipo !== "texto" && m.texto === `[${m.tipo}]` ? null : m.texto;
}
