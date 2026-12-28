import { describe, expect, it } from "vitest";

import { foraDaJanela, noFiltro, sugestoes } from "@/modulos/crm/regras/conversas";

const respostas = [
  { id: "1", titulo: "Boas-vindas", texto: "Olá! Como posso ajudar?" },
  { id: "2", titulo: "Horário", texto: "Das 8h às 18h." },
];
const AGORA = Date.parse("2026-12-28T15:00:00Z");
const ha = (horas: number) => new Date(AGORA - horas * 3_600_000).toISOString();

describe("respostas rápidas", () => {
  it("só aparecem quando o texto começa com a barra", () => {
    expect(sugestoes("oi", respostas)).toEqual([]);
    expect(sugestoes("a/b", respostas)).toEqual([]);
    expect(sugestoes("/", respostas)).toHaveLength(2);
  });
  it("procuram no título e no texto, sem ligar para acento", () => {
    expect(sugestoes("/horario", respostas).map((r) => r.id)).toEqual(["2"]);
    expect(sugestoes("/AJUDAR", respostas).map((r) => r.id)).toEqual(["1"]);
    expect(sugestoes("/nada disso", respostas)).toEqual([]);
  });
});

describe("janela de 24 horas", () => {
  it("só vale no WhatsApp oficial", () => {
    expect(foraDaJanela("whatsapp_qr", [], AGORA)).toBe(false);
    expect(foraDaJanela(undefined, [], AGORA)).toBe(false);
  });
  it("conta da última mensagem do cliente, não da nossa", () => {
    const m = [
      { direcao: "entrada", criado_em: ha(30) },
      { direcao: "saida", criado_em: ha(1) },
    ];
    expect(foraDaJanela("whatsapp_oficial", m, AGORA)).toBe(true);
    expect(
      foraDaJanela("whatsapp_oficial", [...m, { direcao: "entrada", criado_em: ha(23) }], AGORA),
    ).toBe(false);
  });
  it("quem nunca escreveu está fora da janela", () => {
    expect(foraDaJanela("whatsapp_oficial", [{ direcao: "saida", criado_em: ha(1) }], AGORA)).toBe(
      true,
    );
  });
});

describe("filtros do Inbox", () => {
  const c = (atendente: string | null, situacao: string, nao_lidas = 0) => ({
    atendente,
    situacao,
    nao_lidas,
  });
  it("sem atendente não traz conversa encerrada", () => {
    expect(noFiltro("sem_atendente", c(null, "pendente"), "eu@x")).toBe(true);
    expect(noFiltro("sem_atendente", c(null, "encerrada"), "eu@x")).toBe(false);
    expect(noFiltro("sem_atendente", c("eu@x", "aberta"), "eu@x")).toBe(false);
  });
  it("encerradas, minhas, não lidas e todas", () => {
    expect(noFiltro("encerradas", c("eu@x", "encerrada"), "eu@x")).toBe(true);
    expect(noFiltro("encerradas", c("eu@x", "aberta"), "eu@x")).toBe(false);
    expect(noFiltro("minhas", c("outra@x", "aberta"), "eu@x")).toBe(false);
    expect(noFiltro("nao_lidas", c(null, "aberta", 2), "eu@x")).toBe(true);
    expect(noFiltro("todas", c(null, "encerrada"), "eu@x")).toBe(true);
  });
});
