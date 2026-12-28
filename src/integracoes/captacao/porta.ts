import { deGoogle, deMeta, deOutra, type LeadDeFora } from "./traducao.ts";

// Recebe os avisos de lead das plataformas de anúncio e os pedidos da tela para ligar a Meta.
// Quem decide se o lead entra é o banco: aqui só se confere de onde o aviso veio e se traduz o lead.

export interface Porta {
  /** Chama uma função do banco. Com `login`, como a pessoa; sem, como visitante. Falha vira exceção. */
  rpc(nome: string, args: Record<string, unknown>, login?: string): Promise<unknown>;
  /** null enquanto o aplicativo do grupo na Meta não estiver configurado. */
  meta: { app: string; segredo: string; senhaDoAviso: string } | null;
  buscar: (url: string, opcoes?: RequestInit) => Promise<Response>;
  /** Só recebe textos sem dados de lead. */
  registrar(texto: string): void;
}

/** A versão da API da Meta. Cada uma vale por cerca de dois anos: esta, até o fim de 2027. */
export const VERSAO_META = "v24.0";
const GRAPH = `https://graph.facebook.com/${VERSAO_META}`;
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const DE_FORA = new RegExp(`/(google|outra)/(${UUID})$`, "i");
const SO_NUMERO = /^\d{5,25}$/;

// O login vai no cabeçalho, não em cookie: liberar a origem não dá acesso a ninguém.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  Response.json(corpo, { status, headers: { ...CORS, "cache-control": "no-store" } });
const recusar = (status: number, mensagem: string) => responder({ mensagem }, status);

type Objeto = Record<string, unknown>;
const objeto = (v: unknown): Objeto | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Objeto) : null;
const texto = (v: unknown) => (typeof v === "string" ? v : "");

const emHex = (b: ArrayBuffer) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
/** A prova que o banco guarda ao ligar a entrada e pede de volta para entregar a chave da página. */
export const provaDoServidor = async (segredo: string) =>
  emHex(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${segredo}:rota-captacao`)),
  );

/** Confere se o aviso veio mesmo da Meta: HMAC-SHA256 do corpo com o segredo do aplicativo. */
export async function assinaturaDaMeta(segredo: string, cabecalho: string | null, corpo: string) {
  const hex = /^sha256=([0-9a-f]{64})$/i.exec(cabecalho ?? "")?.[1];
  if (!hex) return false;
  const chave = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const recebida = Uint8Array.from(hex.match(/../g) ?? [], (x) => parseInt(x, 16));
  // `verify` compara em tempo constante.
  return crypto.subtle.verify("HMAC", chave, recebida, new TextEncoder().encode(corpo));
}

export async function atender(porta: Porta, pedido: Request): Promise<Response> {
  const url = new URL(pedido.url);
  const caminho = url.pathname.replace(/\/+$/, "");
  if (pedido.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const deFora = DE_FORA.exec(caminho);
    if (deFora && pedido.method === "POST") {
      const [, plataforma, entrada] = deFora;
      return await receberDeFora(porta, plataforma === "google", entrada ?? "", url, pedido);
    }
    if (caminho.endsWith("/meta/app") && pedido.method === "GET")
      return responder({ app: porta.meta?.app ?? null, versao: VERSAO_META });
    if (caminho.endsWith("/meta/paginas") && pedido.method === "POST")
      return await paginasDaMeta(porta, pedido);
    if (caminho.endsWith("/meta/ligar") && pedido.method === "POST")
      return await ligarMeta(porta, pedido);
    if (caminho.endsWith("/meta")) return await avisoDaMeta(porta, url, pedido);
    return recusar(404, "Endereço desconhecido.");
  } catch (erro) {
    if (erro instanceof Recusa) return recusar(422, erro.message);
    porta.registrar(
      `Falhou: ${caminho.split("/").slice(-2).join("/").replace(new RegExp(UUID, "i"), "entrada")}`,
    );
    // 503 faz a plataforma tentar de novo: o lead não se perde por uma falha nossa.
    return recusar(503, "O serviço falhou. Tente de novo.");
  }
}

/** Um erro que a pessoa pode ler e resolver. */
class Recusa extends Error {}

async function entregar(porta: Porta, entrada: string, chave: string, lead: LeadDeFora) {
  const r = await porta.rpc("receber_lead", { p_entrada: entrada, p_chave: chave, p: lead });
  if (r === "negado") return recusar(403, "Chave ou endereço errado.");
  // "erro" também responde 200: o motivo fica na entrada e tentar de novo não mudaria nada.
  return responder({ situacao: r });
}

async function receberDeFora(
  porta: Porta,
  google: boolean,
  entrada: string,
  url: URL,
  pedido: Request,
) {
  const tipo = pedido.headers.get("content-type") ?? "";
  const bruto = await pedido.text();
  let corpo: Objeto | null = null;
  if (tipo.includes("application/x-www-form-urlencoded"))
    corpo = Object.fromEntries(new URLSearchParams(bruto));
  else {
    try {
      corpo = objeto(JSON.parse(bruto));
    } catch {
      corpo = null;
    }
  }
  if (!corpo) return recusar(400, "Envie os campos do lead em JSON.");
  if (google) return entregar(porta, entrada, texto(corpo["google_key"]), deGoogle(corpo));
  const chave =
    url.searchParams.get("chave") ??
    pedido.headers.get("x-chave") ??
    /^Bearer (.+)$/.exec(pedido.headers.get("authorization") ?? "")?.[1] ??
    "";
  // A chave não é resposta do lead.
  const campos = { ...corpo };
  delete campos["chave"];
  return entregar(porta, entrada, chave, deOutra(campos));
}

async function avisoDaMeta(porta: Porta, url: URL, pedido: Request) {
  const meta = porta.meta;
  if (!meta) return recusar(404, "A Meta ainda não está configurada.");
  if (pedido.method === "GET") {
    // A Meta confirma o endereço uma vez, ao cadastrar o aviso no aplicativo.
    const certo =
      url.searchParams.get("hub.mode") === "subscribe" &&
      url.searchParams.get("hub.verify_token") === meta.senhaDoAviso;
    return certo
      ? new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 })
      : recusar(403, "Senha do aviso errada.");
  }
  if (pedido.method !== "POST") return recusar(405, "Pedido não aceito.");
  const bruto = await pedido.text();
  if (!(await assinaturaDaMeta(meta.segredo, pedido.headers.get("x-hub-signature-256"), bruto)))
    return recusar(401, "Assinatura não confere.");
  const prova = await provaDoServidor(meta.segredo);
  const paginas = objeto(JSON.parse(bruto))?.["entry"];
  for (const pagina of Array.isArray(paginas) ? paginas : []) {
    const mudancas = objeto(pagina)?.["changes"];
    for (const m of Array.isArray(mudancas) ? mudancas : []) {
      const v = objeto(objeto(m)?.["value"]);
      if (objeto(m)?.["field"] !== "leadgen" || !v) continue;
      const [lead, pag, form] = [v["leadgen_id"], v["page_id"], v["form_id"]].map((x) =>
        typeof x === "number" ? String(x) : texto(x),
      );
      if (!SO_NUMERO.test(lead ?? "") || !SO_NUMERO.test(pag ?? "") || !SO_NUMERO.test(form ?? ""))
        continue;
      const entrada = objeto(
        await porta.rpc("entrada_meta", { p_pagina: pag, p_formulario: form, p_servidor: prova }),
      );
      if (!entrada) {
        porta.registrar("Lead da Meta de um formulário que não está ligado a nenhuma campanha");
        continue;
      }
      const dados = await graph(
        porta,
        `/${lead}?fields=id,field_data,ad_name,adset_name,campaign_name,form_id,platform`,
        texto(entrada["token"]),
      );
      await porta.rpc("receber_lead", {
        p_entrada: entrada["id"],
        p_chave: entrada["chave"],
        p: deMeta(dados),
      });
    }
  }
  return new Response(null, { status: 200 });
}

async function graph(porta: Porta, caminho: string, token: string, opcoes: RequestInit = {}) {
  const r = await porta.buscar(`${GRAPH}${caminho}`, {
    ...opcoes,
    headers: { ...opcoes.headers, authorization: `Bearer ${token}` },
  });
  const corpo = objeto(await r.json().catch(() => null));
  if (!r.ok || !corpo) throw new Error("Meta");
  return corpo;
}
const lista = (corpo: Objeto) =>
  (Array.isArray(corpo["data"]) ? corpo["data"] : [])
    .map(objeto)
    .filter((x): x is Objeto => x !== null);

/** Troca o código que a Meta devolveu depois do login pelas páginas da pessoa e seus formulários. */
async function paginasDaMeta(porta: Porta, pedido: Request) {
  const meta = porta.meta;
  if (!meta) return recusar(404, "A Meta ainda não está configurada.");
  const corpo = objeto(await pedido.json().catch(() => null));
  const [codigo, volta] = [texto(corpo?.["codigo"]), texto(corpo?.["volta"])];
  if (!codigo || !volta.startsWith("https://")) return recusar(400, "Pedido incompleto.");
  const troca = async (q: Record<string, string>) => {
    const r = await porta.buscar(
      `${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: meta.app, client_secret: meta.segredo, ...q })}`,
    );
    const token = texto(objeto(await r.json().catch(() => null))?.["access_token"]);
    if (!r.ok || !token) throw new Recusa("A Meta não confirmou o login. Tente conectar de novo.");
    return token;
  };
  // A chave longa da pessoa gera chaves de página que não vencem.
  const curta = await troca({ redirect_uri: volta, code: codigo });
  const longa = await troca({ grant_type: "fb_exchange_token", fb_exchange_token: curta });
  const paginas = lista(
    await graph(porta, "/me/accounts?fields=id,name,access_token&limit=50", longa),
  );
  return responder({
    paginas: await Promise.all(
      paginas.map(async (p) => ({
        id: texto(p["id"]),
        nome: texto(p["name"]),
        token: texto(p["access_token"]),
        formularios: lista(
          await graph(
            porta,
            `/${texto(p["id"])}/leadgen_forms?fields=id,name,status&limit=50`,
            texto(p["access_token"]),
          ),
        )
          .filter((f) => f["status"] === "ACTIVE")
          .map((f) => ({ id: texto(f["id"]), nome: texto(f["name"]) })),
      })),
    ),
  });
}

/** Pede à Meta os avisos de lead da página e guarda a entrada, com o login de quem pediu. */
async function ligarMeta(porta: Porta, pedido: Request) {
  const meta = porta.meta;
  if (!meta) return recusar(404, "A Meta ainda não está configurada.");
  const login = /^Bearer (.+)$/.exec(pedido.headers.get("authorization") ?? "")?.[1];
  if (!login) return recusar(401, "Entre de novo para continuar.");
  const c = objeto(await pedido.json().catch(() => null));
  const [campanha, pagina, formulario, nome, token] = [
    "campanha",
    "pagina",
    "formulario",
    "nome",
    "token",
  ].map((k) => texto(c?.[k]));
  if (!SO_NUMERO.test(pagina ?? "") || !SO_NUMERO.test(formulario ?? "") || !token)
    return recusar(400, "Pedido incompleto.");
  await graph(porta, `/${pagina}/subscribed_apps?subscribed_fields=leadgen`, token, {
    method: "POST",
  }).catch(() => {
    throw new Recusa(
      "A Meta não liberou os avisos desta página. Quem conecta precisa administrar a página.",
    );
  });
  try {
    const id = await porta.rpc(
      "ligar_meta",
      {
        p_campanha: campanha,
        p_pagina: pagina,
        p_formulario: formulario,
        p_nome: nome,
        p_token: token,
        p_servidor: await provaDoServidor(meta.segredo),
      },
      login,
    );
    return responder({ id });
  } catch (erro) {
    // A mensagem do banco ("Sem permissão", "já está ligado em outra empresa") é para a pessoa.
    throw new Recusa(erro instanceof Error ? erro.message : "Não foi possível ligar.");
  }
}
