import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Automacao } from "@/modulos/crm/regras/automacoes";
import type { Fluxo, Passo } from "@/modulos/crm/regras/fluxos";
import { Fluxos } from "@/modulos/crm/telas/empresa/fluxos";

const dados = vi.hoisted(() => ({
  fluxos: [] as Fluxo[],
  regras: [] as Automacao[],
  campanhas: [] as { id: string; nome: string }[],
  etiquetas: [] as { id: string; nome: string; grupo: string | null; cor: string | null }[],
  funis: [] as {
    id: string;
    nome: string;
    ordem: number;
    modelo: string | null;
    etapas: {
      id: string;
      chave: string;
      nome: string;
      ordem: number;
      tipo: "aberta" | "ganha" | "perdida";
      automatica: boolean;
      exige_data: boolean;
    }[];
    checklist: never[];
  }[],
  gravou: [] as unknown[],
}));

vi.mock("@/modulos/crm/dados/automacoes", () => {
  const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null });
  return {
    useAutomacoesDa: () => ok(dados.regras),
    useFluxosDa: () => ok(dados.fluxos),
  };
});
vi.mock("@/modulos/crm/dados/captacao", () => ({
  useCaptacao: () => ({ data: { campanhas: dados.campanhas } }),
}));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  banco: {
    from: () => ({
      insert: async (l: unknown) => (dados.gravou.push(["insert", l]), { error: null }),
      upsert: async (l: unknown) => (dados.gravou.push(["upsert", l]), { error: null }),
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
  useEtiquetasDa: () => ({ data: dados.etiquetas }),
  useFunisDa: () => ({ data: dados.funis }),
  useGravar: () => async (acao?: () => Promise<unknown>) => (await acao?.(), true),
}));

// O jsdom não tem: a caixinha mede o próprio tamanho e o seletor usa captura/rolagem.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};
Element.prototype.hasPointerCapture = () => false;
Element.prototype.releasePointerCapture = () => {};

const PASSOS_EXEMPLO: Passo[] = [
  { id: "p1", tipo: "mensagem", texto: "Oi, {nome}!", vai: "p2" },
  {
    id: "p2",
    tipo: "pergunta",
    texto: "Como posso ajudar?",
    opcoes: [{ texto: "Quero conhecer", vai: "p3" }, { texto: "Falar com alguém" }],
  },
  { id: "p3", tipo: "mensagem", texto: "Ótimo! Vou te contar mais." },
];

const FLUXO_LIGADO: Fluxo = {
  id: "f1",
  nome: "Atendimento inicial",
  passos: PASSOS_EXEMPLO,
};

const FLUXO_SOLTO: Fluxo = {
  id: "f2",
  nome: "Pós-venda",
  passos: [{ id: "s1", tipo: "mensagem", texto: "Como foi o atendimento?" }],
};

const REGRA_ATIVA: Automacao = {
  id: "a1",
  nome: "Entrada WhatsApp",
  tipo: "primeira_mensagem",
  texto: null,
  fluxo_id: "f1",
  campanhas: null,
  ativa: true,
};

beforeEach(() => {
  dados.fluxos = [FLUXO_LIGADO, FLUXO_SOLTO];
  dados.regras = [REGRA_ATIVA];
  dados.campanhas = [{ id: "k1", nome: "Google" }];
  dados.etiquetas = [{ id: "et1", nome: "Quente", grupo: "Temperatura", cor: null }];
  dados.funis = [
    {
      id: "fun1",
      nome: "Vendas",
      ordem: 0,
      modelo: "venda",
      etapas: [
        {
          id: "ep1",
          chave: "qualificado",
          nome: "Qualificado",
          ordem: 0,
          tipo: "aberta",
          automatica: false,
          exige_data: false,
        },
      ],
      checklist: [],
    },
  ];
  dados.gravou = [];
});

const botao = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

describe("tela Fluxos", () => {
  it("lista fluxos ligado e desligado e desabilita apagar quando uma automação usa", async () => {
    render(<Fluxos empresa="soe" />);
    const itens = within(screen.getByRole("list", { name: "Fluxos" })).getAllByRole("listitem");
    expect(itens).toHaveLength(2);
    expect(itens[0]!.textContent).toContain("Atendimento inicial");
    expect(itens[0]!.textContent).toContain("Ligado");
    expect(itens[0]!.textContent).toContain("3 passos · Usado por: Entrada WhatsApp");
    expect(itens[0]!.textContent).toContain("Em uso por uma automação");
    expect(botao("Apagar Atendimento inicial").disabled).toBe(true);

    expect(itens[1]!.textContent).toContain("Pós-venda");
    expect(itens[1]!.textContent).toContain("Desligado");
    expect(itens[1]!.textContent).toContain("1 passo");
    const apagarSolto = botao("Apagar Pós-venda");
    expect(apagarSolto.disabled).toBe(false);

    fireEvent.click(apagarSolto);
    expect(dados.gravou).toEqual([]);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Apagar" }));
    await vi.waitFor(() => expect(dados.gravou).toEqual([["delete", "f2"]]));
  });

  it("cria um fluxo e grava empresa_id, nome e passos", async () => {
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Novo fluxo"));
    const salvar = botao("Salvar fluxo");
    expect(salvar.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Nome do fluxo"), {
      target: { value: " Triagem comercial " },
    });
    expect(salvar.disabled).toBe(false);
    fireEvent.click(salvar);
    await vi.waitFor(() => {
      expect(dados.gravou).toHaveLength(1);
      expect(screen.getByRole("button", { name: "Novo fluxo" })).toBeTruthy();
    });

    const [operacao, linha] = dados.gravou[0] as [
      string,
      { empresa_id: string; nome: string; passos: Passo[] },
    ];
    expect(operacao).toBe("insert");
    expect(linha.empresa_id).toBe("soe");
    expect(linha.nome).toBe("Triagem comercial");
    expect(linha.passos).toHaveLength(2);
    expect(linha.passos[0]).toMatchObject({
      tipo: "mensagem",
      texto: "Oi, {nome}! Obrigado pelo contato.",
      vai: linha.passos[1]?.id,
    });
    expect(linha.passos[1]).toMatchObject({
      tipo: "pergunta",
      texto: "Como posso ajudar?",
      opcoes: [{ texto: "Quero conhecer" }, { texto: "Falar com alguém" }],
    });
  });

  it("adiciona e tira um passo", () => {
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Abrir Pós-venda"));
    expect(screen.getByRole("article", { name: "Passo 1: Enviar mensagem" })).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Passo 2: Enviar mensagem" })).toBeNull();

    fireEvent.keyDown(botao("Adicionar passo depois do passo 1"), { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "Enviar mensagem" }));
    expect(screen.getByRole("article", { name: "Passo 2: Enviar mensagem" })).toBeTruthy();

    fireEvent.click(botao("Tirar passo 2"));
    expect(screen.queryByRole("article", { name: "Passo 2: Enviar mensagem" })).toBeNull();
    expect(screen.getByRole("article", { name: "Passo 1: Enviar mensagem" })).toBeTruthy();
  });

  it("pergunta com opções: mínimo de 2, adiciona e confirma ao tirar com caminho", async () => {
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Abrir Atendimento inicial"));
    expect(screen.getByRole("status").textContent).toBe(
      "Este fluxo está ligado. Ao salvar, a mudança vale na hora, também para quem está no meio da conversa.",
    );

    expect(botao("Tirar opção 1 do passo 2").disabled).toBe(true);
    expect(botao("Tirar opção 2 do passo 2").disabled).toBe(true);
    expect(screen.getByRole("article", { name: "Passo 3: Enviar mensagem" })).toBeTruthy();

    fireEvent.click(botao("Adicionar opção"));
    expect(screen.getByLabelText("Opção 3 do passo 2")).toBeTruthy();
    const tirarOpcao1 = botao("Tirar opção 1 do passo 2");
    expect(tirarOpcao1.disabled).toBe(false);

    fireEvent.click(tirarOpcao1);
    const janela = within(screen.getByRole("dialog"));
    expect(janela.getByText("Tirar a opção 1 do passo 2")).toBeTruthy();
    expect(janela.getByText("Os passos ligados só a esta opção somem junto com ela.")).toBeTruthy();

    fireEvent.click(janela.getByRole("button", { name: "Tirar opção" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("article", { name: "Passo 3: Enviar mensagem" })).toBeNull();
    expect(botao("Tirar opção 1 do passo 2").disabled).toBe(true);
  });

  it("liga com 'Ir para o passo N' e desfaz", () => {
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Abrir Atendimento inicial"));

    fireEvent.keyDown(botao("Adicionar passo depois do passo 3"), { key: "Enter" });
    expect(screen.queryByRole("menuitem", { name: "Ir para o passo 3" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Ir para o passo 2" }));
    expect(screen.getByText("Continua no passo 2")).toBeTruthy();

    fireEvent.click(botao("Desfazer ligação com o passo 2"));
    expect(screen.queryByText("Continua no passo 2")).toBeNull();
    expect(screen.getByRole("button", { name: "Adicionar passo depois do passo 3" })).toBeTruthy();
  });

  it("bloqueia salvar e mostra o motivo escrito", () => {
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Novo fluxo"));
    const salvar = botao("Salvar fluxo");
    expect(salvar.disabled).toBe(true);
    expect(screen.getByText("Dê um nome ao fluxo.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nome do fluxo"), { target: { value: "Triagem" } });
    expect(salvar.disabled).toBe(false);

    fireEvent.change(screen.getByLabelText("Mensagem do passo 1"), { target: { value: "  " } });
    expect(salvar.disabled).toBe(true);
    expect(screen.getByText("Escreva o texto de todas as mensagens.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Mensagem do passo 1"), { target: { value: "Oi!" } });
    fireEvent.change(screen.getByLabelText("Opção 2 do passo 2"), {
      target: { value: "Quero conhecer" },
    });
    expect(salvar.disabled).toBe(true);
    expect(screen.getByText("Há opções repetidas na mesma pergunta.")).toBeTruthy();
  });

  it("liga o gatilho pela seção 'Começa quando'", async () => {
    dados.regras = [{ ...REGRA_ATIVA, ativa: false }];
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Abrir Atendimento inicial"));

    const secao = within(screen.getByRole("region", { name: "Começa quando" }));
    expect(secao.getByText("Entrada WhatsApp")).toBeTruthy();
    expect(secao.getByText("Desligada")).toBeTruthy();
    fireEvent.click(secao.getByRole("switch", { name: "Ligar Entrada WhatsApp" }));
    await vi.waitFor(() => expect(dados.gravou).toEqual([["update", "a1", { ativa: true }]]));
  });

  it("pede confirmação ao sair com mudança sem salvar", async () => {
    render(<Fluxos empresa="soe" />);
    fireEvent.click(botao("Abrir Pós-venda"));
    fireEvent.click(botao("Voltar"));
    expect(screen.getByRole("list", { name: "Fluxos" })).toBeTruthy();

    fireEvent.click(botao("Abrir Pós-venda"));
    fireEvent.change(screen.getByLabelText("Nome do fluxo"), {
      target: { value: "Pós-venda editado" },
    });
    fireEvent.click(botao("Voltar"));

    const janela = within(screen.getByRole("dialog"));
    expect(janela.getByText("Sair sem salvar?")).toBeTruthy();
    expect(janela.getByText("As mudanças feitas neste fluxo serão perdidas.")).toBeTruthy();
    fireEvent.click(janela.getByRole("button", { name: "Voltar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText("Nome do fluxo")).toBeTruthy();

    fireEvent.click(botao("Voltar"));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Sair sem salvar" }),
    );
    await vi.waitFor(() => expect(screen.getByRole("list", { name: "Fluxos" })).toBeTruthy());
  });
});
