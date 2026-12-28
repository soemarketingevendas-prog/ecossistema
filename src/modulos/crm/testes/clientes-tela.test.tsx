import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { Cliente, Tarefa } from "@/modulos/crm/dados/empresa";
import { Clientes } from "@/modulos/crm/telas/empresa/clientes";
import { Tarefas } from "@/modulos/crm/telas/empresa/tarefas";

const dados = vi.hoisted(() => ({
  clientes: [] as unknown[],
  tarefas: [] as unknown[],
  contatos: null as { id: string; nome: string }[] | null,
  gerenciadores: new Map<string, string>(),
  rpc: vi.fn(async () => ({ data: null, error: null })),
}));

vi.mock("@/modulos/crm/dados/empresa", () => {
  const ok = (data: unknown) => ({ data, isPending: false, isError: false, error: null });
  return {
    banco: { rpc: dados.rpc },
    useClientesDa: () => ok(dados.clientes),
    useGerenciadoresDa: () => ok(dados.gerenciadores),
    useTarefasDe: () => ok(dados.tarefas),
    useEscolhaDeContato: () => dados.contatos,
    useGravar: () => async (acao?: () => Promise<unknown>) => (await acao?.(), true),
  };
});

const lara: Cliente = {
  id: "c1",
  nome: "Lara Amostra",
  telefone: "(00) 90000-0001",
  email: "lara@exemplo.com",
  cidade: "Natal",
  primeira_compra: "2026-11-10T15:00:00Z",
  ultimo_contato: "2026-12-05T15:00:00Z",
};
const joao: Cliente = {
  ...lara,
  id: "c2",
  nome: "João Fictício",
  telefone: null,
  cidade: "Recife",
};
const comAcesso = (
  tela: React.ReactNode,
  perfil: Perfil = "treinador",
  departamentos: Record<string, "ver" | "mexer"> = {},
) =>
  render(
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
          departamentos,
        } as unknown as LinhaAcesso,
      ])}
    >
      {tela}
    </AcessoProvider>,
  );

beforeEach(() => {
  dados.clientes = [lara, joao];
  dados.tarefas = [];
  dados.contatos = null;
  dados.gerenciadores = new Map([["c1", "https://business.facebook.com/lara"]]);
  dados.rpc.mockClear();
});

describe("gerenciador de anúncios do cliente", () => {
  it("quem cuida do cliente ganha o botão que abre o endereço, sem poder trocar", () => {
    comAcesso(<Clientes empresa="soe" />, "trafego");
    const link = screen.getByRole("link", { name: /gerenciador de anúncios de Lara Amostra/ });
    expect(link.getAttribute("href")).toBe("https://business.facebook.com/lara");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Endereço do gerenciador/ })).toBeNull();
  });

  it("a direção define, troca e tira o endereço", async () => {
    comAcesso(<Clientes empresa="soe" />, "admin");
    fireEvent.click(
      screen.getByRole("button", { name: "Endereço do gerenciador de João Fictício" }),
    );
    const campo = screen.getByLabelText("Endereço do gerenciador");
    expect(campo).toHaveProperty("value", "");
    expect(screen.getByRole("button", { name: "Salvar" })).toHaveProperty("disabled", true);
    fireEvent.change(campo, { target: { value: " https://business.facebook.com/joao " } });
    fireEvent.submit(campo.closest("form")!);
    await vi.waitFor(() =>
      expect(dados.rpc).toHaveBeenCalledWith("salvar_gerenciador", {
        p_contato: "c2",
        p_endereco: "https://business.facebook.com/joao",
      }),
    );
    await vi.waitFor(() => expect(screen.queryByLabelText("Endereço do gerenciador")).toBeNull());
    fireEvent.click(
      screen.getByRole("button", { name: "Endereço do gerenciador de Lara Amostra" }),
    );
    const outro = screen.getByLabelText("Endereço do gerenciador");
    expect(outro).toHaveProperty("value", "https://business.facebook.com/lara");
    fireEvent.change(outro, { target: { value: "" } });
    fireEvent.submit(outro.closest("form")!);
    await vi.waitFor(() =>
      expect(dados.rpc).toHaveBeenCalledWith("salvar_gerenciador", {
        p_contato: "c1",
        p_endereco: "",
      }),
    );
  });
});

describe("clientes do CS", () => {
  it("mostra contato e datas, sem valor nem botão de editar", () => {
    comAcesso(<Clientes empresa="soe" />);
    for (const t of ["Lara Amostra", "lara@exemplo.com", "(00) 90000-0001", "Natal"])
      expect(document.body.textContent).toContain(t);
    expect(document.body.textContent).toContain("10/11/2026");
    expect(document.body.textContent).toContain("05/12/2026");
    expect(document.body.textContent).not.toContain("R$");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("mostra quem cuida de cada parte da venda", () => {
    const parte = { parte: "p1", negocio: "n1", responsavel: "neto@exemplo.com" };
    dados.clientes = [
      {
        ...lara,
        partes: [
          { ...parte, nome: "Implantação do CRM", feita_em: null },
          { ...parte, parte: "p2", nome: "Treinamento", feita_em: "2026-12-01T12:00:00Z" },
        ],
      },
    ];
    comAcesso(<Clientes empresa="soe" />);
    expect(document.body.textContent).toContain(
      "Implantação do CRM: neto@exemplo.com (em andamento)",
    );
    expect(document.body.textContent).toContain("Treinamento: neto@exemplo.com (concluída)");
  });

  it("busca por nome sem acento, telefone só com números e cidade", () => {
    comAcesso(<Clientes empresa="soe" />);
    const busca = screen.getByRole("searchbox");
    const procurar = (value: string) => fireEvent.change(busca, { target: { value } });
    procurar("joao");
    expect(screen.queryByText("Lara Amostra")).toBeNull();
    expect(screen.getByText("João Fictício")).toBeTruthy();
    procurar("900000001");
    expect(screen.getByText("Lara Amostra")).toBeTruthy();
    expect(screen.queryByText("João Fictício")).toBeNull();
    procurar("recife");
    expect(screen.getByText("João Fictício")).toBeTruthy();
    procurar("ninguém");
    expect(screen.getByText("Nenhum cliente encontrado.")).toBeTruthy();
  });

  it("sem cliente nenhum explica quando aparece", () => {
    dados.clientes = [];
    comAcesso(<Clientes empresa="soe" />);
    expect(screen.getByText("Quem comprar aparece aqui.")).toBeTruthy();
  });
});

describe("tarefas dos cargos de setor", () => {
  const tarefa: Tarefa = {
    id: "t1",
    empresa_id: "soe",
    titulo: "Ligar",
    vence_em: null,
    responsavel: "carol@exemplo.com",
    feita_em: null,
    contato_id: null,
    negocio_id: null,
    parte_id: null,
    contato: null,
  };
  it("mostra de quem é a tarefa quando não é da própria pessoa", () => {
    dados.tarefas = [
      tarefa,
      { ...tarefa, id: "t2", titulo: "Minha", responsavel: "eu@exemplo.com" },
    ];
    comAcesso(<Tarefas empresa="soe" />);
    expect(screen.getByText(/carol@exemplo.com/)).toBeTruthy();
    expect(screen.queryByText(/eu@exemplo.com/)).toBeNull();
  });
  it("no painel do grupo mostra só as da pessoa, com a empresa, até ela pedir as da equipe", () => {
    dados.tarefas = [
      tarefa,
      { ...tarefa, id: "t2", titulo: "Minha", responsavel: "eu@exemplo.com" },
    ];
    comAcesso(<Tarefas />);
    expect(screen.getByText("Minha")).toBeTruthy();
    expect(screen.getByText("SOE")).toBeTruthy();
    expect(screen.queryByText("Ligar")).toBeNull();
    expect(screen.getByRole("combobox", { name: "De quem" })).toBeTruthy();
  });
  it("treinador cria tarefa sem o campo Contato; quem vende continua com ele", () => {
    const { unmount } = comAcesso(<Tarefas empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    expect(screen.getByLabelText("O que fazer")).toBeTruthy();
    expect(screen.queryByLabelText("Contato")).toBeNull();
    unmount();
    dados.contatos = [];
    comAcesso(<Tarefas empresa="soe" />);
    fireEvent.click(screen.getByRole("button", { name: "Nova tarefa" }));
    expect(screen.getByLabelText("Contato")).toBeTruthy();
  });
  it("quem só vê um departamento abre tarefas sem botão de criar nem marcar", () => {
    dados.tarefas = [tarefa];
    comAcesso(<Tarefas empresa="soe" />, "personalizado", { comercial: "ver" });
    expect(screen.queryByRole("button", { name: "Nova tarefa" })).toBeNull();
    expect(screen.getByRole("checkbox")).toBeDisabled();
  });
});
