import { describe, expect, it } from "vitest";

import { atender, provaDoServidor, type Porta } from "../porta";

const BASE = "https://x.supabase.co/functions/v1/google-agenda";
const SITE = "https://rota-teste.vercel.app/compromissos";
const REUNIAO = "11111111-2222-3333-4444-555555555555";
const jwt = (miolo: object) => `x.${btoa(JSON.stringify(miolo))}.y`;
const ANA = jwt({ sub: "ana" });
const BIA = jwt({ sub: "bia" });

interface Chamada {
  url: string;
  metodo: string;
  corpo: string;
}
function montar(
  banco: Record<string, (args: Record<string, unknown>) => unknown>,
  google: (c: Chamada) => [number, unknown],
  configurado = true,
) {
  const rpcs: [string, Record<string, unknown>][] = [];
  const chamadas: Chamada[] = [];
  const porta: Porta = {
    rpc: async (nome, args) => {
      rpcs.push([nome, args]);
      return banco[nome]?.(args) ?? null;
    },
    google: configurado ? { cliente: "cli", segredo: "seg" } : null,
    retorno: BASE,
    origens: /^https:\/\/rota-teste\.vercel\.app$/,
    buscar: async (url, opcoes) => {
      const c = { url, metodo: opcoes?.method ?? "GET", corpo: String(opcoes?.body ?? "") };
      chamadas.push(c);
      const [status, corpo] = google(c);
      return Response.json(corpo, { status });
    },
    registrar: () => undefined,
    agora: () => 1_000_000_000_000,
  };
  const pedir = async (corpo: object, login = ANA) => {
    const r = await atender(
      porta,
      new Request(BASE, {
        method: "POST",
        headers: { authorization: `Bearer ${login}` },
        body: JSON.stringify(corpo),
      }),
    );
    return { status: r.status, corpo: (await r.json()) as Record<string, unknown> };
  };
  return { porta, pedir, rpcs, chamadas };
}

const troca = (c: Chamada): [number, unknown] | null =>
  c.url.includes("oauth2.googleapis.com/token") ? [200, { access_token: "curta" }] : null;

describe("ligar a conta", () => {
  const autorizacao = {
    refresh_token: "guardavel-bem-comprida",
    scope: "openid https://www.googleapis.com/auth/calendar.events",
    id_token: jwt({ email: "Ana@Gmail.com" }),
  };

  it("vai ao Google, volta ao site e guarda a chave com a prova do serviço", async () => {
    const t = montar({}, () => [200, autorizacao]);
    const { corpo } = await t.pedir({ acao: "ligar", voltar: SITE });
    const ida = new URL(String(corpo["endereco"]));
    expect(ida.origin + ida.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(ida.searchParams.get("redirect_uri")).toBe(BASE);
    expect(ida.searchParams.get("access_type")).toBe("offline");
    const estado = ida.searchParams.get("state")!;

    const volta = await atender(
      t.porta,
      new Request(`${BASE}?code=abc&state=${encodeURIComponent(estado)}`),
    );
    expect(volta.status).toBe(302);
    const destino = new URL(volta.headers.get("location")!);
    expect(destino.origin + destino.pathname).toBe(SITE);
    const q = new URLSearchParams(destino.hash.slice(1));
    expect(q.get("google_codigo")).toBe("abc");

    // Outra pessoa não conclui com o pedido da Ana.
    const alheio = await t.pedir({ acao: "concluir", codigo: "abc", estado }, BIA);
    expect(alheio.status).toBe(400);

    const fim = await t.pedir({ acao: "concluir", codigo: "abc", estado: q.get("google_estado") });
    expect(fim.corpo).toEqual({ conta: "ana@gmail.com" });
    expect(t.rpcs.at(-1)).toEqual([
      "google_ligar",
      {
        p_token: "guardavel-bem-comprida",
        p_google_email: "Ana@Gmail.com",
        p_servidor: await provaDoServidor("seg"),
      },
    ]);
  });

  it("recusa site desconhecido, pedido adulterado e agenda desmarcada", async () => {
    const t = montar({}, () => [200, { ...autorizacao, scope: "openid" }]);
    expect((await t.pedir({ acao: "ligar", voltar: "https://mal.example/x" })).status).toBe(400);
    const { corpo } = await t.pedir({ acao: "ligar", voltar: SITE });
    const estado = new URL(String(corpo["endereco"])).searchParams.get("state")!;
    const adulterado = await atender(t.porta, new Request(`${BASE}?code=abc&state=${estado}0`));
    expect(adulterado.status).toBe(400);
    const sem = await t.pedir({ acao: "concluir", codigo: "abc", estado });
    expect(sem.corpo["mensagem"]).toMatch(/permissão da agenda/);
    expect(t.rpcs.some(([nome]) => nome === "google_ligar")).toBe(false);
  });

  it("sem o projeto do Google nos segredos, só responde o estado", async () => {
    const t = montar({}, () => [500, null], false);
    expect((await t.pedir({ acao: "estado" })).corpo).toEqual({ configurado: false, conta: null });
    expect((await t.pedir({ acao: "ligar", voltar: SITE })).status).toBe(404);
  });
});

describe("enviar a reunião", () => {
  const reuniao = {
    id: REUNIAO,
    empresa: "t-a",
    titulo: "Diagnóstico",
    inicio: "2027-01-05T14:00:00-03:00",
    fim: "2027-01-05T15:00:00-03:00",
    responsavel: "ana@t.example",
    local: null,
    observacao: "Levar a proposta",
    cancelada: false,
    evento: null,
    convidados: ["bia@t.example", "cliente@fora.example"],
  };

  it("cria o evento com Meet e convidados no Google do responsável e anota no banco", async () => {
    const t = montar(
      { google_reuniao: () => reuniao, google_chave: () => "guardada" },
      (c) => troca(c) ?? [200, { id: "ev1", hangoutLink: "https://meet.google.com/abc-defg-hij" }],
    );
    const r = await t.pedir({ acao: "enviar", reuniao: REUNIAO }, BIA);
    expect(r.corpo).toEqual({ enviada: true, link: "https://meet.google.com/abc-defg-hij" });
    const criou = t.chamadas.at(-1)!;
    expect(criou.metodo).toBe("POST");
    expect(criou.url).toContain("conferenceDataVersion=1&sendUpdates=all");
    const evento = JSON.parse(criou.corpo);
    expect(evento.summary).toBe("Diagnóstico");
    expect(evento.attendees).toEqual([
      { email: "bia@t.example" },
      { email: "cliente@fora.example" },
    ]);
    expect(evento.conferenceData.createRequest.conferenceSolutionKey.type).toBe("hangoutsMeet");
    expect(evento.extendedProperties.private.rota).toBe(REUNIAO);
    expect(t.rpcs.find(([n]) => n === "google_chave")![1]).toMatchObject({
      p_email: "ana@t.example",
      p_empresa: "t-a",
    });
    expect(t.rpcs.at(-1)).toEqual([
      "google_evento_gravar",
      {
        p_reuniao: REUNIAO,
        p_evento: "ev1",
        p_link: "https://meet.google.com/abc-defg-hij",
        p_servidor: await provaDoServidor("seg"),
      },
    ]);
  });

  it("atualiza o evento que já existe, guardando a resposta de quem já respondeu", async () => {
    const t = montar(
      { google_reuniao: () => ({ ...reuniao, evento: "ev1" }), google_chave: () => "guardada" },
      (c) =>
        troca(c) ??
        (c.metodo === "GET"
          ? [
              200,
              { id: "ev1", attendees: [{ email: "bia@t.example", responseStatus: "accepted" }] },
            ]
          : [200, { id: "ev1" }]),
    );
    await t.pedir({ acao: "enviar", reuniao: REUNIAO });
    const mudou = t.chamadas.at(-1)!;
    expect(mudou.metodo).toBe("PATCH");
    const evento = JSON.parse(mudou.corpo);
    expect(evento.attendees[0]).toEqual({ email: "bia@t.example", responseStatus: "accepted" });
    expect(evento.conferenceData).toBeUndefined();
  });

  it("reunião cancelada apaga o evento; sem conta ligada não faz nada", async () => {
    const t = montar(
      {
        google_reuniao: () => ({ ...reuniao, evento: "ev1", cancelada: true }),
        google_chave: () => "guardada",
      },
      (c) => troca(c) ?? [410, null],
    );
    expect((await t.pedir({ acao: "enviar", reuniao: REUNIAO })).corpo).toEqual({ enviada: true });
    expect(t.chamadas.at(-1)!.metodo).toBe("DELETE");
    expect(t.rpcs.at(-1)![1]).toMatchObject({ p_evento: null });

    const sem = montar({ google_reuniao: () => reuniao }, () => [500, null]);
    expect((await sem.pedir({ acao: "enviar", reuniao: REUNIAO })).corpo).toEqual({
      enviada: false,
    });
    expect(sem.chamadas).toHaveLength(0);
  });

  it("ligação caída vira um aviso para ligar de novo", async () => {
    const t = montar({ google_reuniao: () => reuniao, google_chave: () => "guardada" }, () => [
      400,
      { error: "invalid_grant" },
    ]);
    const r = await t.pedir({ acao: "enviar", reuniao: REUNIAO });
    expect(r.status).toBe(409);
    expect(r.corpo["mensagem"]).toMatch(/ligar a conta de novo/);
  });
});

describe("espelho e livre/ocupado", () => {
  const itens = [
    { id: "a", summary: "Dentista", start: { dateTime: "2027-01-05T09:00:00-03:00" }, end: {} },
    {
      id: "b",
      start: { date: "2027-01-06" },
      end: { date: "2027-01-07" },
      htmlLink: "https://g/b",
    },
    {
      id: "c",
      summary: "Da ROTA",
      start: { dateTime: "x" },
      extendedProperties: { private: { rota: "1" } },
    },
    { id: "d", summary: "Cancelado", status: "cancelled", start: { dateTime: "x" } },
  ];
  const janela = { de: "2027-01-04T00:00:00-03:00", ate: "2027-01-11T00:00:00-03:00" };

  it("mostra os compromissos do Google, sem os que a reunião do sistema criou", async () => {
    const t = montar(
      { google_chave: () => "guardada" },
      (c) => troca(c) ?? [200, { items: itens }],
    );
    const { corpo } = await t.pedir({ acao: "espelho", ...janela });
    expect(corpo["eventos"]).toEqual([
      {
        id: "a",
        titulo: "Dentista",
        inicio: "2027-01-05T09:00:00-03:00",
        fim: "",
        diaInteiro: false,
        link: "",
      },
      {
        id: "b",
        titulo: "(sem título)",
        inicio: "2027-01-06T12:00:00-03:00",
        fim: "2027-01-07T12:00:00-03:00",
        diaInteiro: true,
        link: "https://g/b",
      },
    ]);
  });

  it("ligação caída desliga a conta e avisa a tela", async () => {
    const t = montar({ google_chave: () => "guardada" }, () => [400, { error: "invalid_grant" }]);
    expect((await t.pedir({ acao: "espelho", ...janela })).corpo).toEqual({
      eventos: [],
      caiu: true,
    });
    expect(t.rpcs.at(-1)![0]).toBe("google_desligar");
  });

  it("diz quem está ocupado só entre quem ligou a conta, sem o assunto", async () => {
    const t = montar(
      { google_chave: (a) => (a["p_email"] === "sem@t.example" ? null : "guardada") },
      (c) => troca(c) ?? [200, { items: [{ id: "a", summary: "Segredo", start: {} }] }],
    );
    const { corpo } = await t.pedir({
      acao: "ocupados",
      empresa: "t-a",
      emails: ["bia@t.example", "sem@t.example"],
      inicio: janela.de,
      fim: janela.ate,
    });
    expect(corpo).toEqual({ ocupados: { "bia@t.example": true } });
  });
});
