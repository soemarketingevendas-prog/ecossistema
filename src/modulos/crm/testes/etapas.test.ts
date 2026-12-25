import { describe, expect, it } from "vitest";

import {
  destinos,
  entrada,
  impedimento,
  podeApagar,
  type Etapa,
} from "@/modulos/crm/regras/etapas";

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

describe("arrastar e editar o funil", () => {
  const x = (c: string) => TODAS.find((t) => t.id === c)!;
  it("deixa arrastar só para onde a ficha também deixa", () => {
    expect(impedimento(x("novo"), x("atendimento"), TODAS, true)).toBeNull();
    expect(impedimento(x("novo"), x("perdido"), TODAS, true)).toBeNull();
    for (const [de, para] of [
      ["novo", "pago"],
      ["novo", "concluido"],
      ["aguardando_pagamento", "proposta"],
      ["em_aulas", "novo"],
    ] as const) {
      expect(impedimento(x(de), x(para), TODAS, true)).toBeTruthy();
    }
  });
  it("não move o aluno de outro vendedor", () => {
    expect(impedimento(x("novo"), x("atendimento"), TODAS, false)).toContain("Assuma");
  });
  it("o lead novo entra na primeira etapa aberta que não é automática", () => {
    expect(entrada([x("aguardando_pagamento"), x("atendimento"), x("novo")])?.id).toBe(
      "atendimento",
    );
  });
  it("não apaga etapa de que a venda ou o banco dependem", () => {
    const livres = TODAS.filter((t) => podeApagar(t, TODAS)).map((t) => t.id);
    expect(livres).toEqual(["novo", "atendimento", "concluido", "nova_categoria"]);
  });
});
