import { describe, expect, it } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { Tarefa } from "@/modulos/crm/dados/empresa";
import {
  mexeDinheiro,
  veDinheiro,
  veMeusClientes,
  veMeusGanhos,
} from "@/modulos/financeiro/regras/acesso";
import {
  esperaDecisao,
  faltaNaForma,
  faltaNoContrato,
  numerosDoMes,
  paraContrato,
  paraForma,
  porPessoa,
  resumoDaForma,
  situacaoDaCobranca,
  type ContratoDigitado,
  type FormaDigitada,
  type Ganho,
  type Recebivel,
} from "@/modulos/financeiro/regras/financeiro";
import { meusClientes, type ClienteDaPessoa } from "@/modulos/financeiro/regras/meus-clientes";

const acesso = (perfil: Perfil, tipo = "propria", departamentos = {}) =>
  montarAcesso("eu@t.co", [
    {
      empresa_id: "soe",
      nome: "SOE",
      tipo,
      perfil,
      marca: { id: "soe" },
      modulos: ["crm"],
      setores: [],
      departamentos,
    } as unknown as LinhaAcesso,
  ]);

describe("quem vê o dinheiro", () => {
  it("direção do grupo e financeiro; o Implantador e a equipe não", () => {
    expect(veDinheiro("soe", acesso("super"))).toBe(true);
    expect(mexeDinheiro("soe", acesso("financeiro"))).toBe(true);
    for (const p of ["gestor_crm", "admin", "gestor_comercial", "comercial", "trafego"] as const)
      expect(veDinheiro("soe", acesso(p)), p).toBe(false);
  });
  it("quem só vê o departamento não mexe; empresa cliente não tem", () => {
    const ver = acesso("trafego", "propria", { financeiro: "ver" });
    expect([veDinheiro("soe", ver), mexeDinheiro("soe", ver)]).toEqual([true, false]);
    expect(veDinheiro("soe", acesso("financeiro", "cliente"))).toBe(false);
  });
  it("a equipe vê os próprios ganhos; instrutor, aluno e equipe de cliente não", () => {
    expect(veMeusGanhos("soe", acesso("trafego"))).toBe(true);
    for (const a of [acesso("instrutor"), acesso("aluno"), acesso("comercial", "cliente")])
      expect(veMeusGanhos("soe", a)).toBe(false);
  });
  it("Meus clientes é de quem cuida de cliente, e não do financeiro", () => {
    expect(veMeusClientes("soe", acesso("trafego"))).toBe(true);
    expect(veMeusClientes("soe", acesso("personalizado", "propria", { design: "mexer" }))).toBe(
      true,
    );
    expect(veMeusClientes("soe", acesso("financeiro"))).toBe(false);
  });
});

const cobranca = (x: Partial<Recebivel>): Recebivel => ({
  id: "r",
  origem: "contrato",
  empresa_id: "soe",
  cliente: "A",
  descricao: "Mensalidade",
  valor: 100,
  vence_em: "2027-01-10",
  paga_em: null,
  forma: null,
  cancelada_em: null,
  motivo: null,
  ...x,
});
const ganho = (x: Partial<Ganho>): Ganho => ({
  id: "g",
  empresa_id: "soe",
  email: "a@t.co",
  descricao: "Comissão: A",
  valor: 10,
  vence_em: "2027-01-10",
  situacao: "previsto",
  adiantado: false,
  competencia: null,
  pagar_ate: null,
  pago_em: null,
  decidido_por: null,
  observacao: null,
  forma: { atraso: "espera" },
  ...x,
});

describe("contas do mês", () => {
  it("no dia do vencimento ainda está aberta; no seguinte, vencida", () => {
    expect(situacaoDaCobranca(cobranca({}), "2027-01-10")).toBe("aberta");
    expect(situacaoDaCobranca(cobranca({}), "2027-01-11")).toBe("vencida");
  });
  it("separa recebido, a receber, vencido e a parte da equipe, em centavos", () => {
    const n = numerosDoMes(
      [
        cobranca({ valor: 0.1, paga_em: "2027-01-05" }),
        cobranca({ valor: 0.2, paga_em: "2027-01-06" }),
        cobranca({ valor: 50, paga_em: "2026-12-30" }),
        cobranca({ valor: 70, vence_em: "2027-01-20" }),
        cobranca({ valor: 30, vence_em: "2026-12-20" }),
        cobranca({ valor: 999, cancelada_em: "2027-01-02" }),
      ],
      [
        ganho({ situacao: "liberado", competencia: "2027-01-01" }),
        ganho({ situacao: "pago", competencia: "2027-01-01", valor: 5 }),
        ganho({ valor: 7 }),
      ],
      "2027-01",
      "2027-01-15",
    );
    expect(n).toEqual({ recebido: 0.3, aReceber: 70, vencido: 30, aPagar: 10, pago: 5 });
  });
  it("agrupa por pessoa e aponta o que espera a diretoria", () => {
    const contas = porPessoa([
      ganho({ email: "b@t.co" }),
      ganho({}),
      ganho({ situacao: "liberado", valor: 3 }),
    ]);
    expect(contas.map((c) => [c.email, c.previsto, c.liberado])).toEqual([
      ["a@t.co", 10, 3],
      ["b@t.co", 10, 0],
    ]);
    const decide = ganho({ forma: { atraso: "decide" } });
    expect(esperaDecisao(decide, "2027-01-11")).toBe(true);
    expect(esperaDecisao(decide, "2027-01-10")).toBe(false);
    expect(esperaDecisao(ganho({}), "2027-01-11")).toBe(false);
  });
});

describe("o que a pessoa digita", () => {
  const forma: FormaDigitada = {
    empresa_id: "soe",
    email: "a@t.co",
    tipo: "percentual",
    valor: "10",
    repete: "uma_vez",
    base: "proprias",
    atraso: "espera",
    observacao: " ",
    desde: "2027-01-01",
    ate: "",
  };
  it("forma: confere o valor e grava só o que o tipo aceita", () => {
    expect(faltaNaForma(forma)).toBeNull();
    expect(faltaNaForma({ ...forma, valor: "101" })).toMatch(/100/);
    expect(faltaNaForma({ ...forma, valor: "abc" })).toMatch(/valor/);
    expect(faltaNaForma({ ...forma, ate: "2026-12-31" })).toMatch(/fim/);
    expect(paraForma(forma)).toMatchObject({ valor: 10, base: "proprias", observacao: null });
    expect(
      paraForma({ ...forma, tipo: "fixo", valor: "1.500,50", repete: "todo_mes", atraso: "paga" }),
    ).toMatchObject({ valor: 1500.5, base: null, atraso: "espera", repete: "todo_mes" });
    expect(paraForma({ ...forma, tipo: "por_implantacao", repete: "todo_mes" }).repete).toBe(
      "uma_vez",
    );
    expect(
      resumoDaForma({ tipo: "percentual", valor: 10, repete: "uma_vez", base: "proprias" }),
    ).toBe("10% sobre as vendas que a pessoa fecha, só no primeiro pagamento");
  });
  const contrato: ContratoDigitado = {
    servico: "Tráfego",
    valor_fechamento: "1.000",
    fechamento_vence_em: "2027-01-10",
    mensalidade: "",
    primeira_mensalidade: "",
    abre_em: "2027-01-01",
    corta_em: "",
    observacao: "",
  };
  it("contrato: pede as datas dos valores; o do CRM vai sem valor", () => {
    expect(faltaNoContrato(contrato, false)).toBeNull();
    expect(faltaNoContrato({ ...contrato, fechamento_vence_em: "" }, false)).toMatch(/vence/);
    expect(faltaNoContrato({ ...contrato, mensalidade: "500" }, false)).toMatch(/mensalidade/);
    expect(faltaNoContrato({ ...contrato, valor_fechamento: "" }, false)).toMatch(/valor/);
    expect(faltaNoContrato({ ...contrato, valor_fechamento: "x" }, false)).toMatch(/valores/);
    expect(faltaNoContrato({ ...contrato, valor_fechamento: "" }, true)).toBeNull();
    expect(paraContrato(contrato, false)).toMatchObject({ valor_fechamento: 1000, mensalidade: 0 });
    expect(paraContrato(contrato, true)).toMatchObject({
      valor_fechamento: 0,
      fechamento_vence_em: null,
    });
  });
});

describe("Meus clientes", () => {
  const agora = new Date("2027-01-05T12:00:00Z");
  const cliente = (id: string, partes: [string, string, string | null][], empresa_id = "soe") =>
    ({
      id,
      nome: id,
      empresa_id,
      empresa: empresa_id,
      partes: partes.map(([nome, responsavel, feita_em]) => ({ nome, responsavel, feita_em })),
    }) as unknown as ClienteDaPessoa;
  const tarefa = (id: string, contato_id: string, responsavel: string, vence_em: string) =>
    ({ id, contato_id, responsavel, vence_em, empresa_id: "soe", feita_em: null }) as Tarefa;
  const lista = [
    cliente("calmo", [["Design", "eu", "2027-01-02"]]),
    cliente("urgente", [
      ["Tráfego pago", "eu", null],
      ["Design", "outro", null],
    ]),
    cliente("de-outro", [["Design", "outro", null]]),
  ];
  const tarefas = [
    tarefa("t2", "urgente", "eu", "2027-01-08T12:00:00Z"),
    tarefa("t1", "urgente", "eu", "2027-01-03T12:00:00Z"),
    tarefa("t3", "urgente", "outro", "2027-01-01T12:00:00Z"),
  ];
  it("mostra só o que é da pessoa, com o atrasado primeiro", () => {
    const r = meusClientes(lista, tarefas, "eu", () => true, agora);
    expect(r.map((c) => c.nome)).toEqual(["urgente", "calmo"]);
    expect(r[0]).toMatchObject({ servicos: ["Tráfego pago"], atrasadas: 1, ativo: true });
    expect(r[0]!.abertas.map((t) => t.id)).toEqual(["t1", "t2"]);
    expect(r[1]!.ativo).toBe(false);
  });
  it("quem vendeu vê o cliente que não tem parte dele; a equipe toda vê todos", () => {
    const vendido = meusClientes([lista[2]!], [], "vendedor", () => false, agora);
    expect(vendido.map((c) => c.servicos)).toEqual([["Design"]]);
    expect(meusClientes(lista, tarefas, null, () => true, agora)).toHaveLength(3);
  });
});
