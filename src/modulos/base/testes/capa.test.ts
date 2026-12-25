import { describe, expect, it } from "vitest";

import { porOrdemDoGrupo } from "@/modulos/base/regras/capa";

describe("capa do Ecossistema", () => {
  it("põe as empresas na mesma ordem em toda tela, com as novas no fim", () => {
    const e = (id: string) => ({ id, nome: id });
    const ids = ["nova", "viagemads", "soe", "via-direta"].map(e).sort(porOrdemDoGrupo);
    expect(ids.map((x) => x.id)).toEqual(["via-direta", "soe", "viagemads", "nova"]);
  });
});
