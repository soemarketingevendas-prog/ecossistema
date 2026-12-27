import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { banco } from "@/modulos/crm/dados/empresa";
import { idDe, paraQuemEntrou } from "@/modulos/base/regras/entrada";
import { Entrada } from "@/modulos/base/telas/entrada";

vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
  }: {
    children: ReactNode;
    to: string;
    params?: { marcaId: string; tela?: string };
  }) => (
    <a href={to.replace("$marcaId", params?.marcaId ?? "").replace("$tela", params?.tela ?? "")}>
      {children}
    </a>
  ),
  Navigate: ({ to, params }: { to: string; params?: { marcaId: string } }) => (
    <p>indo para {to.replace("$marcaId", params?.marcaId ?? "")}</p>
  ),
  useNavigate: () => vi.fn(),
}));

const linha = (
  empresa_id: string,
  perfil: Perfil,
  extra: Partial<LinhaAcesso> = {},
): LinhaAcesso => ({
  empresa_id,
  nome: empresa_id,
  tipo: "propria",
  perfil,
  modulos: ["crm"],
  marca: null,
  setores: [],
  ...extra,
});

const abrir = (inicial?: string) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Entrada {...(inicial ? { inicial } : {})} />
    </QueryClientProvider>,
  );

/** O banco responde que a pessoa só tem estas empresas. */
const responder = (rota: boolean, linhas: LinhaAcesso[]) =>
  vi
    .spyOn(supabase, "rpc")
    .mockImplementation(((nome: string) =>
      Promise.resolve({ data: nome === "ve_rota" ? rota : linhas, error: null })) as never);
const liberar = (...linhas: LinhaAcesso[]) => responder(true, linhas);

async function entrar() {
  fireEvent.change(await screen.findByLabelText("E-mail"), { target: { value: " Eu@T.co " } });
  fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "x" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  await screen.findByRole("region", { name: "Empresas" });
}

beforeEach(async () => {
  await supabase.auth.signOut();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("Nomes dos documentos e ids do banco", () => {
  it.each([
    ["viadireta", "via-direta"],
    ["Via Direta", "via-direta"],
    ["soesales", "soe-sales"],
    ["SOE Marketing", "soe"],
    ["ufo", "studio-ufo"],
    ["Viagem Ads", "viagemads"],
    ["Elevalto", "elevauto"],
    ["  Clínica São José ", "clinica-sao-jose"],
  ])("%s vira %s", (nome, id) => expect(idDe(nome)).toBe(id));

  it("cliente não aparece para quem tem a empresa que o atende", () => {
    const linhas = [
      linha("soe", "super", { marca: { id: "soe" } }),
      linha("cfc", "super", { tipo: "cliente", marca: { id: "soe" } }),
    ];
    expect(paraQuemEntrou(montarAcesso("a@t.co", linhas)).map((e) => e.id)).toEqual(["soe"]);
  });

  it("quem entrou vê só o que o banco liberou; a cor vale só para empresa sem marca pronta", () => {
    const linhas = [
      linha("cfc", "admin", {
        tipo: "cliente",
        marca: { id: "viagemads", cor_destaque: "#111111" },
      }),
      linha("nova", "admin", { marca: { id: "nova", cor_destaque: "#112233" } }),
      linha("soe", "admin", { marca: { id: "soe", cor_destaque: "#445566" } }),
    ];
    expect(paraQuemEntrou(montarAcesso("a@t.co", linhas))).toEqual([
      { id: "soe", nome: "soe", modulos: ["crm"], doGrupo: true },
      { id: "nova", nome: "nova", modulos: ["crm"], cor: "#112233", doGrupo: true },
      { id: "cfc", nome: "cfc", modulos: ["crm"], doGrupo: false },
    ]);
  });
});

describe("Chave da entrada", () => {
  it.each([
    ["", "/auth"],
    ["0", "/auth"],
    ["1", "/entrada"],
  ])("com %j, quem não entrou vai para %s", async (valor, porta) => {
    vi.stubEnv("VITE_ENTRADA_POR_EMPRESA", valor);
    vi.resetModules();
    expect((await import("@/lib/chaves")).PORTA).toBe(porta);
  });
});

describe("Quem não enxerga a ROTA", () => {
  const abrirLink = async (empresa: string) => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Entrada empresa={empresa} />
      </QueryClientProvider>,
    );
    await screen.findByLabelText("Senha");
  };
  const login = () => {
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "eu@t.co" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
  };

  it("o link da empresa mostra só ela, e um nome desconhecido não entrega nada", async () => {
    await abrirLink("via-direta");
    expect(screen.getByRole("img", { name: "Via Direta" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/ROTA|SOE|Studio|Viagem|Elev/);
    cleanup();
    await abrirLink("qualquer");
    expect(document.body.textContent).not.toMatch(/ROTA|SOE|Studio|Viagem|Elev|Via Direta/);
  });

  it("entra direto na empresa, sem passar pela escolha", async () => {
    responder(false, [linha("viagemads", "comercial"), linha("soe-sales", "comercial")]);
    abrir();
    await screen.findByLabelText("Senha");
    login();
    await screen.findByText("indo para /marca/soe-sales");
    expect(document.body.textContent).not.toContain("ROTA");
  });

  it("o cliente cai no CRM que comprou; quem é de outra empresa não entra", async () => {
    responder(false, [linha("c1", "admin", { tipo: "cliente", marca: { id: "viagemads" } })]);
    await abrirLink("viagemads");
    login();
    await screen.findByText("indo para /marca/c1");
    cleanup();
    await supabase.auth.signOut();
    await abrirLink("soe");
    login();
    await screen.findByText(/ainda não foi liberado/);
    expect(document.body.textContent).not.toContain("ROTA");
  });
});

describe("Tela de entrada", () => {
  it("antes do login aparece só a ROTA, sem empresa nenhuma, nem pelo endereço", async () => {
    abrir("soe");
    await screen.findByLabelText("Senha");
    expect(screen.getByRole("heading", { name: "ROTA" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Empresas" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/SOE|Via Direta|Studio|Viagem|Elev/);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("depois do login aparecem só as empresas liberadas", async () => {
    liberar(linha("soe", "comercial"), linha("studio-ufo", "comercial"));
    abrir("soe-sales");
    await entrar();
    const nomes = within(screen.getByRole("region", { name: "Empresas" })).getAllByRole("button");
    expect(nomes.map((b) => b.getAttribute("aria-label")).sort()).toEqual(["soe", "studio-ufo"]);
    expect(screen.queryByRole("link", { name: "Pessoas e permissões" })).toBeNull();
  });

  it("quem tem uma empresa só já a encontra escolhida; a Via Direta abre no painel dela", async () => {
    liberar(linha("via-direta", "comercial"));
    abrir();
    await entrar();
    expect(screen.getByRole("link", { name: "Abrir via-direta" }).getAttribute("href")).toBe(
      "/painel",
    );
  });

  it("quem libera acesso vai direto às permissões da empresa", async () => {
    liberar(
      linha("soe", "comercial", { departamentos: { acessos: "mexer" } }),
      linha("studio-ufo", "comercial"),
    );
    abrir("soe");
    await entrar();
    expect(screen.getByRole("link", { name: "Pessoas e permissões" }).getAttribute("href")).toBe(
      "/marca/soe/acessos",
    );
    fireEvent.click(screen.getByRole("button", { name: "studio-ufo" }));
    expect(screen.queryByRole("link", { name: "Pessoas e permissões" })).toBeNull();
  });

  it("senha errada avisa e não sai da tela", async () => {
    vi.spyOn(supabase.auth, "signInWithPassword").mockResolvedValue({
      error: { message: "Invalid login credentials" },
    } as never);
    abrir("soe");
    fireEvent.change(await screen.findByLabelText("E-mail"), { target: { value: "a@t.co" } });
    fireEvent.change(screen.getByLabelText("Senha"), { target: { value: "x" } });
    const botao = screen.getByRole<HTMLButtonElement>("button", { name: "Entrar" });
    fireEvent.click(botao);
    await waitFor(() => expect(botao.disabled).toBe(false));
    expect(screen.queryByRole("region", { name: "Empresas" })).toBeNull();
  });

  it("só o diretor do grupo vê o cadastro de empresa", async () => {
    await supabase.auth.signInWithPassword({ email: "a@t.co", password: "x" });
    liberar(linha("soe", "admin"));
    abrir("soe");
    expect((await screen.findByRole("link", { name: "Abrir soe" })).getAttribute("href")).toBe(
      "/marca/soe",
    );
    expect(screen.queryByRole("button", { name: "Nova empresa do grupo" })).toBeNull();
  });

  it("o diretor cria a empresa, ela aparece, e a repetida é barrada", async () => {
    await supabase.auth.signInWithPassword({ email: "a@t.co", password: "x" });
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Nova empresa do grupo" }));
    const janela = within(screen.getByRole("dialog"));
    const criar = janela.getByRole<HTMLButtonElement>("button", { name: "Criar empresa" });
    fireEvent.change(janela.getByLabelText("Nome da empresa"), { target: { value: "Elevalto" } });
    expect(janela.getByRole("alert").textContent).toContain("já existe");
    expect(criar.disabled).toBe(true);
    fireEvent.change(janela.getByLabelText("Nome da empresa"), { target: { value: "Nova Uno" } });
    fireEvent.click(criar);
    fireEvent.click(await screen.findByRole("button", { name: "Nova Uno" }));
    expect(screen.getByRole("link", { name: "Abrir Nova Uno" }).getAttribute("href")).toBe(
      "/marca/nova-uno",
    );
  });

  it("empresa original muda só o nome; a criada muda, sai, volta e é excluída", async () => {
    await supabase.auth.signInWithPassword({ email: "a@t.co", password: "x" });
    await banco.rpc("criar_empresa_do_grupo", { p_nome: "Nova Dois", p_cor: "#112233" });
    abrir("soe");
    const janela = () => within(screen.getByRole("dialog"));
    const editar = async () =>
      fireEvent.click(await screen.findByRole("button", { name: "Editar empresa" }));
    const digitar = (rotulo: string, value: string) =>
      fireEvent.change(janela().getByLabelText(rotulo), { target: { value } });

    await editar();
    expect(janela().queryByLabelText("Cor")).toBeNull();
    expect(janela().queryByRole("button", { name: "Excluir" })).toBeNull();
    fireEvent.click(janela().getByRole("button", { name: "Voltar" }));

    fireEvent.click(screen.getByRole("button", { name: "Nova Dois" }));
    await editar();
    digitar("Nome da empresa", "Nova Três");
    fireEvent.click(janela().getByRole("button", { name: "Salvar" }));
    await screen.findByRole("link", { name: "Abrir Nova Três" });

    await editar();
    fireEvent.click(janela().getByRole("button", { name: "Desativar" }));
    fireEvent.click(janela().getByRole("button", { name: "Desativar" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reativar Nova Três" }));
    await screen.findByRole("link", { name: "Abrir Nova Três" });

    await editar();
    fireEvent.click(janela().getByRole("button", { name: "Excluir" }));
    digitar("Digite Nova Três para confirmar", "Nova Três");
    fireEvent.click(janela().getByRole("button", { name: "Excluir de vez" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Nova Três" })).toBeNull());
  });
});
