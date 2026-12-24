import { describe, expect, it } from "vitest";

import { agendaDoDia } from "@/lib/agenda";
import { fmtData } from "@/lib/formato";
import { ETAPAS_LEAD, etapasPermitidas } from "@/lib/rotulos";

describe("etapas do funil de alunos", () => {
  it("nunca oferece as etapas que só as funções do banco definem", () => {
    for (const atual of ETAPAS_LEAD) {
      const opcoes = etapasPermitidas(atual);
      expect(opcoes).not.toContain("aguardando_pagamento");
      expect(opcoes).not.toContain("pago");
      expect(opcoes).not.toContain("em_aulas");
    }
  });
});

describe("agenda do instrutor", () => {
  it("mostra só livre ou ocupado, no horário de São Paulo", () => {
    // 2026-12-28 é segunda-feira (dia 1). Ocupado das 09:00 às 10:00 em São Paulo.
    const faixas = agendaDoDia(
      "2026-12-28",
      [{ dia_semana: 1, inicio: "08:00:00", fim: "11:00:00" }],
      [{ inicio: "2026-12-28T12:00:00Z", fim: "2026-12-28T13:00:00Z" }],
    );
    expect(faixas.map((f) => f.livre)).toEqual([true, false, true]);
    expect(Object.keys(faixas[1] ?? {}).sort()).toEqual(["fim", "inicio", "livre"]);
  });

  it("não atende em dia sem horário cadastrado", () => {
    expect(agendaDoDia("2026-12-29", [{ dia_semana: 1, inicio: "08:00", fim: "11:00" }], [])).toEqual([]);
  });
});

describe("datas", () => {
  it("usa dd/mm/aaaa no fuso de São Paulo", () => {
    expect(fmtData("2026-12-24")).toBe("24/12/2026");
    expect(fmtData("2026-12-25T01:30:00Z")).toBe("24/12/2026");
  });
});
