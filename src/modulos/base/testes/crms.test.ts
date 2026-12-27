import { describe, expect, it } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import {
  GESTORA,
  gereCrms,
  mexeValores,
  numerosDos,
  situacaoDo,
  somarMeses,
  uso,
  valorCerto,
  veCrms,
  veValores,
  type Cobranca,
  type Crm,
} from "@/modulos/base/regras/crms";
import { veAcessosDa, veAcessosDoGrupo } from "@/modulos/base/regras/navegacao";

const linha = (empresa_id: string, perfil: Perfil, extra: Partial<LinhaAcesso> = {}) =>
  ({
    empresa_id,
    nome: empresa_id,
    tipo: "propria",
    perfil,
    modulos: ["crm"],
    marca: { id: empresa_id },
    setores: [],
    ...extra,
  }) as LinhaAcesso;
const pessoa = (...l: LinhaAcesso[]) => montarAcesso("a@exemplo.com", l);
const pode = (a: ReturnType<typeof pessoa>) => [
  veCrms(GESTORA, a),
  gereCrms(a),
  veValores(a),
  mexeValores(a),
];

const crm = (c: Partial<Crm>): Crm => ({
  id: "x",
  nome: "X",
  tipo: "cliente",
  ativa: true,
  marca: "soe",
  marca_nome: "SOE",
  modulos: [],
  usuarios: 0,
  canais: 0,
  atrasado: false,
  licenca: {
    plano_id: "p",
    usuarios_extra: 0,
    canais_extra: 0,
    primeiro_vencimento: "2026-01-10",
    teste_ate: null,
    contato: null,
    documento: null,
    telefone: null,
    email: null,
    mensalidade: 497.1,
    adicionais: 0.2,
    setup: 0,
  },
  ...c,
});

describe("painel de CRMs: quem pode o quê", () => {
  it.each([
    ["diretor do grupo", [linha(GESTORA, "super")], [true, true, true, true]],
    ["direção da SOE Sales", [linha(GESTORA, "admin")], [true, true, true, true]],
    ["implantador não vê valores", [linha(GESTORA, "gestor_crm")], [true, true, false, false]],
    ["financeiro da SOE Sales", [linha(GESTORA, "financeiro")], [true, false, true, true]],
    [
      "vendedor que só vê o Financeiro",
      [linha(GESTORA, "comercial", { departamentos: { financeiro: "ver" } })],
      [true, false, true, false],
    ],
    [
      "implantador que só vê o Financeiro",
      [linha(GESTORA, "gestor_crm", { departamentos: { financeiro: "ver" } })],
      [true, true, true, false],
    ],
    [
      "vendedor que mexe no Financeiro",
      [linha(GESTORA, "comercial", { departamentos: { financeiro: "mexer" } })],
      [true, false, true, true],
    ],
    ["vendedor", [linha(GESTORA, "comercial")], [false, false, false, false]],
    ["direção de outra empresa", [linha("soe", "admin")], [false, false, false, false]],
    [
      "administrador de um cliente",
      [linha("cfc", "admin", { tipo: "cliente" })],
      [false, false, false, false],
    ],
  ])("%s", (_nome, linhas, esperado) => {
    expect(pode(pessoa(...linhas))).toEqual(esperado);
  });

  it("só abre na SOE Sales", () => {
    expect(veCrms("soe", pessoa(linha("soe", "super"), linha(GESTORA, "super")))).toBe(false);
  });

  it("administrador do cliente abre os Acessos dele, não os do grupo", () => {
    const a = pessoa(linha("cfc", "admin", { tipo: "cliente" }));
    expect(veAcessosDa("cfc", a)).toBe(true);
    expect(veAcessosDoGrupo(a)).toBe(false);
  });
});

describe("situação e números", () => {
  it("suspenso vence atrasado, e o último dia de teste ainda é teste", () => {
    const comTeste = crm({ licenca: { ...crm({}).licenca!, teste_ate: "2026-12-27" } });
    expect(situacaoDo(crm({ ativa: false, atrasado: true }), "2026-12-27")).toBe("suspenso");
    expect(situacaoDo(crm({ atrasado: true }), "2026-12-27")).toBe("atrasado");
    expect(situacaoDo(comTeste, "2026-12-27")).toBe("teste");
    expect(situacaoDo(comTeste, "2026-12-28")).toBe("ativo");
    expect(situacaoDo(crm({ licenca: null }), "2026-12-27")).toBe("sem_plano");
  });

  it("receita sem suspenso nem teste, recebido só do mês, vencido só o aberto", () => {
    const c = (x: Partial<Cobranca>): Cobranca => ({
      id: "c",
      empresa_id: "x",
      descricao: "d",
      valor: 100,
      vence_em: "2026-12-10",
      paga_em: null,
      forma: null,
      cancelada_em: null,
      motivo: null,
      ...x,
    });
    const n = numerosDos(
      [
        crm({}),
        crm({ atrasado: true, marca_nome: "ViagemAds" }),
        crm({ ativa: false }),
        crm({ licenca: { ...crm({}).licenca!, teste_ate: "2027-01-01" } }),
        crm({ tipo: "propria", licenca: null }),
      ],
      [
        c({}),
        c({ paga_em: "2026-12-05", valor: 0.1 }),
        c({ paga_em: "2026-12-06", valor: 0.2 }),
        c({ paga_em: "2026-11-30" }),
        c({ cancelada_em: "2026-12-01T00:00:00Z" }),
        c({ vence_em: "2026-12-27" }),
      ],
      "2026-12",
      "2026-12-27",
    );
    expect(n).toEqual({
      ativos: 3,
      emTeste: 1,
      atrasados: 1,
      suspensos: 1,
      mensal: 994.6,
      recebido: 0.3,
      vencido: 100,
      porMarca: [
        ["SOE", 2],
        ["ViagemAds", 1],
      ],
    });
  });

  it("mês, limite e valor em branco", () => {
    expect(somarMeses("2026-12", 1)).toBe("2027-01");
    expect(somarMeses("2027-01", -1)).toBe("2026-12");
    expect(uso(3, 5, 2)).toBe("3 de 7");
    expect(uso(3, null)).toBe("3, sem limite");
    expect(["", "abc", "-1", "0", "1.234,50"].map(valorCerto)).toEqual([
      false,
      false,
      false,
      true,
      true,
    ]);
  });
});
