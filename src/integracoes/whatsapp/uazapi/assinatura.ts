import { AvisoInvalido } from "../contrato.ts";

const TOLERANCIA_SEGUNDOS = 300;

function deBase64(texto: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
}

/** Confere se o aviso veio mesmo da UAZAPI/Orkesio (HMAC-SHA256, padrão Standard Webhooks). */
export async function conferirAssinatura(
  segredo: string,
  cabecalhos: Headers,
  corpo: string,
  agora: number = Date.now(),
): Promise<void> {
  const id = cabecalhos.get("webhook-id");
  const momento = cabecalhos.get("webhook-timestamp");
  const assinaturas = cabecalhos.get("webhook-signature");
  if (!id || !momento || !assinaturas) throw new AvisoInvalido("Aviso sem assinatura");
  if (!/^\d+$/.test(momento) || Math.abs(agora / 1000 - Number(momento)) > TOLERANCIA_SEGUNDOS) {
    throw new AvisoInvalido("Aviso fora do prazo");
  }
  const chave = await crypto.subtle.importKey(
    "raw",
    deBase64(segredo.replace(/^whsec_/, "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const conteudo = new TextEncoder().encode(`${id}.${momento}.${corpo}`);
  for (const item of assinaturas.split(" ")) {
    if (!item.startsWith("v1,")) continue;
    let recebida: Uint8Array<ArrayBuffer>;
    try {
      recebida = deBase64(item.slice(3));
    } catch {
      continue;
    }
    // `verify` compara em tempo constante.
    if (await crypto.subtle.verify("HMAC", chave, recebida, conteudo)) return;
  }
  throw new AvisoInvalido("Assinatura não confere");
}
