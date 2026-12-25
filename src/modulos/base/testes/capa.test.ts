import { describe, expect, it } from "vitest";

import {
  corDaMarca,
  coresDaFaixa,
  porOrdemDoGrupo,
  primeiroDiaDoMes,
} from "@/modulos/base/regras/capa";

describe("capa do Ecossistema", () => {
  it("usa as cores que o banco guarda para a marca", () => {
    expect(coresDaFaixa({ cor_destaque: "#59e1ce", cor_texto_destaque: "#101c32" })).toEqual({
      destaque: "#59e1ce",
      texto: "#101c32",
    });
    expect(coresDaFaixa({ cor_destaque: "#1a32f0", cor_texto_destaque: "#ffffff" }).destaque).toBe(
      "#1a32f0",
    );
  });
  it("inverte a marca preta para ela aparecer no fundo escuro", () => {
    expect(coresDaFaixa({ cor_destaque: "#111111", cor_texto_destaque: "#ffffff" })).toEqual({
      destaque: "#ffffff",
      texto: "#111111",
    });
  });
  it("mantém a marca preta no fundo claro e não quebra sem cor", () => {
    expect(corDaMarca({ cor_destaque: "#111111" })).toBe("#111111");
    expect(corDaMarca(null)).toBe(corDaMarca({ cor_destaque: "verde" }));
  });
  it("não quebra com cor faltando ou errada", () => {
    const padrao = coresDaFaixa(null);
    expect(coresDaFaixa({})).toEqual(padrao);
    expect(coresDaFaixa({ cor_destaque: "verde", cor_texto_destaque: "#ffffff" })).toEqual(padrao);
  });
  it("põe as empresas na mesma ordem em toda tela, com as novas no fim", () => {
    const e = (id: string) => ({ id, nome: id });
    const ids = ["nova", "viagemads", "soe", "via-direta"].map(e).sort(porOrdemDoGrupo);
    expect(ids.map((x) => x.id)).toEqual(["via-direta", "soe", "viagemads", "nova"]);
  });
  it("acha o começo do mês", () => {
    expect(primeiroDiaDoMes("2026-12-24")).toBe("2026-12-01");
  });
});
