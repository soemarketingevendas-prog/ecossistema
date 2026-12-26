import { describe, expect, it } from "vitest";

import { lugarDe, vaiParaOsRegistros } from "@/lib/registrar-erro";
import { departamentoDa, fraseDe, mudancasDe, tabelasDo } from "@/modulos/base/regras/registros";

describe("registros", () => {
  it.each([
    ["/repasses", "via-direta", "financeiro"],
    ["/instrutores/abc", "via-direta", "operacao"],
    ["/marca/soe/pipeline", "soe", "comercial"],
    ["/marca/soe/inbox", "soe", "atendimento"],
    ["/marca/soe/conexoes", "soe", "tecnologia"],
    ["/marca/soe/agenda", "soe", "comercial"],
    ["/acessos", null, "tecnologia"],
    ["/inicio", null, null],
    ["/", null, null],
  ])("%s é da empresa e do departamento certos", (tela, empresa, departamento) => {
    expect(lugarDe(tela)).toEqual({ empresa, departamento });
  });
  it("aviso nosso não vira erro; falta de permissão e defeito viram", () => {
    expect(vaiParaOsRegistros({ code: "P0001", message: "Informe o motivo" })).toBe(false);
    expect(vaiParaOsRegistros({ code: "P0001", message: "Sem permissão" })).toBe(true);
    expect(vaiParaOsRegistros({ message: "x is undefined" })).toBe(true);
  });
  it("mostra só o que mudou, sem os campos internos", () => {
    const antes = { id: 1, ativo: true, valor: 10, alterado_em: "a", observacao: null };
    const depois = { id: 1, ativo: false, valor: 10, alterado_em: "b", observacao: "" };
    expect(mudancasDe(antes, depois)).toEqual([{ campo: "ativo", antes: "sim", depois: "não" }]);
    expect(mudancasDe(null, { nome: "Ana", cidade: null })).toEqual([
      { campo: "nome", antes: "vazio", depois: "Ana" },
    ]);
  });
  it("tabela desconhecida aparece pelo nome, sem quebrar", () => {
    expect(fraseDe("UPDATE", "repasses")).toBe("Mudou: repasse");
    expect(fraseDe("INSERT", "nova_tabela")).toBe("Criou: nova_tabela");
    expect(departamentoDa("nova_tabela")).toBeNull();
    expect(tabelasDo("financeiro")).toContain("repasses");
  });
});
