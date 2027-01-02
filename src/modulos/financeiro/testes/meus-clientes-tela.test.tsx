import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { Tarefa } from "@/modulos/crm/dados/empresa";
import type { ClienteDaPessoa } from "@/modulos/financeiro/regras/meus-clientes";
import { MeusClientes } from "@/modulos/financeiro/telas/meus-clientes";

const dados = vi.hoisted(() => ({
  clientes: [] as ClienteDaPessoa[],
  tarefas: [] as Tarefa[],
  gerenciadores: new Map<string, string>(),
}));

vi.mock("@/modulos/financeiro/dados/meus-clientes", () => ({
  useClientesDe: () => ({
    isPending: false,
    error: null,
    clientes: dados.clientes,
    tarefas: dados.tarefas,
  }),
}));

vi.mock("@/modulos/crm/dados/empresa", () => ({
  banco: {},
  useGerenciadoresDa: () => ({
    data: dados.gerenciadores,
    isPending: false,
    isError: false,
    error: null,
  }),
  useEscolhaDeContato: () => null,
  useGravar: () => async () => true,
}));

vi.mock("@/components/base", async () => {
  const real = await vi.importActual<typeof import("@/components/base")>("@/components/base");
  type P = Parameters<typeof real.Escolha>[0];
  return {
    ...real,
    Escolha: ({ value, onChange, opcoes, placeholder = "Escolha", rotulo }: P) => (
      <select
        aria-label={rotulo ?? placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {opcoes.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
    ),
  };
});

const lara: ClienteDaPessoa = {
  id: "c1",
  empresa_id: "soe",
  empresa: "SOE",
  nome: "Lara Amostra",
  telefone: "(00) 90000-0001",
  email: "lara@exemplo.com",
  cidade: "Natal",
  primeira_compra: "2026-11-10T15:00:00Z",
  ultimo_contato: "2026-12-05T15:00:00Z",
  partes: [
    {
      parte: "p1",
      nome: "Tráfego pago",
      negocio: "n1",
      responsavel: "eu@exemplo.com",
      feita_em: null,
    },
    {
      parte: "p2",
      nome: "Design",
      negocio: "n1",
      responsavel: "colega@exemplo.com",
      feita_em: null,
    },
  ],
};

const bruno: ClienteDaPessoa = {
  ...lara,
  id: "c2",
  empresa_id: "viagemads",
  empresa: "ViagemAds",
  nome: "Bruno Silva",
  email: "bruno@exemplo.com",
  cidade: "Recife",
  partes: [
    {
      parte: "p3",
      nome: "Social media",
      negocio: "n2",
      responsavel: "eu@exemplo.com",
      feita_em: null,
    },
  ],
};

const joao: ClienteDaPessoa = {
  ...lara,
  id: "c3",
  empresa_id: "soe",
  empresa: "SOE",
  nome: "João Fictício",
  email: "joao@exemplo.com",
  cidade: "Fortaleza",
  partes: [
    {
      parte: "p4",
      nome: "Tráfego pago",
      negocio: "n3",
      responsavel: "colega@exemplo.com",
      feita_em: null,
    },
  ],
};

const tarefasBase: Tarefa[] = [
  {
    id: "t1",
    empresa_id: "soe",
    titulo: "Subir campanha",
    vence_em: "2020-01-10T15:00:00Z",
    responsavel: "eu@exemplo.com",
    feita_em: null,
    contato_id: "c1",
    negocio_id: null,
    parte_id: null,
    contato: { nome: "Lara Amostra" },
  },
  {
    id: "t2",
    empresa_id: "soe",
    titulo: "Revisar criativos",
    vence_em: "2099-05-20T15:00:00Z",
    responsavel: "eu@exemplo.com",
    feita_em: null,
    contato_id: "c1",
    negocio_id: null,
    parte_id: null,
    contato: { nome: "Lara Amostra" },
  },
  {
    id: "t3",
    empresa_id: "soe",
    titulo: "Briefing inicial",
    vence_em: "2020-01-02T15:00:00Z",
    responsavel: "eu@exemplo.com",
    feita_em: "2020-01-02T16:00:00Z",
    contato_id: "c1",
    negocio_id: null,
    parte_id: null,
    contato: { nome: "Lara Amostra" },
  },
];

function linha(empresa_id: string, nome: string, perfil: Perfil): LinhaAcesso {
  return {
    empresa_id,
    nome,
    tipo: "propria",
    perfil,
    marca: null,
    modulos: ["crm"],
    setores: [],
    departamentos: {},
  } as unknown as LinhaAcesso;
}

function comAcesso(tela: ReactNode, linhas: LinhaAcesso[]) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={montarAcesso("eu@exemplo.com", linhas)}>{tela}</AcessoProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  dados.clientes = [lara, bruno, joao];
  dados.tarefas = tarefasBase;
  dados.gerenciadores = new Map([["c1", "https://business.facebook.com/lara"]]);
});

afterEach(cleanup);

describe("Meus clientes", () => {
  it("mostra só os clientes da pessoa, resumo de ativos e busca", () => {
    comAcesso(<MeusClientes />, [
      linha("soe", "SOE", "admin"),
      linha("viagemads", "ViagemAds", "admin"),
    ]);

    expect(screen.getByText("2 clientes ativos, em 2 empresas")).toBeTruthy();
    expect(screen.getByText("Lara Amostra")).toBeTruthy();
    expect(screen.getByText("Bruno Silva")).toBeTruthy();
    expect(screen.queryByText("João Fictício")).toBeNull();
    expect(screen.getByText("1 atrasada")).toBeTruthy();
    expect(screen.getByText("SOE, Tráfego pago")).toBeTruthy();

    const busca = screen.getByRole("searchbox", { name: "Buscar cliente" });
    fireEvent.change(busca, { target: { value: "lara" } });
    expect(screen.getByText("Lara Amostra")).toBeTruthy();
    expect(screen.queryByText("Bruno Silva")).toBeNull();

    fireEvent.change(busca, { target: { value: "ninguém" } });
    expect(screen.getByText("Nenhum cliente encontrado.")).toBeTruthy();
  });

  it("sem clientes no nome da pessoa mostra estado vazio", () => {
    dados.clientes = [];
    dados.tarefas = [];
    comAcesso(<MeusClientes />, [linha("soe", "SOE", "trafego")]);
    expect(screen.getByText("Nenhum cliente no seu nome ainda.")).toBeTruthy();
  });

  it("abrir o projeto mostra contato, partes, gerenciador e atividades abertas e feitas", () => {
    comAcesso(<MeusClientes />, [linha("soe", "SOE", "admin")]);

    fireEvent.click(screen.getByRole("button", { name: "Abrir projeto de Lara Amostra" }));
    const janela = within(screen.getByRole("dialog"));

    expect(janela.getByText("(00) 90000-0001")).toBeTruthy();
    expect(janela.getByText("lara@exemplo.com")).toBeTruthy();
    expect(janela.getByText("Natal")).toBeTruthy();
    expect(janela.getByText("O que foi contratado")).toBeTruthy();
    expect(janela.getByText(/eu@exemplo\.com/)).toBeTruthy();

    const link = janela.getByRole("link", {
      name: "Abrir o gerenciador de anúncios de Lara Amostra",
    });
    expect(link.getAttribute("href")).toBe("https://business.facebook.com/lara");

    expect(janela.getByText("Subir campanha")).toBeTruthy();
    expect(janela.getByText("Revisar criativos")).toBeTruthy();
    expect(janela.getByText("Briefing inicial")).toBeTruthy();
  });

  it("quem é de tráfego não vê Nova atividade; direção abre Nova tarefa no lugar do projeto", () => {
    dados.clientes = [lara];
    const { unmount } = comAcesso(<MeusClientes />, [linha("soe", "SOE", "trafego")]);

    expect(screen.queryByLabelText("De quem")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir projeto de Lara Amostra" }));
    const janelaTrafego = within(screen.getByRole("dialog"));
    expect(janelaTrafego.getByText("Subir campanha")).toBeTruthy();
    expect(janelaTrafego.queryByRole("button", { name: "Nova atividade" })).toBeNull();
    unmount();

    comAcesso(<MeusClientes />, [linha("soe", "SOE", "admin")]);
    fireEvent.click(screen.getByRole("button", { name: "Abrir projeto de Lara Amostra" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Nova atividade" }),
    );

    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByLabelText("O que fazer")).toBeTruthy();
  });

  it("direção troca para a equipe toda", () => {
    comAcesso(<MeusClientes />, [linha("soe", "SOE", "admin")]);

    expect(screen.getByText("Lara Amostra")).toBeTruthy();
    expect(screen.queryByText("João Fictício")).toBeNull();

    fireEvent.change(screen.getByLabelText("De quem"), { target: { value: "todos" } });

    expect(screen.getByText("Lara Amostra")).toBeTruthy();
    expect(screen.getByText("João Fictício")).toBeTruthy();
  });
});
