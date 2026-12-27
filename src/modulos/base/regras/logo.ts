/** O mesmo limite de editar_empresa_do_grupo, no banco. */
const LIMITE = 60_000;

/** Diminui a imagem até caber no cadastro da empresa. */
export async function reduzirLogo(arquivo: Blob): Promise<string> {
  const imagem = await createImageBitmap(arquivo);
  const tela = document.createElement("canvas");
  const desenho = tela.getContext("2d");
  if (!desenho) throw new Error("Sem canvas");
  for (
    let escala = Math.min(1, 480 / imagem.width, 240 / imagem.height);
    imagem.width * escala >= 16;
    escala *= 0.75
  ) {
    tela.width = Math.max(1, Math.round(imagem.width * escala));
    tela.height = Math.max(1, Math.round(imagem.height * escala));
    desenho.drawImage(imagem, 0, 0, tela.width, tela.height);
    // Onde não há WebP, o navegador devolve PNG, que o banco também aceita.
    const url = tela.toDataURL("image/webp", 0.9);
    if (url.length <= LIMITE) return url;
  }
  throw new Error("Imagem grande demais");
}
