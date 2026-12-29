import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { Inbox } from "@/modulos/crm/telas/empresa/inbox";

const dados = vi.hoisted(() => ({
  conversas: [] as unknown[],
  mensagens: [] as unknown[],
  respostas: [] as unknown[],
  limite: [] as unknown[],
  quadro: [] as unknown[],
  rpc: vi.fn(async () => ({ data: null, error: null })),
  gravou: [] as unknown[],
}));

vi.mock("@/modulos/crm/telas/empresa/chamada", () => ({ useLigar: () => vi.fn() }));
vi.mock("@/modulos/crm/telas/empresa/arquivo", () => ({
  Anexo: () => null,
  ArquivoDaMensagem: () => null,
  Gravador: () => null,
}));
vi.mock("@/modulos/crm/dados/empresa", () => {
  const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null });
  const tabela = () => ({
    insert: async (l: unknown) => (dados.gravou.push(["insert", l]), { error: null }),
    upsert: async (l: unknown) => (dados.gravou.push(["upsert", l]), { error: null }),
    update: (l: unknown) => ({
      eq: async (_: string, id: string) => (dados.gravou.push(["update", id, l]), { error: null }),
    }),
    delete: () => ({
      eq: async (_: string, id: string) => (dados.gravou.push(["delete", id]), { error: null }),
    }),
  });
  return {
    banco: { rpc: dados.rpc, from: tabela },
    useConversasDa: () => ok(dados.conversas),
    useMensagens: () => ok(dados.mensagens),
    useRespostasDa: () => ok(dados.respostas),
    useLimiteDa: () => ok(dados.limite),
    useQuadroDa: () => ok(dados.quadro),
    useAtendentesDa: () => ok(["eu@exemplo.com", "bia@exemplo.com"]),
    useSetoresDa: () => ok([{ id: "s1", nome: "Pós-venda" }]),
    useNegociosDa: () => ok([]),
    useFunisDa: () => ok([]),
    useGravar: () => async (acao?: () => Promise<unknown>) => (await acao?.(), true),
    subirArquivo: vi.fn(),
    whatsapp: vi.fn(),
  };
});

const conversa = (id: string, nome: string, mais: object = {}) => ({
  id,
  canal_id: "k1",
  contato_id: `c-${id}`,
  atendente: null,
  situacao: "pendente",
  nao_lidas: 0,
  ultima_mensagem_em: "2026-12-28T12:00:00Z",
  contato: { id: `c-${id}`, nome, telefone: null },
  canal: { nome: "Comercial", situacao: "ligado", tipo: "whatsapp_qr" },
  mensagens: [],
  ...mais,
});
const abrir = vi.fn();
const tela = (aberta?: string, perfil: Perfil = "comercial") =>
  render(
    <AcessoProvider
      value={montarAcesso("eu@exemplo.com", [
        {
          empresa_id: "soe",
          nome: "SOE",
          tipo: "propria",
          perfil,
          marca: null,
          modulos: ["crm", "conversas"],
          setores: [],
          departamentos: {},
        } as unknown as LinhaAcesso,
      ])}
    >
      <Inbox empresa="soe" aberta={aberta} abrir={abrir} />
    </AcessoProvider>,
  );
const nomes = () =>
  within(screen.getByRole("region", { name: "Conversas" }))
    .getAllByRole("listitem")
    .map((li) => li.textContent);

beforeEach(() => {
  // O navegador de teste não rola a lista.
  Element.prototype.scrollTo = () => undefined;
  dados.conversas = [
    conversa("a", "Ana Livre"),
    conversa("b", "Beto Meu", { atendente: "eu@exemplo.com", situacao: "aberta" }),
    conversa("c", "Caio Encerrado", { atendente: null, situacao: "encerrada" }),
    conversa("d", "Dora Da Bia", { atendente: "bia@exemplo.com", situacao: "aberta" }),
  ];
  dados.mensagens = [];
  dados.respostas = [
    { id: "r1", titulo: "Boas-vindas", texto: "Olá! Como posso ajudar?" },
    { id: "r2", titulo: "Horário", texto: "Das 8h às 18h." },
  ];
  dados.limite = [];
  dados.quadro = [];
  dados.gravou = [];
  dados.rpc.mockClear();
});

describe("filtros do Inbox", () => {
  it("Sem atendente e Encerradas separam a lista", () => {
    tela();
    expect(nomes()).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Sem atendente" }));
    expect(nomes().join()).toContain("Ana Livre");
    expect(nomes()).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Encerradas" }));
    expect(nomes().join()).toContain("Caio Encerrado");
    expect(nomes()).toHaveLength(1);
  });
});

describe("respostas rápidas", () => {
  it("a barra mostra a lista e a escolha preenche o campo, sem enviar", () => {
    tela("b");
    const campo = screen.getByLabelText("Mensagem");
    expect(screen.queryByRole("list", { name: "Respostas rápidas" })).toBeNull();
    fireEvent.change(campo, { target: { value: "/hor" } });
    const lista = screen.getByRole("list", { name: "Respostas rápidas" });
    expect(within(lista).getAllByRole("button")).toHaveLength(1);
    fireEvent.click(within(lista).getByRole("button", { name: /Horário/ }));
    expect(campo).toHaveProperty("value", "Das 8h às 18h.");
    expect(screen.queryByRole("list", { name: "Respostas rápidas" })).toBeNull();
    expect(dados.gravou).toHaveLength(0);
  });
  it("Enter com a lista aberta escolhe a primeira em vez de mandar a barra", () => {
    tela("b");
    const campo = screen.getByLabelText("Mensagem");
    fireEvent.change(campo, { target: { value: "/boas" } });
    fireEvent.submit(campo.closest("form")!);
    expect(campo).toHaveProperty("value", "Olá! Como posso ajudar?");
    expect(dados.gravou).toHaveLength(0);
  });
  it("só a direção e o gestor comercial abrem a janela de respostas", async () => {
    const { unmount } = tela();
    expect(screen.queryByRole("button", { name: "Respostas rápidas" })).toBeNull();
    unmount();
    tela(undefined, "gestor_comercial");
    fireEvent.click(screen.getByRole("button", { name: "Respostas rápidas" }));
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: " Preço " } });
    fireEvent.change(screen.getByLabelText("Texto"), { target: { value: "A partir de R$ 397." } });
    fireEvent.submit(screen.getByLabelText("Título").closest("form")!);
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([
        ["insert", { empresa_id: "soe", titulo: "Preço", texto: "A partir de R$ 397." }],
      ]),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mudar Horário" }));
    fireEvent.change(screen.getByLabelText("Texto"), { target: { value: "Das 9h às 17h." } });
    fireEvent.submit(screen.getByLabelText("Título").closest("form")!);
    await vi.waitFor(() =>
      expect(dados.gravou[1]).toEqual([
        "update",
        "r2",
        { titulo: "Horário", texto: "Das 9h às 17h." },
      ]),
    );
  });
});

describe("transferir pela tela", () => {
  it("pede para quem e o motivo, e manda ao banco", async () => {
    tela("b");
    fireEvent.click(screen.getByRole("button", { name: "Transferir" }));
    const botao = screen.getAllByRole("button", { name: "Transferir" }).at(-1)!;
    expect(botao).toHaveProperty("disabled", true);
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Para quem" }), { key: "Enter" });
    // Quem já atende não aparece para receber a própria conversa.
    expect(screen.queryByRole("option", { name: "eu@exemplo.com" })).toBeNull();
    expect(screen.getByRole("option", { name: "Pós-venda" })).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "bia@exemplo.com" }));
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: " Pediu a Bia " } });
    fireEvent.submit(screen.getByLabelText("Motivo").closest("form")!);
    await vi.waitFor(() =>
      expect(dados.rpc).toHaveBeenCalledWith("transferir_conversa", {
        p_conversa: "b",
        p_setor: null,
        p_atendente: "bia@exemplo.com",
        p_motivo: "Pediu a Bia",
      }),
    );
  });
  it("conversa encerrada não tem o botão", () => {
    tela("c");
    expect(screen.queryByRole("button", { name: "Transferir" })).toBeNull();
  });
  it("a nota interna aparece na conversa, separada das mensagens", () => {
    dados.mensagens = [
      {
        id: "m1",
        direcao: "interna",
        tipo: "texto",
        texto: "Transferida para eu@exemplo.com. Motivo: Pediu",
        situacao: "interna",
        autor: "bia@exemplo.com",
        criado_em: "2026-12-28T12:00:00Z",
      },
    ];
    tela("b");
    expect(screen.getByRole("log").textContent).toContain(
      "Nota interna de bia@exemplo.com: Transferida para eu@exemplo.com. Motivo: Pediu",
    );
  });
});

describe("janela de 24 horas", () => {
  const velha = {
    id: "m1",
    direcao: "entrada",
    tipo: "texto",
    texto: "oi",
    situacao: "recebida",
    autor: null,
    criado_em: "2026-12-01T12:00:00Z",
  };
  it("avisa só no WhatsApp oficial", () => {
    dados.mensagens = [velha];
    const { unmount } = tela("b");
    expect(screen.queryByRole("status")).toBeNull();
    unmount();
    dados.conversas = [
      conversa("b", "Beto Meu", {
        atendente: "eu@exemplo.com",
        situacao: "aberta",
        canal: { nome: "Oficial", situacao: "ligado", tipo: "whatsapp_oficial" },
      }),
    ];
    tela("b");
    expect(screen.getByRole("status").textContent).toContain("mensagem-modelo");
  });
});

describe("supervisão", () => {
  const haMin = (n: number) => new Date(Date.now() - n * 60_000 - 5_000).toISOString();
  it("mostra a espera e destaca quem passou do limite", () => {
    dados.conversas = [
      conversa("a", "Ana Livre", { esperando_desde: haMin(5) }),
      conversa("b", "Beto Meu", { esperando_desde: haMin(20) }),
      conversa("c", "Caio Encerrado", { situacao: "encerrada", esperando_desde: haMin(90) }),
      conversa("d", "Dora Respondida"),
    ];
    tela();
    const [ana, beto, caio, dora] = nomes();
    expect(ana).toContain("Espera de 5 min");
    expect(ana).not.toContain("acima do limite");
    expect(beto).toContain("Espera de 20 min, acima do limite");
    expect(caio).not.toContain("Espera");
    expect(dora).not.toContain("Espera");
  });
  it("usa o limite que a empresa definiu", () => {
    dados.limite = [{ espera_min: 5 }];
    dados.conversas = [conversa("a", "Ana Livre", { esperando_desde: haMin(5) })];
    tela();
    expect(nomes()[0]).toContain("acima do limite");
  });
  it("vendedor não vê o botão da supervisão", () => {
    tela();
    expect(screen.queryByRole("button", { name: "Supervisão" })).toBeNull();
  });
  it("o gestor vê os números por atendente e muda o limite", async () => {
    dados.quadro = [
      { atendente: null, esperando: 2, acima: 1, em_atendimento: 0, encerradas_hoje: 0 },
      {
        atendente: "bia@exemplo.com",
        esperando: 1,
        acima: 0,
        em_atendimento: 3,
        encerradas_hoje: 4,
      },
    ];
    tela(undefined, "gestor_comercial");
    fireEvent.click(screen.getByRole("button", { name: "Supervisão" }));
    const janela = within(screen.getByRole("dialog"));
    expect(
      janela.getByText("Esperando resposta", { selector: "dt" }).nextSibling?.textContent,
    ).toBe("3");
    const linhas = janela.getAllByRole("row").map((r) => r.textContent);
    expect(linhas[1]).toBe("Sem atendente2100");
    expect(linhas[2]).toBe("bia@exemplo.com1034");
    const campo = janela.getByLabelText("Limite de espera, em minutos");
    expect((campo as HTMLInputElement).value).toBe("15");
    fireEvent.change(campo, { target: { value: "30" } });
    fireEvent.click(janela.getByRole("button", { name: "Salvar" }));
    await vi.waitFor(() =>
      expect(dados.gravou).toEqual([["upsert", { empresa_id: "soe", espera_min: 30 }]]),
    );
  });
});
