import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { Captacao as Dados, Formulario } from "@/modulos/crm/regras/captacao";
import { telasDa } from "@/modulos/crm/regras/menu";
import { Captacao } from "@/modulos/crm/telas/empresa/captacao";
import { JuntarContatos } from "@/modulos/crm/telas/empresa/origem";
import { CorpoDoFormulario } from "@/modulos/crm/telas/formulario";
import { CorpoDaPagina } from "@/modulos/crm/telas/pagina";

const m = vi.hoisted(() => ({
  captacao: null as unknown,
  contatos: [] as unknown[],
  rpc: vi.fn(async () => ({ data: null, error: null })),
}));
vi.mock("@/modulos/crm/dados/captacao", () => ({
  TEXTO_MUDOU: "RT409",
  useCaptacao: () => ({ data: m.captacao, isPending: false, isError: false }),
  SERVICO_DE_LEADS: "https://s",
  servicoDeLeads: vi.fn(),
  useAppDaMeta: () => ({ data: { app: null, versao: "" }, isPending: false }),
}));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  banco: { rpc: m.rpc },
  useContatosDa: () => ({ data: m.contatos }),
  useGravar: () => async (acao: () => Promise<{ error: unknown }>) => !(await acao()).error,
}));
vi.mock("@/modulos/crm/telas/empresa/quadro", () => ({
  combina: (busca: string, ...t: (string | null)[]) => t.some((x) => x?.includes(busca)),
}));

// O jsdom não tem: a chave de ligar mede o próprio tamanho.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const dados: Dados = {
  campanhas: [
    {
      id: "c1",
      codigo: "abc",
      nome: "Campanha A",
      oferta: "Diagnóstico",
      funil_id: "f",
      etapa_id: "e",
      produto_id: null,
      responsavel: "saiu@exemplo.com",
      fila: [
        { email: "saiu@exemplo.com", pausada: false, recebidos: 3, atende: false },
        { email: "ana@exemplo.com", pausada: false, recebidos: 1, atende: true },
      ],
      vez: "ana@exemplo.com",
      pagina: null,
      visitas: 0,
      cliques: 0,
      etiquetas: [],
      perguntas: [
        { campo: "email", obrigatoria: false },
        { campo: "apagado", obrigatoria: true },
      ],
      agradecimento: "Obrigado",
      whatsapp: null,
      ativa: false,
      leads: 3,
      vendas: 1,
      entradas: [
        {
          id: "e1",
          plataforma: "google",
          nome: "Google Ads",
          chave: "chave-g",
          ativa: true,
          teste_em: null,
          ultimo_em: null,
          recebidos: 0,
          erro: "Chegou um lead sem WhatsApp válido",
          erro_em: "2026-12-28T12:00:00Z",
        },
      ],
    },
  ],
  lgpd: { texto: "Autorizo o contato.", politica: "https://x.com/p", ofertas: "Quero ofertas." },
  marca: "soe",
  funis: [{ id: "f", nome: "Vendas", etapas: [{ id: "e", nome: "Novo" }] }],
  produtos: [],
  etiquetas: [],
  campos: [{ id: "p", nome: "Porte", tipo: "lista", opcoes: ["Pequeno", "Grande"] }],
  pessoas: ["ana@exemplo.com"],
};
const acesso = (perfil: Perfil, departamentos = {}) =>
  montarAcesso("eu@exemplo.com", [
    {
      empresa_id: "soe",
      nome: "SOE",
      tipo: "propria",
      perfil,
      marca: null,
      modulos: ["crm"],
      setores: [],
      departamentos,
    } as unknown as LinhaAcesso,
  ]);
const abrir = (perfil: Perfil, departamentos = {}) =>
  render(
    <AcessoProvider value={acesso(perfil, departamentos)}>
      <Captacao empresa="soe" />
    </AcessoProvider>,
  );
const botao = (nome: string | RegExp) => screen.queryByRole("button", { name: nome });

beforeEach(() => {
  m.captacao = structuredClone(dados);
  m.rpc.mockClear();
});

describe("tela Captação", () => {
  it("aparece só para a direção, a gestão comercial, o tráfego e o Implantador", () => {
    const ve = (p: Perfil) => telasDa("soe", acesso(p)).some((t) => t.tela === "captacao");
    for (const p of ["admin", "gestor_comercial", "trafego", "gestor_crm", "super"] as const)
      expect(ve(p), p).toBe(true);
    for (const p of ["comercial", "suporte", "financeiro", "cs", "social_media"] as const)
      expect(ve(p), p).toBe(false);
  });

  it("só a direção mexe no texto da autorização, e quem só vê não muda nada", () => {
    const { unmount } = abrir("trafego");
    expect(botao("Autorização e privacidade")).toBeNull();
    expect(botao("Nova campanha")).not.toBeNull();
    unmount();
    abrir("comercial", { marketing: "ver" });
    expect(botao("Nova campanha")).toBeNull();
    expect(botao("Editar Campanha A")).toBeNull();
    expect(screen.getByRole("switch")).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("button", { name: "Conexões de Campanha A" }));
    const janela = within(screen.getByRole("dialog"));
    expect(janela.getByRole("switch", { name: "Ligar Google Ads" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(janela.queryByRole("button", { name: "Apagar Google Ads" })).toBeNull();
    expect(janela.queryByRole("button", { name: "Outra plataforma" })).toBeNull();
  });

  it("mostra o endereço, a chave e o erro da entrada, e cria e desliga entradas", async () => {
    abrir("trafego");
    fireEvent.click(screen.getByRole("button", { name: "Conexões de Campanha A" }));
    const janela = within(screen.getByRole("dialog"));
    expect(janela.getByLabelText("Endereço")).toHaveProperty("value", "https://s/google/e1");
    expect(janela.getByLabelText("Chave")).toHaveProperty("value", "chave-g");
    expect(janela.getByText(/Aguardando o primeiro teste/)).toBeTruthy();
    expect(janela.getByRole("status").textContent).toContain("sem WhatsApp válido");
    fireEvent.click(janela.getByRole("switch", { name: "Ligar Google Ads" }));
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("ligar_entrada", { p_id: "e1", p_ligar: false }),
    );
    fireEvent.click(janela.getByRole("button", { name: "Outra plataforma" }));
    fireEvent.change(janela.getByLabelText("Nome da plataforma"), { target: { value: "TikTok" } });
    fireEvent.click(janela.getByRole("button", { name: "Adicionar" }));
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("salvar_entrada", {
        p_campanha: "c1",
        p_plataforma: "outra",
        p_nome: "TikTok",
      }),
    );
  });

  it("explica que a Meta depende do aplicativo do grupo enquanto ele não existe", () => {
    abrir("admin");
    fireEvent.click(screen.getByRole("button", { name: "Conexões de Campanha A" }));
    fireEvent.click(screen.getByRole("button", { name: "Meta" }));
    expect(screen.getByText(/A Meta ainda não está liberada/)).toBeTruthy();
    expect(botao("Conectar Meta")).toBeNull();
  });

  it("não liga sem o texto da autorização", () => {
    m.captacao = { ...dados, lgpd: null };
    abrir("gestor_comercial");
    expect(screen.getByRole("switch")).toHaveProperty("disabled", true);
    expect(screen.getByRole("status").textContent).toContain("direção da empresa");
  });

  it("liga a campanha e, ao salvar, larga a pergunta apagada", async () => {
    abrir("admin");
    fireEvent.click(screen.getByRole("switch"));
    expect(m.rpc).toHaveBeenCalledWith("ligar_campanha", { p_id: "c1", p_ligar: true });
    fireEvent.click(botao("Editar Campanha A")!);
    fireEvent.click(botao("Salvar")!);
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("salvar_campanha", {
        p_empresa: "soe",
        p: expect.objectContaining({
          id: "c1",
          etapa: "e",
          produto: null,
          fila: [
            { email: "saiu@exemplo.com", pausada: false },
            { email: "ana@exemplo.com", pausada: false },
          ],
          perguntas: [{ campo: "email", obrigatoria: false }],
        }),
      }),
    );
  });

  it("mostra de quem é a vez e salva a fila com pausa, ordem nova e sem quem foi tirado", async () => {
    abrir("gestor_comercial");
    expect(screen.getByText("Próximo lead: ana@exemplo.com")).toBeTruthy();
    fireEvent.click(botao("Editar Campanha A")!);
    expect(screen.getByText("Sem acesso à empresa: o rodízio pula")).toBeTruthy();
    expect(screen.getByText("1 lead recebido")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "ana@exemplo.com recebe leads" }));
    fireEvent.click(botao("Subir ana@exemplo.com")!);
    fireEvent.click(botao("Salvar")!);
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("salvar_campanha", {
        p_empresa: "soe",
        p: expect.objectContaining({
          fila: [
            { email: "ana@exemplo.com", pausada: true },
            { email: "saiu@exemplo.com", pausada: false },
          ],
        }),
      }),
    );
    fireEvent.click(botao("Editar Campanha A")!);
    fireEvent.click(botao("Tirar saiu@exemplo.com")!);
    fireEvent.click(botao("Tirar ana@exemplo.com")!);
    expect(
      screen.getByText(/o lead entra sem responsável e o aviso vai para a gestão/),
    ).toBeTruthy();
    fireEvent.click(botao("Salvar")!);
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("salvar_campanha", {
        p_empresa: "soe",
        p: expect.objectContaining({ fila: [] }),
      }),
    );
  });
});

describe("landing page da campanha", () => {
  it("cria a página com os benefícios separados por linha e mostra a prévia", async () => {
    abrir("trafego");
    fireEvent.click(botao("Página de Campanha A")!);
    expect(screen.getByLabelText("Título")).toHaveProperty("value", "Diagnóstico");
    expect(screen.getByRole("switch", { name: "Mostrar botão de WhatsApp" })).toHaveProperty(
      "disabled",
      true,
    );
    fireEvent.change(screen.getByLabelText("Título"), { target: { value: "Venda mais" } });
    fireEvent.change(screen.getByLabelText("Benefícios, um por linha (até 6)"), {
      target: { value: " Rápido \n\nSem custo" },
    });
    fireEvent.click(botao("Ver prévia")!);
    expect(screen.getByRole("heading", { level: 1, name: "Venda mais" })).toBeTruthy();
    expect(screen.getByText("Sem custo")).toBeTruthy();
    expect(screen.queryByText(/Prefiro falar no WhatsApp/)).toBeNull();
    fireEvent.click(botao("Voltar para a página")!);
    fireEvent.click(botao("Salvar")!);
    await waitFor(() =>
      expect(m.rpc).toHaveBeenCalledWith("salvar_pagina", {
        p_campanha: "c1",
        p: expect.objectContaining({
          titulo: "Venda mais",
          beneficios: ["Rápido", "Sem custo"],
          botao: "Quero saber mais",
        }),
      }),
    );
  });

  it("mostra os números e o link, e tira a página do ar", async () => {
    m.captacao = {
      ...dados,
      campanhas: [
        {
          ...dados.campanhas[0]!,
          visitas: 40,
          cliques: 1,
          pagina: {
            titulo: "No ar",
            subtitulo: null,
            beneficios: [],
            imagem: null,
            botao: "Quero",
            whatsapp: false,
          },
        },
      ],
    };
    abrir("gestor_comercial");
    fireEvent.click(botao("Página de Campanha A")!);
    expect(screen.getByText(/clique no WhatsApp/).textContent).toContain(
      "40 visitas · 1 clique no WhatsApp · 3 leads",
    );
    expect(screen.getByText(/\/p\/abc$/)).toBeTruthy();
    expect(screen.getByText("A página só abre com a campanha ligada.")).toBeTruthy();
    fireEvent.click(botao("Tirar do ar")!);
    await waitFor(() => expect(m.rpc).toHaveBeenCalledWith("apagar_pagina", { p_campanha: "c1" }));
  });

  it("na página, o WhatsApp leva a oferta e o código, e o botão de enviar usa o texto escolhido", () => {
    const pagina = {
      ...form,
      titulo: "Título da página",
      subtitulo: "Sub",
      beneficios: ["Um", "Dois"],
      imagem: null,
      botao: "Quero agora",
      com_whatsapp: true,
    };
    const clique = vi.fn();
    const { rerender } = render(<CorpoDaPagina pagina={pagina} codigo="abc" aoClicar={clique} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Título da página");
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Diagnóstico");
    expect(screen.getByRole("button", { name: "Quero agora" })).toBeTruthy();
    const zap = screen.getByRole("link", { name: /Prefiro falar no WhatsApp/ });
    expect(decodeURIComponent(zap.getAttribute("href")!)).toBe(
      "https://wa.me/5500900000000?text=Olá! Tenho interesse: Diagnóstico (código abc)",
    );
    fireEvent.click(zap);
    expect(clique).toHaveBeenCalledTimes(1);
    rerender(<CorpoDaPagina pagina={{ ...pagina, com_whatsapp: false }} codigo="abc" />);
    expect(screen.queryByRole("link", { name: /Prefiro falar no WhatsApp/ })).toBeNull();
  });
});

const form: Formulario = {
  empresa: "Agência Cliente",
  marca: "viagemads",
  cliente: true,
  cor: null,
  logo: null,
  oferta: "Diagnóstico",
  agradecimento: "Até logo",
  whatsapp: "5500900000000",
  texto: "Autorizo o contato.",
  politica: "https://x.com/p",
  ofertas: "Quero ofertas.",
  versao: "v1",
  perguntas: [
    { campo: "p", nome: "Porte", tipo: "lista", opcoes: ["Pequeno"], obrigatoria: true },
    { campo: "email", nome: "E-mail", tipo: "email", opcoes: null, obrigatoria: false },
  ],
};
const preencher = () => {
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Ana" } });
  fireEvent.change(screen.getByLabelText("WhatsApp com DDD"), {
    target: { value: "(00) 90000-0001" },
  });
  fireEvent.change(screen.getByLabelText("Porte"), { target: { value: "Pequeno" } });
  fireEvent.click(screen.getByLabelText(/Autorizo o contato/));
};

describe("formulário público", () => {
  it("nasce sem nada marcado, com a empresa e sem citar o grupo", () => {
    render(<CorpoDoFormulario form={form} enviar={vi.fn()} />);
    for (const c of screen.getAllByRole("checkbox")) expect(c).toHaveProperty("checked", false);
    expect(document.body.textContent).toContain("Agência Cliente");
    expect(document.body.textContent).not.toMatch(/rota|ecossistema/i);
  });

  it("manda as respostas e agradece com o botão do WhatsApp", async () => {
    const enviar = vi.fn(async () => null);
    render(<CorpoDoFormulario form={form} enviar={enviar} />);
    preencher();
    fireEvent.click(botao("Enviar")!);
    await screen.findByText("Até logo");
    expect(enviar).toHaveBeenCalledWith({
      nome: "Ana",
      telefone: "(00) 90000-0001",
      email: "",
      cidade: "",
      extra: "",
      respostas: { p: "Pequeno" },
      aceite: true,
      ofertas: false,
      versao: "v1",
    });
    expect(screen.getByRole("link").getAttribute("href")).toBe("https://wa.me/5500900000000");
  });

  it("se o texto mudou, pede para aceitar de novo sem perder o que foi escrito", async () => {
    const atualizar = vi.fn();
    render(
      <CorpoDoFormulario
        form={form}
        enviar={async () => ({ codigo: "RT409", mensagem: "O texto mudou" })}
        atualizar={atualizar}
      />,
    );
    preencher();
    fireEvent.click(botao("Enviar")!);
    expect((await screen.findByRole("alert")).textContent).toBe("O texto mudou");
    expect(atualizar).toHaveBeenCalled();
    expect(screen.getByLabelText(/Autorizo o contato/)).toHaveProperty("checked", false);
    expect(screen.getByLabelText("Nome")).toHaveProperty("value", "Ana");
  });

  it("na prévia, não envia", () => {
    render(<CorpoDoFormulario form={form} />);
    expect(botao("Enviar")).toHaveProperty("disabled", true);
  });
});

it("junta com o cadastro escolhido e diz qual deixa de existir", async () => {
  const contato = (id: string, nome: string, repetido_de: string | null = null) => ({
    id,
    nome,
    telefone: null,
    email: null,
    cidade: null,
    origem: "Google",
    observacao: null,
    responsavel: null,
    repetido_de,
    contato_etiquetas: [],
  });
  const novo = contato("novo", "Ana Nova", "antigo");
  m.contatos = [contato("antigo", "Ana Antiga"), novo];
  render(<JuntarContatos empresa="soe" contato={novo} fechar={() => {}} />);
  const aviso = () => within(screen.getByRole("alert")).getByText(/Ana/).textContent;
  expect(aviso()).toBe("Ana Nova");
  fireEvent.click(screen.getByLabelText(/Fica: Ana Nova/));
  expect(aviso()).toBe("Ana Antiga");
  fireEvent.click(botao("Juntar")!);
  await waitFor(() =>
    expect(m.rpc).toHaveBeenCalledWith("juntar_contatos", { p_fica: "novo", p_sai: "antigo" }),
  );
});
