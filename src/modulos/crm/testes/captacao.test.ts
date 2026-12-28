import {
  defaultStringifySearch,
  parseSearchWith,
  stringifySearchWith,
} from "@tanstack/react-router";
import { expect, it } from "vitest";

import {
  codigoParaColar,
  detalhesDaOrigem,
  enderecoDaEntrada,
  leadEParaMim,
  loginDaMeta,
  mover,
  origemDe,
  perguntasDe,
} from "@/modulos/crm/regras/captacao";
import { lerValor } from "@/router";

it("guarda o anúncio e não leva dado pessoal do endereço", () => {
  expect(
    origemDe(
      "https://portal.exemplo.com/f/abc?utm_source=ig&fbclid=x1&cpf=123",
      "https://www.instagram.com/p/1?quem=ana#topo",
    ),
  ).toEqual({
    utm_source: "ig",
    fbclid: "x1",
    pagina: "https://portal.exemplo.com/f/abc",
    referencia: "https://www.instagram.com/p/1",
  });
});

it("no formulário colado, vale a página do site e não a moldura", () => {
  const url =
    "https://portal.exemplo.com/f/abc?gclid=g1&pagina=https%3A%2F%2Fsite.com%2Foferta&referencia=https%3A%2F%2Fgoogle.com%2F";
  expect(origemDe(url, "https://site.com/oferta?cpf=1")).toEqual({
    gclid: "g1",
    pagina: "https://site.com/oferta",
    referencia: "https://google.com/",
  });
  expect(
    origemDe("https://portal.exemplo.com/f/abc", "https://portal.exemplo.com/x"),
  ).not.toHaveProperty("referencia");
});

it("não arredonda o número da campanha da Meta no endereço", () => {
  const busca = "?utm_campaign=120210000000000001&utm_term=1e5";
  const lido = parseSearchWith(lerValor)(busca);
  expect(lido).toEqual({ utm_campaign: "120210000000000001", utm_term: "1e5" });
  expect(stringifySearchWith(JSON.stringify, lerValor)(lido)).toBe(busca);
  // As outras telas continuam lendo e escrevendo como antes.
  const comum = { conversa: "abc", pagina: 2, aberto: true };
  expect(stringifySearchWith(JSON.stringify, lerValor)(comum)).toBe(defaultStringifySearch(comum));
});

it("campo apagado sai do formulário e a ordem escolhida fica", () => {
  const campos = [{ id: "p", nome: "Porte", tipo: "lista" as const, opcoes: ["Pequeno"] }];
  const escolhidas = [
    { campo: "p", obrigatoria: true },
    { campo: "apagado", obrigatoria: true },
    { campo: "cidade", obrigatoria: false },
  ];
  expect(perguntasDe(escolhidas, campos).map((p) => [p.nome, p.obrigatoria])).toEqual([
    ["Porte", true],
    ["Cidade", false],
  ]);
});

it("troca a ordem sem sair da lista", () => {
  expect(mover(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
  expect(mover(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  expect(mover(["a", "b"], 1, 1)).toEqual(["a", "b"]);
});

it("mostra a origem em palavras e esconde os códigos de clique", () => {
  expect(detalhesDaOrigem({ fbclid: "x", utm_source: "ig" })).toEqual([
    { nome: "Fonte", valor: "ig" },
  ]);
  expect(codigoParaColar("https://a.com", "c1")).toBe(
    '<script src="https://a.com/formulario.js" data-formulario="c1"></script>',
  );
});

it("monta o endereço que vai para a plataforma: no Google, sem a chave", () => {
  const e = { id: "e1", chave: "segredo" };
  expect(enderecoDaEntrada("https://s", { ...e, plataforma: "google" })).toBe(
    "https://s/google/e1",
  );
  expect(enderecoDaEntrada("https://s", { ...e, plataforma: "outra" })).toBe(
    "https://s/outra/e1?chave=segredo",
  );
});

it("avisa o responsável; sem responsável, só a gestão", () => {
  expect(leadEParaMim("eu@x.co", "eu@x.co", false)).toBe(true);
  expect(leadEParaMim("outro@x.co", "eu@x.co", true)).toBe(false);
  expect(leadEParaMim(null, "eu@x.co", true)).toBe(true);
  expect(leadEParaMim(null, "eu@x.co", false)).toBe(false);
});

it("pede à Meta só as páginas e os leads, e leva o estado para conferir na volta", () => {
  const url = new URL(loginDaMeta("999", "v24.0", "https://rota.exemplo/meta-volta.html", "abc"));
  expect(url.origin + url.pathname).toBe("https://www.facebook.com/v24.0/dialog/oauth");
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    client_id: "999",
    redirect_uri: "https://rota.exemplo/meta-volta.html",
    state: "abc",
  });
  expect(url.searchParams.get("scope")).toContain("leads_retrieval");
  expect(detalhesDaOrigem({ conjunto: "Conj", formulario: "F" })).toEqual([
    { nome: "Conjunto de anúncios", valor: "Conj" },
    { nome: "Formulário do anúncio", valor: "F" },
  ]);
});
