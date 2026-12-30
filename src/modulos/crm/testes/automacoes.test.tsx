import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AGENTE_PADRAO,
  alcance,
  faltaNoAgente,
  linhaDoTempo,
  previa,
  resultadoDa,
} from "@/modulos/crm/regras/automacoes";
import { Automacoes } from "@/modulos/crm/telas/empresa/automacoes";

const dados = vi.hoisted(() => ({
  regras: [] as unknown[],
  fluxos: [] as unknown[],
  historico: [] as unknown[],
  tempo: null as unknown,
  agente: null as unknown,
  consumo: undefined as unknown,
  historicoDoTempo: [] as unknown[],
  campanhas: [] as unknown[],
  gravou: [] as unknown[],
}));

vi.mock("@/modulos/crm/dados/automacoes", () => {
  const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null });
  return {
    useAutomacoesDa: () => ok(dados.regras),
    useFluxosDa: () => ok(dados.fluxos),
    useHistoricoDasAutomacoes: () => ok(dados.historico),
    useTempoDa: () => ok(dados.tempo),
    useAgenteDa: () => ok(dados.agente),
    useConsumoDa: () => ok(dados.consumo),
    useHistoricoDoTempo: () => ok(dados.historicoDoTempo),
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
  useLimiteDa: () => ({ data: [{ espera_min: 20 }] }),
  useCamposDa: () => ({ data: [] }),
  useCanaisDa: () => ({
    data: [
      { id: "c1", nome: "Comercial", usa_mensagens: true },
      { id: "c2", nome: "Só ligações", usa_mensagens: false },
    ],
  }),
  useGravar: () => async (acao?: () => Promise<unknown>) => (await acao?.(), true),
}));

// O jsdom não tem: a caixinha de marcar mede o próprio tamanho e o seletor usa captura/rolagem.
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

const GERAL = {
  id: "a1",
  nome: "Geral",
  tipo: "boas_vindas" as const,
  texto: "Olá, {nome}!",
  fluxo_id: null,
  campanhas: null,
  ativa: false,
};

beforeEach(() => {
  dados.regras = [GERAL, { ...GERAL, id: "a2", nome: "Só Google", campanhas: ["k1"], ativa: true }];
  dados.fluxos = [
    { id: "f1", nome: "Triagem", passos: [] },
    { id: "f2", nome: "Suporte", passos: [] },
  ];
  dados.historico = [];
  dados.tempo = null;
  dados.agente = null;
  dados.consumo = undefined;
  dados.historicoDoTempo = [];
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

describe("histórico de quando ninguém responde", () => {
  const base = { id: "t", criado_em: "", contato: "Ana", de: null, para: null, motivo: null };
  it("lead que passou e lead que ficou", () => {
    expect(linhaDoTempo({ ...base, regra: "sem_contato", de: "a@x.co", para: "b@x.co" })).toEqual({
      regra: "Lead sem primeiro contato",
      resultado: "Passou de a@x.co para b@x.co",
    });
    expect(
      linhaDoTempo({ ...base, regra: "sem_contato", de: "a@x.co", motivo: "Não há outro" })
        .resultado,
    ).toBe("Não passou: Não há outro");
  });
  it("cliente esperando", () => {
    expect(linhaDoTempo({ ...base, regra: "sem_resposta", para: "a@x.co" })).toEqual({
      regra: "Cliente esperando resposta",
      resultado: "Tarefa para a@x.co. Gestor comercial avisado",
    });
    expect(
      linhaDoTempo({ ...base, regra: "sem_resposta", motivo: "Sem gestor comercial para avisar" })
        .resultado,
    ).toBe("Conversa sem atendente. Sem gestor comercial para avisar");
  });
});

describe("agente de IA", () => {
  const bom = { ...AGENTE_PADRAO, nome: "Assistente", saber: "Atendemos de segunda a sexta." };
  it("diz o que falta para salvar", () => {
    expect(faltaNoAgente(AGENTE_PADRAO)).toBe("Dê um nome ao agente.");
    expect(faltaNoAgente(bom)).toBeNull();
    expect(faltaNoAgente({ ...bom, saber: "", ligado: false })).toBeNull();
    expect(faltaNoAgente({ ...bom, saber: "curto", ligado: true })).toMatch(/Para ligar/);
    expect(faltaNoAgente({ ...bom, perguntas: [{ pergunta: " a " }] })).toMatch(/perguntas/);
    expect(faltaNoAgente({ ...bom, canais: [] })).toMatch(/ao menos um número/);
    expect(faltaNoAgente({ ...bom, max_conversa: 0 })).toMatch(/1 a 30/);
    expect(faltaNoAgente({ ...bom, max_dia: 5001 })).toMatch(/1 a 5000/);
  });
  it("sem nada salvo começa desligado e salva o que foi preenchido", async () => {
    render(<Automacoes empresa="soe" />);
    const secao = within(screen.getByRole("region", { name: "Agente de IA" }));
    const salvar = secao.getByRole("button", { name: "Salvar agente" }) as HTMLButtonElement;
    expect(salvar.disabled).toBe(true);
    expect(secao.getByText("Dê um nome ao agente.")).toBeTruthy();
    fireEvent.change(secao.getByLabelText("Nome do agente"), { target: { value: " Assistente " } });
    fireEvent.change(secao.getByLabelText("O que ele deve saber"), {
      target: { value: "Atendemos de segunda a sexta." },
    });
    fireEvent.click(secao.getByRole("button", { name: "Adicionar pergunta" }));
    expect(salvar.disabled).toBe(true);
    fireEvent.change(secao.getByLabelText("Pergunta 1"), { target: { value: " Qual cidade? " } });
    fireEvent.click(secao.getByRole("button", { name: "Adicionar pergunta" }));
    fireEvent.click(secao.getByRole("button", { name: "Tirar a pergunta 2" }));
    fireEvent.click(secao.getByRole("checkbox", { name: "Em todos os números de WhatsApp" }));
    expect(secao.queryByRole("checkbox", { name: "Só ligações" })).toBeNull();
    expect(salvar.disabled).toBe(true);
    fireEvent.click(secao.getByRole("checkbox", { name: "Comercial" }));
    fireEvent.click(secao.getByRole("switch", { name: "Ligar o agente de IA" }));
    fireEvent.click(salvar);
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        [
          "upsert",
          {
            empresa_id: "soe",
            nome: "Assistente",
            saber: "Atendemos de segunda a sexta.",
            perguntas: [{ pergunta: "Qual cidade?" }],
            canais: ["c1"],
            max_conversa: 10,
            max_dia: 200,
            ligado: true,
          },
        ],
      ]),
    );
  });
  it("mostra o agente salvo e até oito perguntas", () => {
    dados.agente = {
      ...bom,
      ligado: true,
      perguntas: Array.from({ length: 8 }, (_, i) => ({
        pergunta: `Pergunta de número ${i + 1}?`,
      })),
    };
    render(<Automacoes empresa="soe" />);
    const secao = within(screen.getByRole("region", { name: "Agente de IA" }));
    expect((secao.getByLabelText("Pergunta 8") as HTMLInputElement).value).toBe(
      "Pergunta de número 8?",
    );
    expect(secao.queryByRole("button", { name: "Adicionar pergunta" })).toBeNull();
    expect(
      secao.getByRole("switch", { name: "Ligar o agente de IA" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(secao.getByText(/não são enviados/)).toBeTruthy();
  });
});

describe("tela Automações", () => {
  it("sem nada salvo, mostra o horário padrão com as regras de tempo desligadas e salva", async () => {
    render(<Automacoes empresa="soe" />);
    const secao = within(screen.getByRole("region", { name: "Quando ninguém responde" }));
    expect((secao.getByLabelText("Abre às") as HTMLInputElement).value).toBe("08:00");
    expect(secao.getByRole("checkbox", { name: "Seg" }).getAttribute("aria-checked")).toBe("true");
    expect(secao.getByRole("checkbox", { name: "Dom" }).getAttribute("aria-checked")).toBe("false");
    expect(secao.getByText(/hoje 20 minutos/)).toBeTruthy();
    fireEvent.click(
      secao.getByRole("switch", { name: "Passar adiante o lead sem primeiro contato" }),
    );
    fireEvent.change(secao.getByLabelText("Minutos sem primeiro contato"), {
      target: { value: "30" },
    });
    fireEvent.click(secao.getByRole("checkbox", { name: "Sáb" }));
    fireEvent.click(secao.getByRole("button", { name: "Salvar regras de tempo" }));
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        [
          "upsert",
          {
            empresa_id: "soe",
            dias: [1, 2, 3, 4, 5, 6],
            abre: "08:00",
            fecha: "18:00",
            sem_contato: true,
            sem_contato_min: 30,
            sem_resposta: false,
          },
        ],
      ]),
    );
  });
  it("mostra o que está salvo e não deixa salvar horário impossível", () => {
    dados.tempo = {
      dias: [0, 6],
      abre: "09:30:00",
      fecha: "13:00:00",
      sem_contato: true,
      sem_contato_min: 45,
      sem_resposta: true,
    };
    render(<Automacoes empresa="soe" />);
    const secao = within(screen.getByRole("region", { name: "Quando ninguém responde" }));
    expect((secao.getByLabelText("Abre às") as HTMLInputElement).value).toBe("09:30");
    expect((secao.getByLabelText("Minutos sem primeiro contato") as HTMLInputElement).value).toBe(
      "45",
    );
    expect(
      secao
        .getByRole("switch", { name: "Avisar quando o cliente espera resposta" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    const salvar = secao.getByRole("button", {
      name: "Salvar regras de tempo",
    }) as HTMLButtonElement;
    expect(salvar.disabled).toBe(false);
    fireEvent.change(secao.getByLabelText("Fecha às"), { target: { value: "09:00" } });
    expect(salvar.disabled).toBe(true);
    expect(secao.getByText("A hora de fechar precisa ser depois da hora de abrir.")).toBeTruthy();
    fireEvent.change(secao.getByLabelText("Fecha às"), { target: { value: "13:00" } });
    fireEvent.click(secao.getByRole("checkbox", { name: "Dom" }));
    fireEvent.click(secao.getByRole("checkbox", { name: "Sáb" }));
    expect(salvar.disabled).toBe(true);
  });
  it("junta os dois históricos, do mais novo para o mais antigo", () => {
    dados.historico = [
      {
        id: "x1",
        automacao_id: "a1",
        criado_em: "2026-12-29T15:00:00Z",
        contato: "Ana Lead",
        resultado: "na_fila",
        motivo: null,
      },
    ];
    dados.historicoDoTempo = [
      {
        id: "t1",
        regra: "sem_contato",
        criado_em: "2026-12-29T15:30:00+00:00",
        contato: "Ana Lead",
        de: "a@x.co",
        para: "b@x.co",
        motivo: null,
      },
    ];
    render(<Automacoes empresa="soe" />);
    const linhas = screen.getAllByRole("row");
    expect(linhas).toHaveLength(3);
    expect(linhas[1]!.textContent).toContain(
      "Lead sem primeiro contatoPassou de a@x.co para b@x.co",
    );
    expect(linhas[2]!.textContent).toContain("GeralNa fila");
  });
  it("lista as regras com o alcance e liga pela chave", async () => {
    render(<Automacoes empresa="soe" />);
    const itens = within(screen.getByRole("list", { name: "Regras" })).getAllByRole("listitem");
    expect(itens[0]!.textContent).toContain("O lead chega por uma campanha · Todas as campanhas");
    expect(itens[1]!.textContent).toContain("O lead chega por uma campanha · Só: Google");
    fireEvent.click(screen.getByRole("switch", { name: "Ligar Geral" }));
    await vi.waitFor(() => expect(dados.gravou).toEqual([["update", "a1", { ativa: true }]]));
  });
  it("mostra o nome do fluxo na lista ou só 'Começa um fluxo' enquanto os fluxos carregam", () => {
    dados.regras = [
      {
        id: "a3",
        nome: "Entrada",
        tipo: "primeira_mensagem",
        texto: null,
        fluxo_id: "f1",
        campanhas: null,
        ativa: true,
      },
    ];
    dados.fluxos = [];
    const { rerender } = render(<Automacoes empresa="soe" />);
    const item = within(screen.getByRole("list", { name: "Regras" })).getByRole("listitem");
    expect(item.textContent).toContain("O cliente começa uma conversa");
    expect(item.textContent).toContain("Começa um fluxo");
    expect(item.textContent).not.toContain("Fluxo apagado");
    dados.fluxos = [{ id: "f1", nome: "Triagem", passos: [] }];
    rerender(<Automacoes empresa="soe" />);
    expect(item.textContent).toContain("Começa o fluxo: Triagem");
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
        [
          "insert",
          {
            empresa_id: "soe",
            nome: "Nova",
            tipo: "boas_vindas",
            texto: "Oi, {nome}!",
            fluxo_id: null,
            campanhas: null,
          },
        ],
      ]),
    );
  });
  it("cria regra para começar um fluxo, com texto nulo e fluxo preenchido", async () => {
    render(<Automacoes empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Nova regra" }));
    const janela = within(screen.getByRole("dialog"));
    fireEvent.change(janela.getByLabelText("Nome da regra"), {
      target: { value: " Boas-vindas com fluxo " },
    });
    fireEvent.click(janela.getByRole("radio", { name: "Começar um fluxo" }));
    expect(janela.queryByLabelText("Mensagem")).toBeNull();
    const salvar = janela.getByRole("button", { name: "Salvar" }) as HTMLButtonElement;
    expect(salvar.disabled).toBe(true);
    fireEvent.keyDown(janela.getByRole("combobox", { name: "Fluxo" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "Triagem" }));
    expect(salvar.disabled).toBe(false);
    fireEvent.click(salvar);
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        [
          "insert",
          {
            empresa_id: "soe",
            nome: "Boas-vindas com fluxo",
            tipo: "boas_vindas",
            texto: null,
            fluxo_id: "f1",
            campanhas: null,
          },
        ],
      ]),
    );
  });
  it("quando o cliente começa uma conversa, só aceita fluxo", async () => {
    render(<Automacoes empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Nova regra" }));
    const janela = within(screen.getByRole("dialog"));
    fireEvent.change(janela.getByLabelText("Nome da regra"), {
      target: { value: "Entrada WhatsApp" },
    });
    fireEvent.click(janela.getByRole("radio", { name: "O cliente começa uma conversa" }));
    expect(
      (janela.getByRole("radio", { name: "Enviar uma mensagem" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      janela.getByRole("radio", { name: "Começar um fluxo" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      janela.getByText("Quando o cliente começa uma conversa, a regra sempre começa um fluxo."),
    ).toBeTruthy();
    expect(janela.queryByRole("checkbox", { name: "Todas as campanhas" })).toBeNull();
    const salvar = janela.getByRole("button", { name: "Salvar" }) as HTMLButtonElement;
    expect(salvar.disabled).toBe(true);
    fireEvent.keyDown(janela.getByRole("combobox", { name: "Fluxo" }), { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "Suporte" }));
    expect(salvar.disabled).toBe(false);
    fireEvent.click(salvar);
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        [
          "insert",
          {
            empresa_id: "soe",
            nome: "Entrada WhatsApp",
            tipo: "primeira_mensagem",
            texto: null,
            fluxo_id: "f2",
            campanhas: null,
          },
        ],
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
        [
          "update",
          "a1",
          {
            nome: "Geral",
            tipo: "boas_vindas",
            texto: "Olá, {nome}!",
            fluxo_id: null,
            campanhas: ["k2"],
          },
        ],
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
  it("mostra o consumo do mês a quem o banco deixa ver, e avisa quando o limite acaba", () => {
    render(<Automacoes empresa="soe" />);
    expect(screen.queryByRole("region", { name: "Consumo do mês" })).toBeNull();
    dados.consumo = [
      { recurso: "mensagens", limite: 5000, usado: 1200 },
      { recurso: "disparos", limite: null, usado: 0 },
      { recurso: "tokens_ia", limite: 1000, usado: 1000 },
    ];
    render(<Automacoes empresa="soe" />);
    const secao = within(screen.getByRole("region", { name: "Consumo do mês" }));
    expect(secao.getByText("1.200 de 5.000")).toBeTruthy();
    expect(secao.getByText("1.000 de 1.000")).toBeTruthy();
    expect(secao.getAllByText("O limite deste mês acabou.")).toHaveLength(1);
    dados.consumo = undefined;
  });
  it("sem regra e sem histórico, diz isso", () => {
    dados.regras = [];
    render(<Automacoes empresa="soe" />);
    expect(screen.getByText("Nenhuma regra criada.")).toBeTruthy();
    expect(screen.getByText("Nenhuma regra rodou ainda.")).toBeTruthy();
  });
});
