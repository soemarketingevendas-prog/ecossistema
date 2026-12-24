import { describe, expect, it } from "vitest";

import { destinos, type Etapa } from "@/modulos/crm/regras/etapas";

const e = (chave: string, tipo = "aberta", automatica = false, ordem = 0): Etapa => ({
  id: chave,
  chave,
  nome: chave,
  ordem,
  tipo,
  automatica,
});
const TODAS = [
  e("novo"),
  e("atendimento"),
  e("proposta"),
  e("aguardando_pagamento", "aberta", true),
  e("pago", "ganho", true),
  e("em_aulas", "ganho", true),
  e("concluido", "ganho"),
  e("nova_categoria", "ganho"),
  e("perdido", "perdido"),
];
const de = (c: string) =>
  destinos(
    TODAS.find((x) => x.id === c)!,
    TODAS,
  ).map((x) => x.id);

describe("etapas do funil de alunos", () => {
  it("nunca oferece as etapas que só o banco muda", () => {
    for (const t of TODAS) for (const d of destinos(t, TODAS)) expect(d.automatica).toBe(false);
  });
  it("não pula a venda: quem não pagou não vira concluído", () => {
    expect(de("proposta")).toEqual(["novo", "atendimento", "perdido"]);
  });
  it("com cobrança em aberto, só desfazendo a venda", () => {
    expect(de("aguardando_pagamento")).toEqual([]);
  });
  it("depois de pago, só avança", () => {
    expect(de("em_aulas")).toEqual(["concluido", "nova_categoria"]);
  });
  it("perdido pode voltar", () => {
    expect(de("perdido")).toEqual(["novo", "atendimento", "proposta"]);
  });
});
