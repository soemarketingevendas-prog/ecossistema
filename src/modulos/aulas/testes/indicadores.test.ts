import { describe, expect, it } from "vitest";

import { fmtDuracao, indicadores, type Lead } from "@/modulos/aulas/regras/indicadores";

const AGORA = new Date("2026-12-24T15:00:00-03:00");
const lead = (id: string, criado: string, atendido: string | null, responsavel = "a"): Lead => ({
  id,
  criado_em: `2026-12-${criado}:00-03:00`,
  atendido_em: atendido && `2026-12-${atendido}:00-03:00`,
  responsavel,
  etapa: "Novo",
});
const LEADS = [
  lead("1", "24T10:00", "24T10:20"),
  lead("2", "23T23:30", "24T00:30", "b"),
  lead("3", "20T10:00", "20T14:00"),
  lead("4", "24T09:00", null),
  lead("5", "24T14:30", null),
];

describe("indicadores de vendas", () => {
  it("a conversão segue os leads do período e não passa de 100%", () => {
    const vendas = ["antigo1", "antigo2", "1"].map((negocio_id) => ({
      negocio_id,
      preco_total: 100,
    }));
    const r = indicadores(LEADS, vendas, 7, AGORA);
    expect(r.vendas).toBe(3);
    expect(r.recebido).toBe(300);
    expect(r.geral.conversao).toBe(20);
  });
  it("mede o primeiro atendimento e a meta de uma hora", () => {
    const { geral } = indicadores(LEADS, [], 7, AGORA);
    expect(geral.media).toBeCloseTo((20 + 60 + 240) / 3);
    // 1 e 2 dentro da meta; 3 fora; 4 estourou esperando; 5 ainda tem tempo.
    expect(geral.naMeta).toBe(50);
    expect(geral.esperando).toBe(2);
  });
  it("conta a chegada no dia de São Paulo, e por semana em período longo", () => {
    const { chegada } = indicadores(LEADS, [], 7, AGORA);
    expect(chegada.map((d) => d.total)).toEqual([0, 0, 1, 0, 0, 1, 3]);
    const longo = indicadores(LEADS, [], 84, AGORA).chegada;
    expect(longo).toHaveLength(12);
    expect(longo.at(-1)).toEqual({ de: "2026-12-18", ate: "2026-12-24", total: 5 });
  });
  it("separa por vendedor", () => {
    const { vendedores } = indicadores(LEADS, [], 7, AGORA);
    expect(vendedores.map((v) => [v.nome, v.leads])).toEqual([
      ["a", 4],
      ["b", 1],
    ]);
  });
  it("sem leads não inventa porcentagem", () => {
    expect(indicadores([], [], 7, AGORA).geral).toMatchObject({
      conversao: null,
      media: null,
      naMeta: null,
    });
  });
  it("escreve a duração", () => {
    expect([38, 125, 4320].map(fmtDuracao)).toEqual(["38 min", "2 h 05 min", "3 dias"]);
  });
});
