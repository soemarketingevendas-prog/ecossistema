import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { Funil } from "@/modulos/crm/dados/empresa";
import type { Resultado } from "@/modulos/crm/dados/importacao";
import { Contatos } from "@/modulos/crm/telas/empresa/contatos";

const dados = vi.hoisted(() => ({
  funis: [] as Funil[],
  vendedores: [] as string[],
  importarContatos: vi.fn(),
}));

vi.mock("@/modulos/crm/dados/empresa", () => {
  const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null });
  return {
    banco: { rpc: vi.fn(async () => ({ data: null, error: null })) },
    useContatosDa: () => ok([]),
    useEtiquetasDa: () => ok([]),
    useNegociosDa: () => ok([]),
    useFunisDa: () => ok(dados.funis),
    useVendedoresDa: () => ok(dados.vendedores),
    useGravar: () => async () => true,
  };
});

vi.mock("@/modulos/crm/dados/importacao", () => ({
  importarContatos: (...args: unknown[]) => dados.importarContatos(...args),
}));

const funilVendas: Funil = {
  id: "f1",
  nome: "Vendas",
  ordem: 1,
  modelo: "venda",
  etapas: [],
  checklist: [],
};

function arquivoCsv(conteudo: string, nome = "contatos.csv"): File {
  const bytes = new TextEncoder().encode(conteudo);
  const f = new File([bytes], nome, { type: "text/csv" });
  Object.defineProperty(f, "arrayBuffer", {
    value: async () => bytes.slice().buffer,
  });
  return f;
}

function comAcesso(tela: ReactNode, perfil: Perfil) {
  const qc = new QueryClient();
  const invalidar = vi.spyOn(qc, "invalidateQueries");
  const r = render(
    <QueryClientProvider client={qc}>
      <AcessoProvider
        value={montarAcesso("eu@exemplo.com", [
          {
            empresa_id: "soe",
            nome: "SOE",
            tipo: "propria",
            perfil,
            marca: null,
            modulos: ["crm"],
            setores: [],
            departamentos: {},
          } as unknown as LinhaAcesso,
        ])}
      >
        {tela}
      </AcessoProvider>
    </QueryClientProvider>,
  );
  return { ...r, invalidar };
}

beforeEach(() => {
  dados.funis = [funilVendas];
  dados.vendedores = ["ana@exemplo.com"];
  dados.importarContatos.mockReset();
});

describe("importar planilha de contatos", () => {
  it("vendedor não vê o botão e a gestão comercial vê", () => {
    const { unmount } = comAcesso(<Contatos empresa="soe" />, "comercial");
    expect(screen.queryByRole("button", { name: "Importar planilha" })).toBeNull();
    expect(screen.getByRole("button", { name: "Novo contato" })).toBeTruthy();
    unmount();

    comAcesso(<Contatos empresa="soe" />, "gestor_comercial");
    expect(screen.getByRole("button", { name: "Importar planilha" })).toBeTruthy();
  });

  it("escolhe um CSV, vê a conferência e só grava depois do clique", async () => {
    const resultadoOk: Resultado = {
      novos: 2,
      existem: 1,
      juntadas: 0,
      erros: [],
      parou: null,
    };
    dados.importarContatos.mockImplementation(
      async (
        _linhas: unknown,
        _destino: unknown,
        gravar: boolean,
        avancou?: (feitas: number, total: number) => void,
      ) => {
        if (gravar) avancou?.(2, 2);
        return resultadoOk;
      },
    );

    const { invalidar } = comAcesso(<Contatos empresa="soe" />, "gestor_comercial");
    fireEvent.click(screen.getByRole("button", { name: "Importar planilha" }));

    const entrada = screen.getByLabelText("Arquivo da planilha");
    fireEvent.change(entrada, {
      target: {
        files: [
          arquivoCsv("Nome;Telefone;Cidade\nAna;11999990001;Natal\nBruno;11999990002;Recife\n"),
        ],
      },
    });

    const conferir = await screen.findByRole("button", { name: "Conferir" });
    expect(conferir).toBeEnabled();
    fireEvent.click(conferir);

    const importar = await screen.findByRole("button", { name: "Importar 2 contatos" });
    expect(screen.getByText("2 novos")).toBeTruthy();
    expect(screen.getByText("1 já existe e não muda")).toBeTruthy();
    expect(dados.importarContatos).toHaveBeenCalledTimes(1);
    expect(dados.importarContatos.mock.calls[0]?.[2]).toBe(false);

    fireEvent.click(importar);

    expect(await screen.findByText("2 contatos importados")).toBeTruthy();
    expect(dados.importarContatos).toHaveBeenCalledTimes(2);
    expect(dados.importarContatos.mock.calls[1]?.[2]).toBe(true);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["crm", "soe"] });
  });

  it("sem coluna de nome o botão Conferir fica desligado", async () => {
    comAcesso(<Contatos empresa="soe" />, "gestor_comercial");
    fireEvent.click(screen.getByRole("button", { name: "Importar planilha" }));

    const entrada = screen.getByLabelText("Arquivo da planilha");
    fireEvent.change(entrada, {
      target: {
        files: [arquivoCsv("Telefone;Cidade\n11999990001;Natal\n")],
      },
    });

    const conferir = await screen.findByRole("button", { name: "Conferir" });
    expect(conferir).toBeDisabled();
    expect(screen.getByText(/Escolha qual coluna é o Nome/)).toBeTruthy();
    expect(dados.importarContatos).not.toHaveBeenCalled();
  });
});
