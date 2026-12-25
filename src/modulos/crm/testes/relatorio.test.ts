import { describe, expect, it } from "vitest";

import type { Etapa } from "@/modulos/crm/regras/etapas";
import {
  maisLonge,
  porcento,
  relatorio,
  type NegocioDoRelatorio,
} from "@/modulos/crm/regras/relatorio";

const etapa = (chave: string, nome: string, ordem: number, tipo = "aberta"): Etapa => ({
  id: chave,
  chave,
  nome,
  ordem,
  tipo,
  automatica: false,
});
const etapas = [
  etapa("novo", "Novo lead", 1),
  etapa("sem_resposta", "Nunca respondeu", 2),
  etapa("contato", "Contato", 3),
  etapa("proposta", "Proposta", 4),
  etapa("retomar", "Retomar no futuro", 5),
  etapa("ganho", "Venda finalizada", 6, "ganho"),
  etapa("perdido", "Venda perdida", 7, "perdido"),
];
const agora = new Date("2026-12-24T12:00:00Z");
const negocio = (chave: string, extra: Partial<NegocioDoRelatorio> = {}): NegocioDoRelatorio => {
  const e = etapas.find((x) => x.chave === chave)!;
  return {
    criado_em: "2026-12-20T12:00:00Z",
    situacao: e.tipo === "aberta" ? "aberto" : e.tipo,
    valor: 1000,
    motivo_perda: null,
    responsavel: "a@exemplo.com",
    etapa: e,
    origem: "Google",
    passagens: [],
    ...extra,
  };
};

describe("relatório do funil", () => {
  it("quem se perdeu conta até onde chegou", () => {
    const n = negocio("perdido", { passagens: ["Proposta para Venda perdida: Preço"] });
    expect(maisLonge(n, etapas)).toBe(4);
  });
  it("desvio não conta como avanço", () => {
    expect(maisLonge(negocio("retomar"), etapas)).toBe(0);
    expect(maisLonge(negocio("sem_resposta"), etapas)).toBe(0);
  });
  it("soma funil, faturamento e perdas do período", () => {
    const r = relatorio(
      [
        negocio("novo"),
        negocio("contato"),
        negocio("ganho", { valor: 3000, origem: null }),
        negocio("perdido", { motivo_perda: "Preço", passagens: ["Novo lead para Contato"] }),
        negocio("ganho", { criado_em: "2026-10-01T12:00:00Z" }),
      ],
      etapas,
      30,
      agora,
    );
    expect(r.funil.map((f) => f.total)).toEqual([4, 3, 1, 1]);
    expect([r.leads, r.vendas, r.faturamento, r.ticket]).toEqual([4, 1, 3000, 3000]);
    expect(r.perdas).toEqual([{ nome: "Preço", total: 1 }]);
    expect(r.origens).toEqual([
      { nome: "Google", total: 3, vendas: 0 },
      { nome: "Sem origem", total: 1, vendas: 1 },
    ]);
  });
  it("não quebra sem nenhum lead", () => {
    const r = relatorio([], etapas, 30, agora);
    expect([r.leads, r.ticket, porcento(r.vendas, r.leads)]).toEqual([0, null, 0]);
  });
});
