import { describe, expect, it } from "vitest";

import {
  atrasadosAntesDe,
  conflitos,
  diasDaSemana,
  erroDaReuniao,
  linkDoLocal,
  montarAgenda,
  type Reuniao,
} from "@/modulos/crm/regras/agenda";

const AGORA = new Date("2026-12-30T12:00:00-03:00");
const sp = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`).toISOString();
const reuniao = (id: string, inicio: string, fim: string, extra: Partial<Reuniao> = {}) => ({
  id,
  titulo: id,
  contato_id: null,
  contato: null,
  inicio,
  fim,
  responsavel: "ana@exemplo.com",
  local: null,
  observacao: null,
  realizada_em: null,
  ...extra,
});
const tarefa = (id: string, vence_em: string | null, feita_em: string | null = null) => ({
  id,
  titulo: id,
  vence_em,
  responsavel: "ana@exemplo.com",
  feita_em,
  contato_id: null,
  contato: null,
});
const negocio = (id: string, proximo_contato: string | null, situacao = "aberto") => ({
  id,
  titulo: id,
  situacao,
  proximo_contato,
  responsavel: null,
  contato_id: "c",
  contato: { nome: "Escola Demo" },
});

describe("agenda comercial", () => {
  const itens = montarAgenda(
    [reuniao("passada", sp("2026-12-29", "09:00"), sp("2026-12-29", "10:00"))],
    [
      tarefa("velha", sp("2026-12-24", "09:00")),
      tarefa("feita", sp("2026-12-24", "10:00"), sp("2026-12-24", "11:00")),
      tarefa("sem-data", null),
      tarefa("tarde-da-noite", sp("2026-12-31", "23:30")),
    ],
    [
      negocio("retorno", sp("2026-12-30", "08:00")),
      negocio("vendido", sp("2026-12-30", "08:00"), "ganho"),
    ],
    AGORA,
  );

  it("junta as três fontes em ordem e deixa de fora o que não tem data ou já fechou", () => {
    expect(itens.map((i) => i.id)).toEqual([
      "velha",
      "feita",
      "passada",
      "retorno",
      "tarde-da-noite",
    ]);
  });
  it("atraso é tarefa ou contato em aberto; reunião que passou não", () => {
    expect(itens.filter((i) => i.atrasado).map((i) => i.id)).toEqual(["velha", "retorno"]);
  });
  it("põe cada item no dia de São Paulo, de segunda a domingo", () => {
    const dias = diasDaSemana(itens, "2026-12-28");
    expect(dias.map((d) => d.dia)).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
    expect(dias[3]!.itens.map((i) => i.id)).toEqual(["tarde-da-noite"]);
  });
  it("separa os atrasados de semanas anteriores", () => {
    expect(atrasadosAntesDe(itens, "2026-12-28").map((i) => i.id)).toEqual(["velha"]);
  });
  it("aponta reunião da mesma pessoa que se cruza, e só ela", () => {
    const marcadas = montarAgenda(
      [
        reuniao("cruza", sp("2026-12-30", "14:30"), sp("2026-12-30", "15:30")),
        reuniao("encosta", sp("2026-12-30", "15:00"), sp("2026-12-30", "16:00")),
        reuniao("outra", sp("2026-12-30", "14:00"), sp("2026-12-30", "15:00"), {
          responsavel: "bia@exemplo.com",
        }),
        reuniao("propria", sp("2026-12-30", "14:00"), sp("2026-12-30", "15:00")),
      ],
      [],
      [],
      AGORA,
    );
    const nova = {
      id: "propria",
      inicio: sp("2026-12-30", "14:00"),
      fim: sp("2026-12-30", "15:00"),
      responsavel: "ana@exemplo.com",
    };
    expect(conflitos(marcadas, nova).map((r) => r.id)).toEqual(["cruza"]);
  });
  it("não deixa salvar reunião sem título, sem horário ou que acaba antes de começar", () => {
    const [inicio, fim] = [sp("2026-12-30", "14:00"), sp("2026-12-30", "15:00")];
    expect(erroDaReuniao({ titulo: "Diagnóstico", inicio, fim })).toBeNull();
    expect(erroDaReuniao({ titulo: " ", inicio, fim })).toBeTruthy();
    expect(erroDaReuniao({ titulo: "x", inicio, fim: null })).toBeTruthy();
    expect(erroDaReuniao({ titulo: "x", inicio, fim: inicio })).toBeTruthy();
  });
  it("só vira link o que começa com https", () => {
    expect(linkDoLocal(" https://meet.google.com/abc ")).toBe("https://meet.google.com/abc");
    expect(linkDoLocal("javascript:alert(1)")).toBeNull();
    expect(linkDoLocal("Rua das Flores, 10")).toBeNull();
  });
});
