import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AcessoProvider,
  montarAcesso,
  type LinhaAcesso,
  type Perfil,
  type Setor,
} from "@/lib/acesso";
import type { Atividade, Erro, FiltroRegistros } from "@/modulos/base/dados/registros";
import { Registros } from "@/modulos/base/telas/registros";

const estado = vi.hoisted(() => ({
  atividades: [] as Atividade[],
  erros: [] as Erro[],
  chamadasAtividades: [] as { filtro: FiltroRegistros; ligado: boolean }[],
  chamadasErros: [] as { filtro: FiltroRegistros; ligado: boolean }[],
  fetchNextAtividades: vi.fn(),
  fetchNextErros: vi.fn(),
  hasNextAtividades: false,
  hasNextErros: false,
}));

vi.mock("@/components/base", async (importOriginal) => {
  const atual = await importOriginal<typeof import("@/components/base")>();
  return {
    ...atual,
    Escolha: ({
      value,
      onChange,
      opcoes,
      rotulo,
      placeholder,
      disabled,
    }: {
      value: string;
      onChange: (v: string) => void;
      opcoes: { v: string; l: string }[];
      rotulo?: string;
      placeholder?: string;
      disabled?: boolean;
    }) => (
      <select
        aria-label={rotulo ?? placeholder ?? ""}
        value={value}
        disabled={Boolean(disabled)}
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

vi.mock("@/modulos/base/dados/registros", () => ({
  useAtividades: (filtro: FiltroRegistros, ligado = true) => {
    estado.chamadasAtividades.push({ filtro, ligado });
    return {
      data: estado.atividades,
      isPending: false,
      isError: false,
      error: null,
      hasNextPage: estado.hasNextAtividades,
      isFetchingNextPage: false,
      fetchNextPage: estado.fetchNextAtividades,
    };
  },
  useErros: (filtro: FiltroRegistros, ligado = true) => {
    estado.chamadasErros.push({ filtro, ligado });
    return {
      data: estado.erros,
      isPending: false,
      isError: false,
      error: null,
      hasNextPage: estado.hasNextErros,
      isFetchingNextPage: false,
      fetchNextPage: estado.fetchNextErros,
    };
  },
}));

function abrir(perfil: Perfil, setores: Setor[] = []) {
  const linhas: LinhaAcesso[] = [
    {
      empresa_id: "soe",
      nome: "SOE",
      tipo: "propria",
      perfil,
      marca: null,
      modulos: ["crm"],
      setores,
    },
  ];
  return render(
    <AcessoProvider value={montarAcesso("pessoa@exemplo.com", linhas)}>
      <Registros />
    </AcessoProvider>,
  );
}

describe("tela de registros", () => {
  beforeEach(() => {
    estado.chamadasAtividades = [];
    estado.chamadasErros = [];
    estado.hasNextAtividades = false;
    estado.hasNextErros = false;
    estado.fetchNextAtividades.mockReset();
    estado.fetchNextErros.mockReset();
    estado.atividades = [
      {
        id: 1,
        empresa_id: "soe",
        tabela: "repasses",
        registro: "r1",
        acao: "UPDATE",
        autor: "fin@exemplo.com",
        antes: { status: "aberto" },
        depois: { status: "aprovado" },
        criado_em: "2026-12-26T13:00:00Z",
      },
    ];
    estado.erros = [
      {
        id: 10,
        empresa_id: "soe",
        departamento: "financeiro",
        autor: "fin@exemplo.com",
        tipo: "gravacao",
        tela: "/repasses",
        mensagem: "Falha ao gravar",
        codigo: "42501",
        versao: "1.0.0",
        criado_em: "2026-12-26T13:30:00Z",
      },
    ];
  });

  afterEach(() => {
    cleanup();
  });

  it("diretor vê as duas abas, abre mudanças da atividade e só busca a aba aberta", () => {
    abrir("admin");

    const abaAtividades = screen.getByRole("tab", { name: "Atividades" });
    const abaErros = screen.getByRole("tab", { name: "Erros" });
    expect(abaAtividades).toBeInTheDocument();
    expect(abaErros).toBeInTheDocument();

    expect(estado.chamadasAtividades.at(-1)?.ligado).toBe(true);
    expect(estado.chamadasErros.at(-1)?.ligado).toBe(false);

    expect(screen.getByText("Mudou: repasse")).toBeInTheDocument();
    expect(screen.getByText(/fin@exemplo.com/)).toBeInTheDocument();

    const btnMudancas = screen.getByRole("button", { name: "Ver mudanças" });
    expect(btnMudancas).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(btnMudancas);
    expect(screen.getByRole("button", { name: "Ocultar mudanças" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByText(/de aberto para aprovado/)).toBeInTheDocument();

    fireEvent.mouseDown(abaErros, { button: 0 });
    fireEvent.click(abaErros);

    expect(estado.chamadasAtividades.at(-1)?.ligado).toBe(false);
    expect(estado.chamadasErros.at(-1)?.ligado).toBe(true);
    expect(screen.getByText("Falha ao gravar")).toBeInTheDocument();
    expect(screen.getByText("Não salvou")).toBeInTheDocument();
    expect(screen.getByText(/42501/)).toBeInTheDocument();
    expect(screen.getByText(/1.0.0/)).toBeInTheDocument();
  });

  it("quem só tem tecnologia vê só a aba Erros", () => {
    abrir("supervisor", ["tecnologia"]);

    expect(screen.queryByRole("tab", { name: "Atividades" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Erros" })).toBeInTheDocument();
    expect(estado.chamadasAtividades.at(-1)?.ligado).toBe(false);
    expect(estado.chamadasErros.at(-1)?.ligado).toBe(true);
    expect(screen.getByText("Falha ao gravar")).toBeInTheDocument();
  });

  it("vendedor é bloqueado", () => {
    abrir("comercial");

    expect(screen.getByText("Seu perfil não tem acesso a esta tela.")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
