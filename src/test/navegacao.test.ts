import { describe, expect, it } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { lugarDe } from "@/lib/registrar-erro";
import { destinosDoAcesso, equipeDoGrupo, linhasDaEmpresa } from "@/modulos/base/regras/acessos";
import {
  GRUPO,
  casaDe,
  coresDe,
  destinoDoLink,
  empresaDoCaminho,
  opcoesDeTroca,
  veAcessosDa,
  veAcessosDoGrupo,
  veRegistrosDa,
  veRegistrosDoGrupo,
} from "@/modulos/base/regras/navegacao";
import { telasDa } from "@/modulos/crm/regras/menu";

function linha(
  empresa_id: string,
  perfil: Perfil,
  tipo = "propria",
  marca: string = empresa_id,
): LinhaAcesso {
  return {
    empresa_id,
    nome: empresa_id,
    tipo,
    perfil,
    modulos: ["crm", "conversas"],
    marca: { id: marca },
    setores: [],
  };
}

const doGrupo = montarAcesso("a@exemplo.com", [
  linha("soe", "super"),
  linha("soe-sales", "super"),
  linha("cfc-modelo", "super", "cliente", "soe-sales"),
  linha("auto-escola-exemplo", "super", "cliente", "soe-sales"),
]);

describe("quem enxerga a ROTA", () => {
  const cliente = montarAcesso("c@t.co", [linha("c1", "admin", "cliente", "viagemads")]);
  const vendedor = montarAcesso("v@t.co", [
    linha("viagemads", "comercial"),
    linha("soe-sales", "comercial"),
  ]);

  it("diretor do grupo e implantador sempre; os outros só com o sim do banco", () => {
    expect(doGrupo.rota).toBe(true);
    expect(montarAcesso("n@t.co", [linha("soe", "gestor_crm")]).rota).toBe(true);
    expect(vendedor.rota).toBe(false);
    expect(montarAcesso("j@t.co", [linha("soe", "gestor_comercial")], true).rota).toBe(true);
  });

  it("para onde cada um vai, e com que cores", () => {
    expect(casaDe(vendedor)).toBe("soe-sales");
    expect(casaDe(cliente)).toBe("c1");
    expect(destinoDoLink("viagemads", vendedor)).toBe("viagemads");
    expect(destinoDoLink("viagemads", cliente)).toBe("c1");
    expect(destinoDoLink("soe", vendedor)).toBe("");
    expect(coresDe("c1", cliente.empresas)).toBe("viagemads");
    expect(coresDe("soe-sales", vendedor.empresas)).toBe("soe-sales");
  });

  it("só dá para liberar quem é da equipe e ainda depende disso", () => {
    const l = (email: string, perfil: string, empresa_id: string | null, ativo = true) => ({
      email,
      perfil,
      empresa_id,
      ativo,
    });
    expect(
      equipeDoGrupo(
        [
          l("v@t.co", "comercial", "soe"),
          l("v@t.co", "comercial", "soe-sales"),
          l("a@t.co", "aluno", "soe"),
          l("saiu@t.co", "cs", "soe", false),
          l("c@t.co", "admin", "cfc-modelo"),
          l("dono@t.co", "super", null),
          l("dono@t.co", "admin", "soe"),
        ],
        doGrupo.empresas,
      ),
    ).toEqual(["v@t.co"]);
  });
});

describe("navegação entre grupo e empresa", () => {
  it("endereços do grupo e da empresa", () => {
    expect(empresaDoCaminho("/inicio")).toBe(GRUPO);
    expect(empresaDoCaminho("/acessos")).toBe(GRUPO);
    expect(empresaDoCaminho("/registros")).toBe(GRUPO);
    expect(empresaDoCaminho("/marca/soe-sales/acessos")).toBe("soe-sales");
    expect(empresaDoCaminho("/marca/via-direta/registros")).toBe("via-direta");
    expect(empresaDoCaminho("/painel")).toBe("via-direta");
  });

  it("Acessos e Registros da empresa só em empresa do grupo", () => {
    expect(veAcessosDa("soe-sales", doGrupo)).toBe(true);
    expect(veRegistrosDa("soe-sales", doGrupo)).toBe(true);
    expect(veAcessosDa("auto-escola-exemplo", doGrupo)).toBe(false);
    expect(veRegistrosDa("auto-escola-exemplo", doGrupo)).toBe(false);
    expect(veAcessosDa("nao-existe", doGrupo)).toBe(false);
  });

  it("gestor comercial não vê Acessos nem Registros, nem no grupo", () => {
    const a = montarAcesso("g@exemplo.com", [linha("soe", "gestor_comercial")]);
    expect(veAcessosDa("soe", a)).toBe(false);
    expect(veRegistrosDa("soe", a)).toBe(false);
    expect(veAcessosDoGrupo(a)).toBe(false);
    expect(veRegistrosDoGrupo(a)).toBe(false);
    expect(veAcessosDoGrupo(doGrupo)).toBe(true);
  });

  it("seletor: clientes só dentro da empresa dona", () => {
    const { empresas } = doGrupo;
    expect(opcoesDeTroca(GRUPO, empresas).clientes).toEqual([]);
    expect(opcoesDeTroca("soe", empresas).clientes).toEqual([]);
    expect(opcoesDeTroca("soe-sales", empresas).clientes.map((e) => e.id)).toEqual([
      "auto-escola-exemplo",
      "cfc-modelo",
    ]);
    expect(opcoesDeTroca("auto-escola-exemplo", empresas).clientes).toHaveLength(2);
    expect(opcoesDeTroca("soe-sales", empresas).grupo.map((e) => e.id)).toEqual([
      "soe",
      "soe-sales",
    ]);
  });

  it("equipe de cliente sem empresa do grupo continua trocando de unidade", () => {
    const a = montarAcesso("c@exemplo.com", [
      linha("cfc-modelo", "admin", "cliente", "soe-sales"),
      linha("auto-escola-exemplo", "admin", "cliente", "soe-sales"),
    ]);
    const troca = opcoesDeTroca("cfc-modelo", a.empresas);
    expect(troca.grupo).toEqual([]);
    expect(troca.clientes).toHaveLength(2);
  });

  it("cliente cuja empresa dona a pessoa não tem continua alcançável", () => {
    const a = montarAcesso("x@exemplo.com", [
      linha("soe", "admin"),
      linha("cfc-modelo", "cs", "cliente", "soe-sales"),
    ]);
    expect(opcoesDeTroca("soe", a.empresas).clientes.map((e) => e.id)).toEqual(["cfc-modelo"]);
    expect(opcoesDeTroca("cfc-modelo", a.empresas).clientes.map((e) => e.id)).toEqual([
      "cfc-modelo",
    ]);
  });

  it("Indicadores é a primeira tela de quem pode ver relatórios", () => {
    const diretor = montarAcesso("d@exemplo.com", [linha("soe", "admin")]);
    const vendedor = montarAcesso("v@exemplo.com", [linha("soe", "comercial")]);
    expect(telasDa("soe", diretor)[0]).toMatchObject({ tela: "relatorios", rotulo: "Indicadores" });
    expect(telasDa("soe", vendedor)[0]?.tela).toBe("pipeline");
  });

  it("acessos da empresa: lista e destinos", () => {
    expect(
      linhasDaEmpresa(
        [{ empresa_id: "soe" }, { empresa_id: null }, { empresa_id: "soe-sales" }],
        "soe",
      ),
    ).toEqual([{ empresa_id: "soe" }, { empresa_id: null }]);
    const base = { precisaVinculo: false, empresa: "", selecionadas: ["soe-sales"] };
    expect(destinosDoAcesso({ ...base, doGrupo: true, fixa: "soe" })).toEqual(["soe"]);
    expect(destinosDoAcesso({ ...base, doGrupo: false, fixa: "soe" })).toEqual(["soe"]);
    expect(destinosDoAcesso({ ...base, doGrupo: true })).toEqual([null]);
    expect(destinosDoAcesso({ ...base, doGrupo: false })).toEqual(["soe-sales"]);
    expect(
      destinosDoAcesso({
        doGrupo: false,
        precisaVinculo: true,
        empresa: "via-direta",
        selecionadas: [],
      }),
    ).toEqual(["via-direta"]);
  });

  it("erro em Registros da empresa cai em tecnologia daquela empresa", () => {
    expect(lugarDe("/marca/soe/registros")).toEqual({ empresa: "soe", departamento: "tecnologia" });
    expect(lugarDe("/marca/soe/acessos")).toEqual({ empresa: "soe", departamento: "tecnologia" });
    expect(lugarDe("/registros")).toEqual({ empresa: null, departamento: "tecnologia" });
  });
});
