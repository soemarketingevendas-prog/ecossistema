import { createHmac } from "node:crypto";

import { expect, it } from "vitest";

import { atender, provaDoServidor, type Porta } from "../porta.ts";
import { deGoogle, deMeta, deOutra } from "../traducao.ts";

const ENTRADA = "11111111-1111-4111-8111-111111111111";
const BASE = "https://x.supabase.co/functions/v1/captacao";
const META = { app: "999", segredo: "segredo-do-app", senhaDoAviso: "senha-do-aviso" };

/** Um banco e uma Meta de mentira, que anotam o que receberam. */
function montar(
  opcoes: { meta?: boolean; banco?: (nome: string, args: Record<string, unknown>) => unknown } = {},
) {
  const chamadas: { nome: string; args: Record<string, unknown>; login?: string | undefined }[] =
    [];
  const idas: { url: string; opcoes?: RequestInit | undefined }[] = [];
  const diario: string[] = [];
  const porta: Porta = {
    rpc: async (nome, args, login) => {
      chamadas.push({ nome, args, login });
      return opcoes.banco ? opcoes.banco(nome, args) : "ok";
    },
    meta: opcoes.meta === false ? null : META,
    buscar: async (url, o) => {
      idas.push({ url, opcoes: o });
      const caminho = new URL(url).pathname;
      if (caminho.endsWith("/oauth/access_token"))
        return Response.json({
          access_token: url.includes("fb_exchange_token") ? "longa" : "curta",
        });
      if (caminho.endsWith("/me/accounts"))
        return Response.json({
          data: [{ id: "1234567890", name: "Página A", access_token: "tk-pagina" }],
        });
      if (caminho.endsWith("/leadgen_forms"))
        return Response.json({
          data: [
            { id: "5550001", name: "Formulário 1", status: "ACTIVE" },
            { id: "5550002", name: "Antigo", status: "ARCHIVED" },
          ],
        });
      if (caminho.endsWith("/subscribed_apps")) return Response.json({ success: true });
      if (caminho.endsWith("/7770001"))
        return Response.json({
          id: "7770001",
          form_id: "5550001",
          campaign_name: "Campanha X",
          adset_name: "Conjunto Y",
          ad_name: "Anúncio Z",
          platform: "ig",
          field_data: [
            { name: "full_name", values: ["Maria Teste"] },
            { name: "phone_number", values: ["+5500988880001"] },
            { name: "email", values: ["maria@x.co"] },
            { name: "tamanho_da_equipe", values: ["só_eu"] },
          ],
        });
      return Response.json({ error: {} }, { status: 400 });
    },
    registrar: (t) => diario.push(t),
  };
  return { porta, chamadas, idas, diario };
}
const post = (caminho: string, corpo: unknown, cabecalhos: Record<string, string> = {}) =>
  new Request(`${BASE}${caminho}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...cabecalhos },
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });

const DO_GOOGLE = {
  lead_id: "g-1",
  google_key: "chave-g",
  form_id: 42,
  campaign_id: 77,
  gcl_id: "clique",
  is_test: false,
  user_column_data: [
    { column_id: "FIRST_NAME", string_value: "Maria" },
    { column_id: "LAST_NAME", string_value: "Teste" },
    { column_id: "PHONE_NUMBER", string_value: "+5500988880001" },
    { column_id: "EMAIL", string_value: "maria@x.co" },
    { column_id: "CITY", string_value: "Natal" },
    { column_id: "CUSTOM_1", column_name: "Tamanho da equipe", string_value: "Só eu" },
    { column_id: "POSTAL_CODE", string_value: "" },
  ],
};

it("traduz o lead do Google, juntando nome e sobrenome", () => {
  expect(deGoogle(DO_GOOGLE)).toEqual({
    teste: false,
    externo: "g-1",
    nome: "Maria Teste",
    telefone: "+5500988880001",
    email: "maria@x.co",
    cidade: "Natal",
    respostas: [{ pergunta: "Tamanho da equipe", resposta: "Só eu" }],
    origem: { gclid: "clique", utm_campaign: "77", formulario: "42" },
  });
  expect(deGoogle({ is_test: true, user_column_data: "lixo" }).teste).toBe(true);
});

it("reconhece o lead de teste da Meta", () => {
  const lead = deMeta({
    id: "1",
    field_data: [
      { name: "full_name", values: ["<test lead: dummy data for full_name>"] },
      { name: "interesses", values: ["a", "b"] },
    ],
  });
  expect(lead.teste).toBe(true);
  expect(lead.respostas).toEqual([{ pergunta: "interesses", resposta: "a, b" }]);
});

it("traduz uma lista simples de campos de outra plataforma", () => {
  expect(
    deOutra({
      id: 9,
      Nome: "João",
      WhatsApp: "(00) 98888-0002",
      "E-mail": "j@x.co",
      Cidade: "Recife",
      campaign_name: "Camp TikTok",
      "Qual o seu orçamento?": "Até 1.000",
      vazio: "",
      objeto: { a: 1 },
    }),
  ).toEqual({
    teste: false,
    externo: "9",
    nome: "João",
    telefone: "(00) 98888-0002",
    email: "j@x.co",
    cidade: "Recife",
    respostas: [{ pergunta: "Qual o seu orçamento?", resposta: "Até 1.000" }],
    origem: { utm_campaign: "Camp TikTok" },
  });
  expect(deOutra({ teste: "true" }).teste).toBe(true);
});

it("entrega o lead do Google com a chave que veio no corpo", async () => {
  const { porta, chamadas } = montar();
  const r = await atender(porta, post(`/google/${ENTRADA}`, DO_GOOGLE));
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ situacao: "ok" });
  expect(chamadas).toHaveLength(1);
  expect(chamadas[0]).toMatchObject({
    nome: "receber_lead",
    args: { p_entrada: ENTRADA, p_chave: "chave-g", p: { nome: "Maria Teste", externo: "g-1" } },
    login: undefined,
  });
});

it("recusa chave errada e avisa a plataforma quando o banco falha", async () => {
  const negado = montar({ banco: () => "negado" });
  expect((await atender(negado.porta, post(`/google/${ENTRADA}`, DO_GOOGLE))).status).toBe(403);
  const caiu = montar({
    banco: () => {
      throw new Error("Banco");
    },
  });
  const r = await atender(caiu.porta, post(`/google/${ENTRADA}`, DO_GOOGLE));
  expect(r.status).toBe(503);
  expect(caiu.diario.join()).not.toContain(ENTRADA);
  // Lead que o banco não aceitou não volta a ser enviado.
  const erro = montar({ banco: () => "erro" });
  expect((await atender(erro.porta, post(`/google/${ENTRADA}`, DO_GOOGLE))).status).toBe(200);
});

it("aceita outra plataforma com a chave no endereço, em JSON ou formulário", async () => {
  const { porta, chamadas } = montar();
  await atender(
    porta,
    post(`/outra/${ENTRADA}?chave=chave-o`, { nome: "João", telefone: "1", chave: "x" }),
  );
  const r = await atender(
    porta,
    new Request(`${BASE}/outra/${ENTRADA}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", "x-chave": "chave-o" },
      body: "nome=Ana&phone=%2B5500988880003",
    }),
  );
  expect(r.status).toBe(200);
  expect(chamadas.map((c) => c.args["p_chave"])).toEqual(["chave-o", "chave-o"]);
  expect(chamadas[0]?.args["p"]).toMatchObject({ nome: "João", respostas: [] });
  expect(chamadas[1]?.args["p"]).toMatchObject({ nome: "Ana", telefone: "+5500988880003" });
});

it("não aceita corpo que não é uma lista de campos nem endereço desconhecido", async () => {
  const { porta, chamadas } = montar();
  expect((await atender(porta, post(`/outra/${ENTRADA}?chave=a`, "[1]"))).status).toBe(400);
  expect((await atender(porta, post(`/google/${ENTRADA}`, "x"))).status).toBe(400);
  expect((await atender(porta, post("/google/nao-e-id", {}))).status).toBe(404);
  expect((await atender(porta, new Request(`${BASE}/google/${ENTRADA}`))).status).toBe(404);
  expect(chamadas).toHaveLength(0);
});

it("confirma o endereço para a Meta só com a senha certa", async () => {
  const { porta } = montar();
  const certo = await atender(
    porta,
    new Request(
      `${BASE}/meta?hub.mode=subscribe&hub.verify_token=senha-do-aviso&hub.challenge=4242`,
    ),
  );
  expect([certo.status, await certo.text()]).toEqual([200, "4242"]);
  const errado = await atender(
    porta,
    new Request(`${BASE}/meta?hub.mode=subscribe&hub.verify_token=outra&hub.challenge=4242`),
  );
  expect(errado.status).toBe(403);
  expect((await atender(montar({ meta: false }).porta, new Request(`${BASE}/meta`))).status).toBe(
    404,
  );
});

const AVISO = JSON.stringify({
  object: "page",
  entry: [
    {
      id: "1234567890",
      changes: [
        { field: "feed", value: {} },
        {
          field: "leadgen",
          value: { leadgen_id: "7770001", page_id: "1234567890", form_id: "5550001" },
        },
      ],
    },
  ],
});
const assinar = (corpo: string, segredo = META.segredo) => ({
  "x-hub-signature-256": `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`,
});

it("busca o lead na Meta e entrega, só com a assinatura certa", async () => {
  const banco = (nome: string) =>
    nome === "entrada_meta" ? { id: ENTRADA, chave: "chave-m", token: "tk-pagina" } : "ok";
  const falso = montar({ banco });
  expect((await atender(falso.porta, post("/meta", AVISO, assinar(AVISO, "outro")))).status).toBe(
    401,
  );
  expect((await atender(falso.porta, post("/meta", AVISO))).status).toBe(401);
  expect(falso.chamadas).toHaveLength(0);

  const { porta, chamadas, idas } = montar({ banco });
  expect((await atender(porta, post("/meta", AVISO, assinar(AVISO)))).status).toBe(200);
  expect(chamadas[0]).toMatchObject({
    nome: "entrada_meta",
    args: {
      p_pagina: "1234567890",
      p_formulario: "5550001",
      p_servidor: await provaDoServidor(META.segredo),
    },
  });
  // A chave da página vai no cabeçalho, nunca no endereço.
  expect(idas[0]?.url).not.toContain("tk-pagina");
  expect(new Headers(idas[0]?.opcoes?.headers).get("authorization")).toBe("Bearer tk-pagina");
  expect(chamadas[1]).toMatchObject({
    nome: "receber_lead",
    args: {
      p_entrada: ENTRADA,
      p_chave: "chave-m",
      p: {
        teste: false,
        externo: "7770001",
        nome: "Maria Teste",
        telefone: "+5500988880001",
        respostas: [{ pergunta: "tamanho_da_equipe", resposta: "só_eu" }],
        origem: {
          utm_source: "ig",
          utm_campaign: "Campanha X",
          conjunto: "Conjunto Y",
          utm_content: "Anúncio Z",
        },
      },
    },
  });
});

it("ignora formulário da Meta que não está ligado e pede nova tentativa se a Meta falhar", async () => {
  const solto = montar({ banco: () => null });
  expect((await atender(solto.porta, post("/meta", AVISO, assinar(AVISO)))).status).toBe(200);
  expect(solto.chamadas.map((c) => c.nome)).toEqual(["entrada_meta"]);
  expect(solto.idas).toHaveLength(0);

  const outro = AVISO.replace("7770001", "7770009");
  const caiu = montar({
    banco: (nome) => (nome === "entrada_meta" ? { id: ENTRADA, chave: "c", token: "t" } : "ok"),
  });
  expect((await atender(caiu.porta, post("/meta", outro, assinar(outro)))).status).toBe(503);
  expect(caiu.chamadas.map((c) => c.nome)).toEqual(["entrada_meta"]);
});

it("lista as páginas e os formulários ativos depois do login na Meta", async () => {
  const { porta, idas } = montar();
  const app = await atender(porta, new Request(`${BASE}/meta/app`));
  expect(await app.json()).toMatchObject({ app: "999" });
  const r = await atender(
    porta,
    post("/meta/paginas", { codigo: "abc", volta: "https://rota.exemplo/x" }),
  );
  expect(await r.json()).toEqual({
    paginas: [
      {
        id: "1234567890",
        nome: "Página A",
        token: "tk-pagina",
        formularios: [{ id: "5550001", nome: "Formulário 1" }],
      },
    ],
  });
  expect(idas[0]?.url).toContain("code=abc");
  expect(
    (await atender(porta, post("/meta/paginas", { codigo: "abc", volta: "http://x" }))).status,
  ).toBe(400);
  expect(
    await (await atender(montar({ meta: false }).porta, new Request(`${BASE}/meta/app`))).json(),
  ).toMatchObject({
    app: null,
  });
});

it("liga a Meta com o login da pessoa e repassa a recusa do banco", async () => {
  const pedido = {
    campanha: ENTRADA,
    pagina: "1234567890",
    formulario: "5550001",
    nome: "Página A · Formulário 1",
    token: "tk-pagina",
  };
  const { porta, chamadas, idas } = montar({ banco: () => "id-novo" });
  expect((await atender(porta, post("/meta/ligar", pedido))).status).toBe(401);
  const r = await atender(
    porta,
    post("/meta/ligar", pedido, { authorization: "Bearer login-da-pessoa" }),
  );
  expect(await r.json()).toEqual({ id: "id-novo" });
  expect(idas[0]?.url).toContain("/1234567890/subscribed_apps?subscribed_fields=leadgen");
  expect(chamadas[0]).toMatchObject({
    nome: "ligar_meta",
    login: "login-da-pessoa",
    args: {
      p_campanha: ENTRADA,
      p_token: "tk-pagina",
      p_servidor: await provaDoServidor(META.segredo),
    },
  });
  const semPermissao = montar({
    banco: () => {
      throw new Error("Sem permissão");
    },
  });
  const recusa = await atender(
    semPermissao.porta,
    post("/meta/ligar", pedido, { authorization: "Bearer login-da-pessoa" }),
  );
  expect([recusa.status, await recusa.json()]).toEqual([422, { mensagem: "Sem permissão" }]);
});
