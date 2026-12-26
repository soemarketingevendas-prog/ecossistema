import { describe, expect, it } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil, type Setor } from "@/lib/acesso";
import {
  comparar,
  deptosEmOrdem,
  deptosNa,
  atalhosDe,
  empresasDo,
  juntar,
  parado,
  passosDe,
  periodo,
  semContato,
  semDinheiro,
  somar,
  soMeu,
  soTotais,
  type Lead,
  type Venda,
} from "@/modulos/base/regras/inicio";

const AGORA = new Date("2026-12-25T15:00:00Z");
const dias = (n: number) => new Date(AGORA.getTime() - n * 86_400_000).toISOString();

const acesso = (...linhas: [string, Perfil, string?, Setor[]?][]) =>
  montarAcesso(
    "eu@exemplo.com",
    linhas.map(([empresa_id, perfil, tipo = "propria", setores = []]): LinhaAcesso => ({
      empresa_id,
      nome: empresa_id.toUpperCase(),
      tipo,
      perfil,
      marca: null,
      modulos: ["crm"],
      setores,
    })),
  );

const lead = (id: string, extra: Partial<Lead> = {}): Lead => ({
  id,
  nome: `Pessoa ${id}`,
  criado_em: dias(1),
  situacao: "aberto",
  responsavel: null,
  origem: "Indicação",
  etapa: "Novo",
  ordem: 1,
  etapa_desde: dias(1),
  ultimo_registro: null,
  proximo_contato: null,
  empresa: "soe",
  ...extra,
});
const venda = (negocio_id: string, extra: Partial<Venda> = {}): Venda => ({
  negocio_id,
  nome: `Pessoa ${negocio_id}`,
  valor: 100,
  em: dias(1),
  empresa: "soe",
  ...extra,
});

describe("quem vê o quê", () => {
  it("cada cargo vê os departamentos do desenho", () => {
    const diretor = [
      "comercial",
      "marketing",
      "sucesso",
      "treinamento",
      "financeiro",
      "operacao",
      "atendimento",
    ];
    const esperado: [Perfil, string[]][] = [
      ["super", [...diretor, "implantacao"]],
      ["admin", diretor],
      ["gestor_comercial", ["comercial", "operacao"]],
      ["comercial", ["comercial"]],
      ["socio", diretor],
      ["financeiro", diretor],
      ["cs", ["sucesso"]],
      ["social_media", ["marketing"]],
      ["treinador", ["treinamento"]],
      ["suporte", ["operacao", "atendimento"]],
      ["trafego", ["marketing"]],
      ["estrategista", ["comercial", "marketing"]],
      ["gestor_crm", ["implantacao"]],
      ["consultor", []],
      ["instrutor", []],
      ["aluno", []],
    ];
    for (const [perfil, deptos] of esperado)
      expect(deptosNa("soe", acesso(["soe", perfil])), perfil).toEqual(deptos);
    const setores = (perfil: Perfil, s: Setor[]) =>
      deptosNa("soe", acesso(["soe", perfil, "propria", s]));
    expect(setores("supervisor", ["sucesso", "treinamento"])).toEqual(["sucesso", "treinamento"]);
    expect(setores("supervisor", ["atendimento"])).toEqual(["operacao", "atendimento"]);
    expect(setores("consultor", ["marketing"])).toEqual(["marketing"]);
  });

  it("financeiro abre com o departamento dele primeiro", () => {
    expect(deptosEmOrdem(acesso(["soe", "financeiro"]))[0]).toBe("financeiro");
    expect(deptosEmOrdem(acesso(["soe", "financeiro"], ["soe", "admin"]))[0]).toBe("comercial");
    expect(deptosEmOrdem(acesso(["soe", "financeiro"]))).toHaveLength(8);
  });

  it("consultor e social media recebem só totais, e o consultor sem dinheiro", () => {
    const consultor = acesso(["soe", "consultor", "propria", ["comercial"]]);
    expect(soTotais("comercial", "soe", consultor)).toBe(true);
    expect(semDinheiro("soe", consultor)).toBe(true);
    expect(semDinheiro("soe", acesso(["soe", "estrategista"]))).toBe(false);
    expect(
      semDinheiro("soe", acesso(["soe", "consultor", "propria", ["comercial"]], ["soe", "admin"])),
    ).toBe(false);
    expect(soTotais("marketing", "soe", acesso(["soe", "social_media"]))).toBe(true);
    const supervisor = acesso(["soe", "supervisor", "propria", ["marketing"]]);
    expect(soTotais("marketing", "soe", supervisor)).toBe(true);
    expect(soTotais("marketing", "soe", acesso(["soe", "financeiro"]))).toBe(false);
  });

  it("consultor que também vende continua com os próprios números", () => {
    for (const setores of [[], ["marketing"], ["comercial"]] as Setor[][]) {
      const a = acesso(["soe", "consultor", "propria", setores], ["soe", "comercial"]);
      expect(soTotais("comercial", "soe", a)).toBe(false);
      expect(semDinheiro("soe", a)).toBe(false);
      expect(soMeu("soe", a)).toBe(true);
      expect(soTotais("marketing", "soe", a)).toBe(setores.includes("marketing"));
    }
  });

  it("cliente fica sem contato com 30 dias", () => {
    const c = (ultimo_contato: string) => ({
      id: "c",
      nome: "Pessoa",
      primeira_compra: dias(90),
      ultimo_contato,
      empresa: "soe",
    });
    expect(semContato(c(dias(30)), AGORA)).toBe(true);
    expect(semContato(c(dias(30 - 1 / 24)), AGORA)).toBe(false);
  });

  it("cargos diferentes em duas empresas não se misturam", () => {
    const a = acesso(["soe", "comercial"], ["soe-sales", "cs"]);
    expect(empresasDo("comercial", a, null).map((e) => e.id)).toEqual(["soe"]);
    expect(empresasDo("sucesso", a, null).map((e) => e.id)).toEqual(["soe-sales"]);
    expect(empresasDo("comercial", a, "soe-sales")).toEqual([]);
  });

  it("empresa cliente não entra na página do grupo", () => {
    expect(deptosNa("cfc", acesso(["cfc", "admin", "cliente"]))).toEqual([]);
  });

  it("atalho só para empresa do grupo em que a pessoa trabalha", () => {
    const ids = (a: ReturnType<typeof acesso>) => atalhosDe(a).map((e) => e.id);
    expect(ids(acesso(["soe", "comercial"], ["cfc", "admin", "cliente"]))).toEqual(["soe"]);
    expect(ids(acesso(["soe", "consultor"]))).toEqual(["soe"]);
    // O implantador vê a configuração de todas, mas não tem tela dentro delas.
    expect(ids(acesso(["soe", "gestor_crm"]))).toEqual([]);
    expect(ids(acesso(["soe", "instrutor"], ["soe-sales", "aluno"]))).toEqual([]);
  });

  it("operação só aparece onde há aulas", () => {
    expect(empresasDo("operacao", acesso(["soe", "admin"]), null)).toEqual([]);
  });

  it("só totais vale para quem não tem outro cargo que lê as vendas", () => {
    expect(soTotais("comercial", "soe", acesso(["soe", "estrategista"]))).toBe(true);
    expect(soTotais("comercial", "soe", acesso(["soe", "admin"]))).toBe(false);
    // Tráfego que também vende: no Comercial, os leads dele; no Marketing, a empresa toda.
    const dois = acesso(["soe", "trafego"], ["soe", "comercial"]);
    expect(soTotais("comercial", "soe", dois)).toBe(false);
    expect(soTotais("marketing", "soe", dois)).toBe(true);
    // Atendimento e vendedor não leem todas as reuniões: a conta por linha sairia errada.
    for (const p of ["suporte", "comercial"] as const) {
      const a = acesso(["soe", "estrategista"], ["soe", p]);
      expect(soTotais("comercial", "soe", a), p).toBe(true);
      expect(soMeu("soe", a), p).toBe(false);
    }
  });
});

describe("contas", () => {
  it("período de 7 dias começa à meia-noite de São Paulo", () => {
    const p = periodo(7, new Date("2026-12-25T02:00:00Z"));
    expect(p.de.toISOString()).toBe("2026-12-18T03:00:00.000Z");
    expect(p.antes.toISOString()).toBe("2026-12-11T03:00:00.000Z");
  });

  it("parado conta de 5 dias em diante", () => {
    const velho = { criado_em: dias(20), etapa_desde: dias(20) };
    expect(parado(lead("a", { ...velho, ultimo_registro: dias(5) }), AGORA)).toBe(true);
    expect(parado(lead("a", { ...velho, ultimo_registro: dias(5 - 1 / 24) }), AGORA)).toBe(false);
  });

  it("próximo contato marcado para a frente não é parado", () => {
    const velho = { criado_em: dias(10), etapa_desde: dias(10) };
    expect(parado(lead("a", { ...velho, proximo_contato: dias(-1) }), AGORA)).toBe(false);
    expect(parado(lead("a", { ...velho, proximo_contato: dias(1) }), AGORA)).toBe(true);
  });

  it("ganho e perdido nunca são parados", () => {
    const velho = { criado_em: dias(10), etapa_desde: dias(10) };
    expect(parado(lead("a", { ...velho, situacao: "ganho" }), AGORA)).toBe(false);
    expect(parado(lead("a", { ...velho, situacao: "perdido" }), AGORA)).toBe(false);
  });

  it("conversão olha os leads do período, não as vendas", () => {
    const antigos = ["x", "y", "z"].map((id) => lead(id, { criado_em: dias(60) }));
    const t = somar(
      [lead("a"), lead("b"), ...antigos],
      ["a", "x", "y", "z"].map((id) => venda(id)),
      [],
      new Date(dias(30)),
      AGORA,
    );
    expect(t).toMatchObject({ leads: 2, compraram: 1, vendas: 4, faturamento: 400 });
  });

  it("juntar soma empresas e as origens de mesmo nome", () => {
    const de = new Date(dias(30));
    const t = juntar([
      somar([lead("a"), lead("b")], [venda("a")], [], de, AGORA),
      somar([lead("c"), lead("d"), lead("e")], [], [], de, AGORA),
    ]);
    expect(t.leads).toBe(5);
    expect(t.vendas).toBe(1);
    expect(t.origens).toEqual([{ nome: "Indicação", total: 5, texto: "5" }]);
  });

  it("comparar explica a diferença", () => {
    expect(comparar(12, 10)).toBe("+20% que no período anterior");
    expect(comparar(8, 10)).toBe("-20% que no período anterior");
    expect(comparar(5, 0)).toBe("sem comparação com o período anterior");
    expect(comparar(5, 5)).toBe("igual ao período anterior");
  });

  it("cliente só fica pronto com os cinco passos", () => {
    const passos = passosDe({
      modulos: true,
      funil: true,
      diretor: true,
      equipe: true,
      whatsapp: false,
    });
    expect(passos).toHaveLength(5);
    expect(passos.filter((p) => !p.feito).map((p) => p.nome)).toEqual(["WhatsApp ligado"]);
  });
});
