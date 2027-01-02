import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FunilComEtapas } from "@/modulos/base/regras/etapas-do-acesso";
import { EtapasDoAcesso, ResumoDeEtapas } from "@/modulos/base/telas/etapas-do-acesso";

const mockDados = vi.hoisted(() => ({
  limites: new Map<string, string[]>(),
  funis: [] as FunilComEtapas[],
  salvar: vi.fn<(acesso: string, empresa: string, etapas: string[] | null) => Promise<boolean>>(),
  funisConsultados: vi.fn<(empresa: string) => void>(),
}));

vi.mock("@/modulos/base/dados/etapas-do-acesso", () => ({
  useLimitesDeEtapa: () => ({
    data: mockDados.limites,
    isPending: false,
    isError: false,
    error: null,
  }),
  useFunisComEtapas: (empresa: string) => {
    mockDados.funisConsultados(empresa);
    return {
      data: mockDados.funis,
      isPending: false,
      isError: false,
      error: null,
    };
  },
  salvarEtapasDoAcesso: (acesso: string, empresa: string, etapas: string[] | null) =>
    mockDados.salvar(acesso, empresa, etapas),
}));

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const FUNIS_BASE: FunilComEtapas[] = [
  {
    id: "f1",
    nome: "Prospecção",
    etapas: [
      { id: "e1", nome: "Novo" },
      { id: "e2", nome: "Qualificado" },
    ],
  },
  {
    id: "f2",
    nome: "Venda",
    etapas: [
      { id: "e3", nome: "Proposta" },
      { id: "e4", nome: "Fechado" },
    ],
  },
];

function montar(ui: ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidar = vi.spyOn(qc, "invalidateQueries");
  const resultado = render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
  return { ...resultado, invalidar };
}

describe("etapas do acesso", () => {
  beforeEach(() => {
    mockDados.limites = new Map();
    mockDados.funis = FUNIS_BASE;
    mockDados.salvar.mockReset();
    mockDados.salvar.mockResolvedValue(true);
    mockDados.funisConsultados.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it("abre com o que está gravado e ignora etapa que não existe mais", () => {
    mockDados.limites = new Map([["acc-1", ["e3", "sumiu", "e1"]]]);
    const fechar = vi.fn();

    montar(<EtapasDoAcesso acesso="acc-1" empresa="soe" nome="ana@exemplo.com" fechar={fechar} />);

    expect(screen.getByRole("radio", { name: "Vê só as etapas marcadas" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Vê todas as etapas" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Novo" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Qualificado" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Proposta" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Fechado" })).not.toBeChecked();
    expect(
      screen.getByText(
        "A pessoa só vê e move oportunidades entre as etapas marcadas. O contato continua visível.",
      ),
    ).toBeInTheDocument();
  });

  it("salvar sem etapa marcada mostra o aviso e não grava", () => {
    const fechar = vi.fn();

    montar(<EtapasDoAcesso acesso="acc-1" empresa="soe" nome="ana@exemplo.com" fechar={fechar} />);

    expect(screen.getByRole("radio", { name: "Vê todas as etapas" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Vê só as etapas marcadas" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar etapas" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Marque pelo menos uma etapa.");
    expect(mockDados.salvar).not.toHaveBeenCalled();
    expect(fechar).not.toHaveBeenCalled();
  });

  it("salvar grava a lista na ordem da tela, atualiza os dados e fecha", async () => {
    const fechar = vi.fn();
    const { invalidar } = montar(
      <EtapasDoAcesso acesso="acc-1" empresa="soe" nome="ana@exemplo.com" fechar={fechar} />,
    );

    fireEvent.click(screen.getByRole("radio", { name: "Vê só as etapas marcadas" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Fechado" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Novo" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar etapas" }));

    await waitFor(() => expect(fechar).toHaveBeenCalledTimes(1));
    expect(mockDados.salvar).toHaveBeenCalledWith("acc-1", "soe", ["e1", "e4"]);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["acesso-etapas"] });
  });

  it("'Vê todas' com limite grava null e sem limite só fecha", async () => {
    mockDados.limites = new Map([["acc-1", ["e1"]]]);
    const fecharComLimite = vi.fn();
    const { invalidar, unmount } = montar(
      <EtapasDoAcesso
        acesso="acc-1"
        empresa="soe"
        nome="ana@exemplo.com"
        fechar={fecharComLimite}
      />,
    );

    fireEvent.click(screen.getByRole("radio", { name: "Vê todas as etapas" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar etapas" }));

    await waitFor(() => expect(fecharComLimite).toHaveBeenCalledTimes(1));
    expect(mockDados.salvar).toHaveBeenCalledWith("acc-1", "soe", null);
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ["acesso-etapas"] });

    unmount();
    mockDados.limites = new Map();
    mockDados.salvar.mockClear();
    const fecharSemLimite = vi.fn();

    montar(
      <EtapasDoAcesso
        acesso="acc-2"
        empresa="soe"
        nome="bia@exemplo.com"
        fechar={fecharSemLimite}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Salvar etapas" }));

    expect(mockDados.salvar).not.toHaveBeenCalled();
    expect(fecharSemLimite).toHaveBeenCalledTimes(1);
  });

  it("resumo só aparece com limite e sem limite não consulta funis", () => {
    const semLimite = montar(<ResumoDeEtapas acesso="acc-1" empresa="soe" />);
    expect(semLimite.container).toBeEmptyDOMElement();
    expect(mockDados.funisConsultados).not.toHaveBeenCalled();
    semLimite.unmount();

    mockDados.limites = new Map([["acc-1", ["e1", "e3", "sumiu"]]]);
    montar(<ResumoDeEtapas acesso="acc-1" empresa="soe" />);
    expect(screen.getByText("Etapas: 2 de 4")).toBeInTheDocument();
    expect(mockDados.funisConsultados).toHaveBeenCalledWith("soe");
  });
});
