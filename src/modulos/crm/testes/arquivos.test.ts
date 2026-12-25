import { expect, test } from "vitest";
import { ARQUIVO_MAXIMO, legenda, recusaDoArquivo, tipoDoArquivo } from "../regras/arquivos";

test("cada formato vai do jeito que o WhatsApp abre", () => {
  const casos = {
    "image/jpeg": "imagem",
    "image/heic": "arquivo",
    "image/svg+xml": "arquivo",
    "video/mp4": "video",
    "video/quicktime": "arquivo",
    "audio/webm;codecs=opus": "audio",
    "application/pdf": "arquivo",
    "": "arquivo",
  };
  for (const [mime, tipo] of Object.entries(casos)) expect(tipoDoArquivo(mime), mime).toBe(tipo);
});

test("recusa arquivo vazio e acima do teto", () => {
  expect(recusaDoArquivo({ size: 0 })).toMatch(/vazio/);
  expect(recusaDoArquivo({ size: ARQUIVO_MAXIMO })).toBeNull();
  expect(recusaDoArquivo({ size: ARQUIVO_MAXIMO + 1 })).toMatch(/20 MB/);
});

test("esconde só o texto que o banco põe no lugar da legenda", () => {
  expect(legenda({ tipo: "imagem", texto: "[imagem]" })).toBeNull();
  expect(legenda({ tipo: "imagem", texto: "Segue a foto" })).toBe("Segue a foto");
  expect(legenda({ tipo: "texto", texto: "[texto]" })).toBe("[texto]");
});
