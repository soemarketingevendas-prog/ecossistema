import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { telasDa } from "@/modulos/crm/regras/menu";
import {
  contas,
  lerReais,
  periodoDe,
  somar,
  type Trafego as Dados,
} from "@/modulos/crm/regras/trafego";
import { Trafego } from "@/modulos/crm/telas/empresa/trafego";

const m = vi.hoisted(() => ({
  dados: null as unknown,
  pedidos: [] as string[][],
  rpc: vi.fn(async () => ({ data: null, error: null })),
}));
vi.mock("@/modulos/crm/dados/trafego", () => ({
  useTrafego: (_e: string, de: string, ate: string) => {
    m.pedidos.push([de, ate]);
    return { data: m.dados, isPending: false, isError: false };
  },
}));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  banco: { rpc: m.rpc },
  useGravar: () => async (acao: () => Promise<{ error: unknown }>) => !(await acao()).error,
  useFunisDa: () => ({}),
  useNegociosDa: () => ({}),
}));

const linha = {
  campanha_id: "c1",
  canal: "Meta",
  visitas: 200,
  cliques: 12,
  leads: 10,
  abertas: 6,
  vendas: 2,
  valor: 3000,
  investimento: 500,
  anuncios: [{ grupo: "Verão", anuncio: "Vídeo 1", leads: 4, abertas: 2, vendas: 1, valor: 1500 }],
};
const dados: Dados = {
  campanhas: [
    { id: "c1", nome: "Campanha A", ativa: true },
    { id: "c2", nome: "Parada com movimento", ativa: false },
    { id: "c3", nome: "Parada sem nada", ativa: false },
  ],
  linhas: [
    linha,
    {
      ...linha,
      canal: "Site",
      visitas: 50,
      cliques: 0,
      leads: 2,
      abertas: 2,
      vendas: 0,
      valor: 0,
      investimento: 0,
      anuncios: [],
    },
    {
      ...linha,
      campanha_id: "c2",
      leads: 1,
      abertas: 1,
      vendas: 0,
      valor: 0,
      investimento: 0,
      anuncios: [],
    },
  ],
  investimentos: [{ campanha_id: "c1", canal: "Meta", mes: "2026-12-01", valor: 500 }],
};
const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome });

beforeEach(() => {
  m.dados = structuredClone(dados);
  m.pedidos = [];
  m.rpc.mockClear();
});

describe("contas do painel de tráfego", () => {
  it("custo por lead, por venda e retorno; vazios sem investimento", () => {
    expect(contas(linha)).toEqual({ porLead: 50, porVenda: 250, retorno: 6 });
    expect(contas({ ...linha, investimento: 0 })).toEqual({
      porLead: null,
      porVenda: null,
      retorno: null,
    });
    expect(contas({ ...linha, leads: 0, vendas: 0, valor: 0 })).toEqual({
      porLead: null,
      porVenda: null,
      retorno: 0,
    });
    expect(somar(dados.linhas)).toMatchObject({
      visitas: 450,
      leads: 13,
      vendas: 2,
      valor: 3000,
      investimento: 500,
    });
  });

  it("períodos", () => {
    expect(periodoDe("mes", "2026-12-28")).toEqual({ de: "2026-12-01", ate: "2026-12-28" });
    expect(periodoDe("passado", "2026-12-28")).toEqual({ de: "2026-11-01", ate: "2026-11-30" });
    expect(periodoDe("passado", "2027-01-05")).toEqual({ de: "2026-12-01", ate: "2026-12-31" });
    expect(periodoDe("7", "2026-12-03")).toEqual({ de: "2026-11-27", ate: "2026-12-03" });
    expect(periodoDe("30", "2026-12-30")).toEqual({ de: "2026-12-01", ate: "2026-12-30" });
  });

  it("lê o valor digitado", () => {
    expect(lerReais("1.250,50")).toBe(1250.5);
    expect(lerReais("R$ 300")).toBe(300);
    expect(lerReais("1250.5")).toBe(1250.5);
    expect(lerReais("0")).toBe(0);
    for (const ruim of ["", "abc", "-5", "1,2,3", "1.25.0,00", "12,345"])
      expect(lerReais(ruim)).toBeNull();
  });
});

describe("tela Tráfego", () => {
  it("aparece no menu só para quem cuida da captação", () => {
    const tem = (perfil: Perfil) =>
      telasDa(
        "soe",
        montarAcesso("eu@exemplo.com", [
          {
            empresa_id: "soe",
            nome: "SOE",
            tipo: "propria",
            perfil,
            marca: null,
            modulos: ["crm"],
            setores: [],
          } as unknown as LinhaAcesso,
        ]),
      ).some((t) => t.tela === "trafego");
    for (const p of ["admin", "socio", "gestor_comercial", "trafego"] as Perfil[])
      expect(tem(p)).toBe(true);
    for (const p of ["comercial", "cs", "financeiro", "suporte"] as Perfil[])
      expect(tem(p)).toBe(false);
  });

  it("mostra os números por campanha e origem, com e sem investimento", () => {
    render(<Trafego empresa="soe" />);
    const meta = screen.getAllByRole("row", { name: /^Meta/ })[0]!;
    const texto = meta.textContent!.replace(/\u00a0/g, " ");
    for (const t of ["200", "R$ 3.000,00", "R$ 500,00", "R$ 50,00", "R$ 250,00", "6x"])
      expect(texto).toContain(t);
    const site = screen.getByRole("row", { name: /^Site/ });
    expect(within(site).getAllByText("—")).toHaveLength(4);
    expect(screen.getByRole("row", { name: /^Total/ }).textContent).toContain("12");
    expect(screen.getByText("Parada com movimento")).toBeTruthy();
    expect(screen.queryByText("Parada sem nada")).toBeNull();
    expect(screen.queryByText(/Verão/)).toBeNull();
    fireEvent.click(botao("Ver anúncios"));
    expect(screen.getByText("Verão · Vídeo 1")).toBeTruthy();
  });

  it("guarda o investimento da origem e do mês", async () => {
    render(<Trafego empresa="soe" />);
    fireEvent.click(botao("Investimento de Campanha A"));
    const valor = screen.getByLabelText("Valor investido (R$)");
    expect(valor).toHaveProperty("value", m.pedidos[0]![1]!.startsWith("2026-12") ? "500,00" : "");
    const salvar = botao("Salvar");
    fireEvent.change(valor, { target: { value: "abc" } });
    expect(salvar).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Mês"), { target: { value: "2026-11" } });
    expect(valor).toHaveProperty("value", "");
    fireEvent.change(valor, { target: { value: "1.250,50" } });
    fireEvent.click(salvar);
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("salvar_investimento", {
        p_campanha: "c1",
        p_canal: "Meta",
        p_mes: "2026-11-01",
        p_valor: 1250.5,
      }),
    );
  });

  it("sem campanha, avisa", () => {
    m.dados = { campanhas: [], linhas: [], investimentos: [] };
    render(<Trafego empresa="soe" />);
    expect(screen.getByText(/Nenhuma campanha nesta empresa/)).toBeTruthy();
  });
});
