// Liga a conta Google de cada pessoa e leva as reuniões para o Google Agenda dela, com Meet.
// Quem decide o que cada um vê é o banco (banco/74): aqui só se conversa com o Google.

export interface Porta {
  /** Chama uma função do banco como a pessoa da tela. Falha vira exceção. */
  rpc(nome: string, args: Record<string, unknown>, login: string): Promise<unknown>;
  /** null enquanto o projeto do grupo no Google não estiver nos segredos. */
  google: { cliente: string; segredo: string } | null;
  /** O endereço deste serviço: é o retorno cadastrado no Google. */
  retorno: string;
  /** Os sites que podem receber a volta da autorização. */
  origens: RegExp;
  buscar: (url: string, opcoes?: RequestInit) => Promise<Response>;
  /** Só recebe textos sem dados de pessoas. */
  registrar(texto: string): void;
  agora?: () => number;
}

const AGENDA = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TROCA = "https://oauth2.googleapis.com/token";
const ESCOPO = "https://www.googleapis.com/auth/calendar.events";
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// O login vai no cabeçalho, não em cookie: liberar a origem não dá acesso a ninguém.
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  Response.json(corpo, { status, headers: { ...CORS, "cache-control": "no-store" } });
const recusar = (status: number, mensagem: string) => responder({ mensagem }, status);
/** Recusa escrita para a pessoa ler. */
class Recusa extends Error {}
/** O Google não aceita mais a chave guardada: a pessoa precisa ligar de novo. */
class Caiu extends Error {}

type Objeto = Record<string, unknown>;
const objeto = (v: unknown): Objeto | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Objeto) : null;
const texto = (v: unknown) => (typeof v === "string" ? v : "");
const lista = (v: unknown) => (Array.isArray(v) ? v : []);

const emHex = (b: ArrayBuffer) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const bytes = (t: string) => new TextEncoder().encode(t);
/** A prova que o banco guarda ao ligar a conta e pede de volta para entregar a chave. */
export const provaDoServidor = async (segredo: string) =>
  emHex(await crypto.subtle.digest("SHA-256", bytes(`${segredo}:rota-google`)));

const b64 = (t: string) =>
  btoa(String.fromCharCode(...bytes(t)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
const deB64 = (t: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(t.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)),
  );
/** O meio de um JWT, sem conferir a assinatura: só use depois de o dono da assinatura ter aceitado o JWT. */
function miolo(jwt: string): Objeto | null {
  try {
    return objeto(JSON.parse(deB64(jwt.split(".")[1] ?? "")));
  } catch {
    return null;
  }
}
async function assinar(segredo: string, dado: string) {
  const chave = await crypto.subtle.importKey(
    "raw",
    bytes(segredo),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return emHex(await crypto.subtle.sign("HMAC", chave, bytes(dado)));
}

interface Estado {
  /** Quem pediu para ligar. */
  s: string;
  /** Para onde voltar. */
  v: string;
  /** Até quando vale, em segundos. */
  e: number;
}
const agora = (porta: Porta) => Math.floor((porta.agora?.() ?? Date.now()) / 1000);
async function lacrar(porta: Porta, segredo: string, s: string, v: string) {
  const dado = b64(JSON.stringify({ s, v, e: agora(porta) + 600 } satisfies Estado));
  return `${dado}.${await assinar(segredo, dado)}`;
}
async function abrir(porta: Porta, segredo: string, estado: string): Promise<Estado | null> {
  const [dado = "", assinatura = ""] = estado.split(".");
  if (!dado || (await assinar(segredo, dado)) !== assinatura) return null;
  const lido = objeto(JSON.parse(deB64(dado))) as Estado | null;
  return lido && lido.e >= agora(porta) && porta.origens.test(new URL(lido.v).origin) ? lido : null;
}

async function trocar(porta: Porta, campos: Record<string, string>) {
  const g = porta.google!;
  const r = await porta.buscar(TROCA, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: g.cliente, client_secret: g.segredo, ...campos }),
  });
  const corpo = objeto(await r.json().catch(() => null));
  if (!r.ok && texto(corpo?.["error"]) === "invalid_grant") throw new Caiu();
  if (!r.ok || !corpo) throw new Error(`Google recusou a troca (${r.status})`);
  return corpo;
}
/** A chave de curta duração, a partir da que fica no cofre. */
const acesso = async (porta: Porta, guardada: string) =>
  texto(
    (await trocar(porta, { grant_type: "refresh_token", refresh_token: guardada }))["access_token"],
  );

async function agenda(
  porta: Porta,
  chave: string,
  metodo: string,
  caminho: string,
  corpo?: unknown,
): Promise<{ status: number; corpo: Objeto | null }> {
  const r = await porta.buscar(`${AGENDA}${caminho}`, {
    method: metodo,
    headers: { authorization: `Bearer ${chave}`, "content-type": "application/json" },
    ...(corpo ? { body: JSON.stringify(corpo) } : {}),
  });
  return { status: r.status, corpo: objeto(await r.json().catch(() => null)) };
}
const sumiu = (status: number) => status === 404 || status === 410;

async function concluir(porta: Porta, login: string, pedido: Objeto) {
  const g = porta.google!;
  const estado = await abrir(porta, g.segredo, texto(pedido["estado"])).catch(() => null);
  // Confere o login antes de confiar no que ele diz.
  await porta.rpc("minha_conta_google", {}, login);
  if (!estado || estado.s !== texto(miolo(login)?.["sub"]))
    throw new Recusa("Este pedido de ligação não é seu ou já venceu. Clique em ligar de novo.");
  const r = await trocar(porta, {
    grant_type: "authorization_code",
    code: texto(pedido["codigo"]),
    redirect_uri: porta.retorno,
  }).catch((e: unknown) => {
    if (e instanceof Caiu) throw new Recusa("O Google não confirmou. Clique em ligar de novo.");
    throw e;
  });
  // A pessoa pode desmarcar a agenda na tela do Google.
  if (!texto(r["scope"]).split(" ").includes(ESCOPO))
    throw new Recusa("Marque a permissão da agenda na tela do Google e ligue de novo.");
  const [guardada, conta] = [
    texto(r["refresh_token"]),
    texto(miolo(texto(r["id_token"]))?.["email"]),
  ];
  if (!guardada || !conta) throw new Recusa("O Google não devolveu a autorização completa.");
  await porta.rpc(
    "google_ligar",
    { p_token: guardada, p_google_email: conta, p_servidor: await provaDoServidor(g.segredo) },
    login,
  );
  return responder({ conta: conta.toLowerCase() });
}

/** Cria, atualiza ou apaga no Google do responsável o evento da reunião, conforme o que está no banco. */
async function enviar(porta: Porta, login: string, id: string) {
  if (!UUID.test(id)) return recusar(400, "Reunião inválida.");
  const prova = await provaDoServidor(porta.google!.segredo);
  const r = objeto(await porta.rpc("google_reuniao", { p_reuniao: id }, login));
  if (!r) return responder({ enviada: false });
  const guardada = texto(
    await porta.rpc(
      "google_chave",
      { p_servidor: prova, p_email: r["responsavel"], p_empresa: r["empresa"] },
      login,
    ),
  );
  if (!guardada) return responder({ enviada: false });
  const chave = await acesso(porta, guardada);
  const anotar = (evento: string | null, link = "") =>
    porta.rpc(
      "google_evento_gravar",
      { p_reuniao: id, p_evento: evento, p_link: link, p_servidor: prova },
      login,
    );
  const antigo = texto(r["evento"]);
  if (r["cancelada"]) {
    if (!antigo) return responder({ enviada: false });
    const apagou = await agenda(porta, chave, "DELETE", `/${antigo}?sendUpdates=all`);
    if (apagou.status >= 300 && !sumiu(apagou.status)) throw new Error(`Google ${apagou.status}`);
    await anotar(null);
    return responder({ enviada: true });
  }
  const atual = antigo ? await agenda(porta, chave, "GET", `/${antigo}`) : null;
  const existe = !!atual && atual.status === 200 && atual.corpo?.["status"] !== "cancelled";
  // Quem já respondeu ao convite continua com a resposta.
  const antes = lista(atual?.corpo?.["attendees"]).map(objeto);
  const local = texto(r["local"]).trim();
  const evento = {
    summary: texto(r["titulo"]),
    description: [
      texto(r["observacao"]),
      "Reunião marcada pelo sistema: para mudar, altere por lá.",
    ]
      .filter(Boolean)
      .join("\n\n"),
    start: { dateTime: r["inicio"] },
    end: { dateTime: r["fim"] },
    location: local,
    attendees: lista(r["convidados"]).map(
      (email) => antes.find((a) => a?.["email"] === email) ?? { email },
    ),
    extendedProperties: { private: { rota: id } },
    ...(existe || local
      ? {}
      : {
          conferenceData: {
            createRequest: { requestId: id, conferenceSolutionKey: { type: "hangoutsMeet" } },
          },
        }),
  };
  const feito = existe
    ? await agenda(porta, chave, "PATCH", `/${antigo}?sendUpdates=all`, evento)
    : await agenda(porta, chave, "POST", "?conferenceDataVersion=1&sendUpdates=all", evento);
  const novo = texto(feito.corpo?.["id"]);
  if (feito.status >= 300 || !novo) throw new Error(`Google ${feito.status}`);
  const link = texto(feito.corpo?.["hangoutLink"]);
  await anotar(novo, link);
  return responder({ enviada: true, link });
}

interface DoGoogle {
  id: string;
  titulo: string;
  inicio: string;
  fim: string;
  diaInteiro: boolean;
  link: string;
}
/** Os eventos da janela, sem os cancelados. */
async function eventos(porta: Porta, chave: string, de: string, ate: string) {
  const q = new URLSearchParams({
    timeMin: de,
    timeMax: ate,
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "250",
  });
  const r = await agenda(porta, chave, "GET", `?${q}`);
  if (r.status !== 200) throw new Error(`Google ${r.status}`);
  return lista(r.corpo?.["items"])
    .map(objeto)
    .filter((e): e is Objeto => !!e && e["status"] !== "cancelled");
}
const quando = (v: unknown) => {
  const o = objeto(v);
  // Dia inteiro vem só com a data: meio-dia de Brasília cai no dia certo em qualquer tela.
  return texto(o?.["dateTime"]) || (texto(o?.["date"]) && `${texto(o?.["date"])}T12:00:00-03:00`);
};

/** Os compromissos do Google da própria pessoa. Os que a reunião do sistema criou ficam de fora. */
async function espelho(porta: Porta, login: string, pedido: Objeto) {
  const [de, ate] = [texto(pedido["de"]), texto(pedido["ate"])];
  if (Number.isNaN(Date.parse(de)) || Number.isNaN(Date.parse(ate)))
    return recusar(400, "Período inválido.");
  const prova = await provaDoServidor(porta.google!.segredo);
  const guardada = texto(await porta.rpc("google_chave", { p_servidor: prova }, login));
  if (!guardada) return responder({ eventos: [] });
  let chave: string;
  try {
    chave = await acesso(porta, guardada);
  } catch (e) {
    if (!(e instanceof Caiu)) throw e;
    await porta.rpc("google_desligar", {}, login);
    return responder({ eventos: [], caiu: true });
  }
  const vistos: DoGoogle[] = (await eventos(porta, chave, de, ate))
    .filter((e) => !objeto(objeto(e["extendedProperties"])?.["private"])?.["rota"])
    .map((e) => ({
      id: texto(e["id"]),
      titulo: texto(e["summary"]) || "(sem título)",
      inicio: quando(e["start"]),
      fim: quando(e["end"]),
      diaInteiro: !texto(objeto(e["start"])?.["dateTime"]),
      link: texto(e["hangoutLink"]) || texto(e["htmlLink"]),
    }))
    .filter((e) => e.id && e.inicio);
  return responder({ eventos: vistos });
}

/** Quem está livre ou ocupado no horário, entre os colegas que ligaram a conta. Não devolve o assunto. */
async function ocupados(porta: Porta, login: string, pedido: Objeto) {
  const [inicio, fim, empresa] = ["inicio", "fim", "empresa"].map((c) => texto(pedido[c]));
  const emails = lista(pedido["emails"]).map(texto).filter(Boolean).slice(0, 20);
  if (Number.isNaN(Date.parse(inicio!)) || Number.isNaN(Date.parse(fim!)) || !empresa)
    return recusar(400, "Horário inválido.");
  const prova = await provaDoServidor(porta.google!.segredo);
  const pares = await Promise.all(
    emails.map(async (email) => {
      try {
        const guardada = texto(
          await porta.rpc(
            "google_chave",
            { p_servidor: prova, p_email: email, p_empresa: empresa },
            login,
          ),
        );
        if (!guardada) return null;
        const doDia = await eventos(porta, await acesso(porta, guardada), inicio!, fim!);
        return [email, doDia.some((e) => e["transparency"] !== "transparent")] as const;
      } catch {
        // Um colega com a ligação caída não impede ver os outros.
        return null;
      }
    }),
  );
  return responder({ ocupados: Object.fromEntries(pares.filter((p) => p !== null)) });
}

async function desligar(porta: Porta, login: string) {
  const g = porta.google;
  const guardada = g
    ? texto(
        await porta.rpc("google_chave", { p_servidor: await provaDoServidor(g.segredo) }, login),
      )
    : "";
  // Avisar o Google é cortesia: se falhar, a conta sai do sistema do mesmo jeito.
  if (guardada)
    await porta
      .buscar(`https://oauth2.googleapis.com/revoke?${new URLSearchParams({ token: guardada })}`, {
        method: "POST",
      })
      .catch(() => null);
  await porta.rpc("google_desligar", {}, login);
  return responder({ conta: null });
}

/** A volta do Google: devolve a pessoa ao site, que conclui a ligação com o login dela. */
async function volta(porta: Porta, url: URL) {
  const g = porta.google;
  const estado = url.searchParams.get("state") ?? "";
  const lido = g && (await abrir(porta, g.segredo, estado).catch(() => null));
  if (!lido)
    return new Response("Este pedido de ligação venceu. Volte ao sistema e tente de novo.", {
      status: 400,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  const codigo = url.searchParams.get("code");
  // No "#": o código não vai para o servidor do site nem para o histórico de acessos.
  const q = codigo
    ? new URLSearchParams({ google_codigo: codigo, google_estado: estado })
    : new URLSearchParams({ google_erro: "1" });
  return new Response(null, { status: 302, headers: { location: `${lido.v.split("#")[0]}#${q}` } });
}

export async function atender(porta: Porta, pedido: Request): Promise<Response> {
  if (pedido.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  try {
    const url = new URL(pedido.url);
    if (pedido.method === "GET") return await volta(porta, url);
    if (pedido.method !== "POST") return recusar(405, "Pedido não aceito.");
    const login = /^Bearer (.+)$/.exec(pedido.headers.get("authorization") ?? "")?.[1];
    if (!login) return recusar(401, "Entre de novo para continuar.");
    const corpo = objeto(await pedido.json().catch(() => null)) ?? {};
    const acao = texto(corpo["acao"]);
    if (acao === "desligar") return await desligar(porta, login);
    const conta = texto(await porta.rpc("minha_conta_google", {}, login)) || null;
    const g = porta.google;
    if (acao === "estado") return responder({ configurado: !!g, conta });
    if (!g) return recusar(404, "O Google Agenda ainda não está configurado.");
    if (acao === "ligar") {
      const voltar = texto(corpo["voltar"]);
      if (!URL.canParse(voltar) || !porta.origens.test(new URL(voltar).origin))
        return recusar(400, "Este site não pode ligar o Google Agenda.");
      const q = new URLSearchParams({
        client_id: g.cliente,
        redirect_uri: porta.retorno,
        response_type: "code",
        scope: `openid email ${ESCOPO}`,
        access_type: "offline",
        // Sem isto o Google só devolve a chave guardável na primeira vez.
        prompt: "consent",
        state: await lacrar(porta, g.segredo, texto(miolo(login)?.["sub"]), voltar),
      });
      return responder({ endereco: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
    }
    if (acao === "concluir") return await concluir(porta, login, corpo);
    if (acao === "enviar") return await enviar(porta, login, texto(corpo["reuniao"]));
    if (acao === "espelho") return await espelho(porta, login, corpo);
    if (acao === "ocupados") return await ocupados(porta, login, corpo);
    return recusar(400, "Pedido não aceito.");
  } catch (e) {
    if (e instanceof Recusa) return recusar(400, e.message);
    if (e instanceof Caiu)
      return recusar(409, "A ligação com o Google caiu. É preciso ligar a conta de novo.");
    porta.registrar(`google-agenda: ${e instanceof Error ? e.message : "falha"}`);
    return recusar(502, "O Google não respondeu. Tente de novo.");
  }
}
