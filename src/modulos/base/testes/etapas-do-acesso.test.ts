import { describe, expect, it } from "vitest";

import { etapasValidas, resumoDasEtapas, usaFunil } from "@/modulos/base/regras/etapas-do-acesso";

const e = (id: string) => ({ id, nome: id });
const funis = [
  { id: "f1", nome: "Prospecção", etapas: [e("a"), e("b")] },
  { id: "f2", nome: "Venda", etapas: [e("c")] },
];

describe("limite por etapa no acesso", () => {
  it("só quem abre o funil recebe limite", () => {
    for (const p of ["comercial", "gestor_comercial", "suporte"] as const)
      expect(usaFunil(p), p).toBe(true);
    for (const p of ["trafego", "financeiro", "cs", "personalizado"] as const)
      expect(usaFunil(p), p).toBe(false);
    expect(usaFunil("personalizado", { comercial: "ver" })).toBe(true);
    expect(usaFunil("personalizado", { design: "mexer" })).toBe(false);
  });
  it("etapa apagada não conta nem volta a ser gravada", () => {
    expect(etapasValidas(["c", "sumiu", "a"], funis)).toEqual(["a", "c"]);
    expect(resumoDasEtapas(["c", "sumiu"], funis)).toBe("1 de 3");
    expect(resumoDasEtapas(undefined, funis)).toBe("todas");
  });
});
