import { describe, expect, it } from "vitest";

import {
  espera,
  fmtEspera,
  foraDaJanela,
  noFiltro,
  sugestoes,
  totalDoQuadro,
} from "@/modulos/crm/regras/conversas";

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

describe("espera do cliente", () => {
  it("conta os minutos desde a primeira mensagem sem resposta", () => {
    expect(espera({ situacao: "aberta", esperando_desde: ha(0.5) }, AGORA)).toBe(30);
    expect(espera({ situacao: "pendente", esperando_desde: ha(0) }, AGORA)).toBe(0);
  });
  it("ninguém espera em conversa respondida ou encerrada", () => {
    expect(espera({ situacao: "aberta", esperando_desde: null }, AGORA)).toBeNull();
    expect(espera({ situacao: "aberta" }, AGORA)).toBeNull();
    expect(espera({ situacao: "encerrada", esperando_desde: ha(1) }, AGORA)).toBeNull();
  });
  it("relógio adiantado não dá espera negativa", () => {
    expect(espera({ situacao: "aberta", esperando_desde: ha(-1) }, AGORA)).toBe(0);
  });
  it("escreve o tempo em minutos, horas e dias", () => {
    expect(fmtEspera(0)).toBe("menos de 1 min");
    expect(fmtEspera(12)).toBe("12 min");
    expect(fmtEspera(125)).toBe("2 h 5 min");
    expect(fmtEspera(3000)).toBe("2 d");
  });
  it("soma o quadro", () => {
    const linhas = [
      { atendente: null, esperando: 2, acima: 1, em_atendimento: 0, encerradas_hoje: 0 },
      { atendente: "a@x.com", esperando: 1, acima: 0, em_atendimento: 3, encerradas_hoje: 4 },
    ];
    expect(totalDoQuadro(linhas, "esperando")).toBe(3);
    expect(totalDoQuadro(linhas, "encerradas_hoje")).toBe(4);
    expect(totalDoQuadro([], "acima")).toBe(0);
  });
});
