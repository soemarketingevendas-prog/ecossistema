import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { alcance, previa, resultadoDa } from "@/modulos/crm/regras/automacoes";
import { Automacoes } from "@/modulos/crm/telas/empresa/automacoes";

const dados = vi.hoisted(() => ({
  regras: [] as unknown[],
  historico: [] as unknown[],
  campanhas: [] as unknown[],
  gravou: [] as unknown[],
}));

vi.mock("@/modulos/crm/dados/automacoes", () => {
  const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null });
  return {
    useAutomacoesDa: () => ok(dados.regras),
    useHistoricoDasAutomacoes: () => ok(dados.historico),
  };
});
vi.mock("@/modulos/crm/dados/captacao", () => ({
  useCaptacao: () => ({ data: { campanhas: dados.campanhas } }),
}));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  banco: {
    from: () => ({
      insert: async (l: unknown) => (dados.gravou.push(["insert", l]), { error: null }),
      update: (l: unknown) => ({
        eq: async (_: string, id: string) => (
          dados.gravou.push(["update", id, l]),
          { error: null }
        ),
      }),
      delete: () => ({
        eq: async (_: string, id: string) => (dados.gravou.push(["delete", id]), { error: null }),
      }),
    }),
  },
  useGravar: () => async (acao?: () => Promise<unknown>) => (await acao?.(), true),
}));

// O jsdom não tem: a caixinha de marcar mede o próprio tamanho.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const GERAL = { id: "a1", nome: "Geral", texto: "Olá, {nome}!", campanhas: null, ativa: false };

beforeEach(() => {
  dados.regras = [GERAL, { ...GERAL, id: "a2", nome: "Só Google", campanhas: ["k1"], ativa: true }];
  dados.historico = [];
  dados.campanhas = [
    { id: "k1", nome: "Google" },
    { id: "k2", nome: "Meta" },
  ];
  dados.gravou = [];
});

describe("regras das automações", () => {
  it("{nome} vira o primeiro nome, em todos os lugares", () => {
    expect(previa("Oi {nome}. Tudo bem, {nome}?", "  Maria  Silva ")).toBe(
      "Oi Maria. Tudo bem, Maria?",
    );
    expect(previa("Sem nome", "Maria")).toBe("Sem nome");
  });
  it("diz para quais campanhas a regra vale", () => {
    expect(alcance({ campanhas: null }, [])).toBe("Todas as campanhas");
    expect(alcance({ campanhas: ["k2", "k1"] }, dados.campanhas as never)).toBe("Só: Google, Meta");
    expect(alcance({ campanhas: ["apagada"] }, dados.campanhas as never)).toBe(
      "Nenhuma campanha que ainda exista",
    );
  });
  it("escreve o resultado com o motivo", () => {
    expect(resultadoDa({ resultado: "na_fila", motivo: null })).toBe("Na fila");
    expect(resultadoDa({ resultado: "nao_enviou", motivo: "Sem WhatsApp" })).toBe(
      "Não enviou: Sem WhatsApp",
    );
    expect(resultadoDa({ resultado: "falhou", motivo: "Número errado" })).toBe(
      "Falhou: Número errado",
    );
  });
});

describe("tela Automações", () => {
  it("lista as regras com o alcance e liga pela chave", async () => {
    render(<Automacoes empresa="soe" />);
    const itens = within(screen.getByRole("list", { name: "Regras" })).getAllByRole("listitem");
    expect(itens[0]!.textContent).toContain("Todas as campanhas");
    expect(itens[1]!.textContent).toContain("Só: Google");
    fireEvent.click(screen.getByRole("switch", { name: "Ligar Geral" }));
    await vi.waitFor(() => expect(dados.gravou).toEqual([["update", "a1", { ativa: true }]]));
  });
  it("cria a regra desligada, para todas as campanhas", async () => {
    render(<Automacoes empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Nova regra" }));
    const janela = within(screen.getByRole("dialog"));
    const salvar = janela.getByRole("button", { name: "Salvar" });
    expect((salvar as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(janela.getByLabelText("Nome da regra"), { target: { value: " Nova " } });
    fireEvent.change(janela.getByLabelText("Mensagem"), { target: { value: "Oi, {nome}!" } });
    expect(janela.getByText("Oi, Maria!")).toBeTruthy();
    fireEvent.click(salvar);
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        ["insert", { empresa_id: "soe", nome: "Nova", texto: "Oi, {nome}!", campanhas: null }],
      ]),
    );
  });
  it("só de algumas campanhas: exige escolher ao menos uma", async () => {
    render(<Automacoes empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Mudar Geral" }));
    const janela = within(screen.getByRole("dialog"));
    fireEvent.click(janela.getByRole("checkbox", { name: "Todas as campanhas" }));
    const salvar = janela.getByRole("button", { name: "Salvar" }) as HTMLButtonElement;
    expect(salvar.disabled).toBe(true);
    fireEvent.click(janela.getByRole("checkbox", { name: "Meta" }));
    expect(salvar.disabled).toBe(false);
    fireEvent.click(salvar);
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        ["update", "a1", { nome: "Geral", texto: "Olá, {nome}!", campanhas: ["k2"] }],
      ]),
    );
  });
  it("tira a regra depois de confirmar", async () => {
    render(<Automacoes empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Tirar Só Google" }));
    expect(dados.gravou).toEqual([]);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tirar" }));
    await vi.waitFor(() => expect(dados.gravou).toEqual([["delete", "a2"]]));
  });
  it("mostra o histórico com o nome da regra e o motivo", () => {
    dados.historico = [
      {
        id: "x1",
        automacao_id: "a2",
        criado_em: "2026-12-29T15:00:00Z",
        contato: "Ana Lead",
        resultado: "nao_enviou",
        motivo: "A empresa não tem WhatsApp ligado",
      },
    ];
    render(<Automacoes empresa="soe" />);
    const linha = screen.getAllByRole("row")[1]!.textContent;
    expect(linha).toContain("29/12/2026 12:00");
    expect(linha).toContain("Ana Lead");
    expect(linha).toContain("Só Google");
    expect(linha).toContain("Não enviou: A empresa não tem WhatsApp ligado");
  });
  it("sem regra e sem histórico, diz isso", () => {
    dados.regras = [];
    render(<Automacoes empresa="soe" />);
    expect(screen.getByText("Nenhuma regra criada.")).toBeTruthy();
    expect(screen.getByText("Nenhuma regra rodou ainda.")).toBeTruthy();
  });
});
