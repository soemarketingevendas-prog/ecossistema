import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent } from "@testing-library/react";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { Quadro } from "@/modulos/base/dados/inicio";
import type { Depto } from "@/modulos/base/regras/inicio";
import { Inicio } from "@/modulos/base/telas/inicio";

interface RetornoQuadro {
  data: Quadro | undefined;
  error: unknown;
  isPending: boolean;
  isError: boolean;
}

const quadroMock = vi.hoisted(() => ({
  fn: vi.fn<(depto: Depto, escolhida: string | null, dias: number) => RetornoQuadro>(),
}));

vi.mock("@tanstack/react-router", () => ({
  Navigate: ({ to }: { to: string }) => <p>foi para {to}</p>,
  Link: ({
    children,
    to: _to,
    params: _params,
    ...props
  }: {
    children: ReactNode;
    to?: string;
    params?: Record<string, string>;
    [k: string]: unknown;
  }) => (
    <a href="/" {...props}>
      {children}
    </a>
  ),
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

vi.mock("@/modulos/base/dados/inicio", () => ({
  useQuadro: (depto: Depto, escolhida: string | null, dias: number) =>
    quadroMock.fn(depto, escolhida, dias),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
const texto = () => document.body.textContent ?? "";
const titulosDepto = () =>
  [...document.querySelectorAll("section h2")].map((h) => h.textContent ?? "");

const ok = (data: Quadro): RetornoQuadro => ({
  data,
  error: null,
  isPending: false,
  isError: false,
});

const quadroSimples = (depto: Depto): Quadro => ({
  numeros: [
    {
      id: `${depto}-1`,
      nome: `Total ${depto}`,
      valor: "10",
      nota: "no período",
      itens: [{ titulo: `Item ${depto}`, detalhe: "Detalhe", quando: "25/12/2026" }],
    },
  ],
  barras: [],
  fora: [],
});

function linha(
  empresa_id: string,
  nome: string,
  perfil: Perfil,
  modulos: string[] = ["crm", "aulas", "conversas"],
  tipo = "propria",
): LinhaAcesso {
  return { empresa_id, nome, tipo, perfil, modulos, marca: null, setores: [] };
}

async function abrir(linhas: LinhaAcesso[]) {
  if (raiz) {
    const antiga = raiz;
    raiz = null;
    await act(async () => antiga.unmount());
    document.body.innerHTML = "";
  }
  const caixa = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caixa);
  await act(async () => {
    raiz?.render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AcessoProvider value={montarAcesso("a@exemplo.com", linhas)}>
          <Inicio />
        </AcessoProvider>
      </QueryClientProvider>,
    );
  });
}

const DIRECAO = [
  "Comercial",
  "Marketing e tráfego",
  "Sucesso do cliente",
  "Treinamento",
  "Financeiro",
  "Operação",
  "Atendimento",
];

describe("tela inicial por cargo", () => {
  beforeEach(() => {
    quadroMock.fn.mockReset();
    quadroMock.fn.mockImplementation((depto) => ok(quadroSimples(depto)));
  });

  afterEach(async () => {
    if (raiz) {
      const antiga = raiz;
      raiz = null;
      await act(async () => antiga.unmount());
    }
    document.body.innerHTML = "";
  });

  it("cada cargo vê só os departamentos dele", async () => {
    const casos: [Perfil, string[]][] = [
      [
        "super",
        [
          "Comercial",
          "Marketing e tráfego",
          "Sucesso do cliente",
          "Treinamento",
          "Financeiro",
          "Operação",
          "Atendimento",
          "Implantação",
        ],
      ],
      ["admin", DIRECAO],
      ["socio", DIRECAO],
      ["gestor_comercial", ["Comercial", "Operação"]],
      ["comercial", ["Comercial"]],
      ["financeiro", ["Financeiro", ...DIRECAO.filter((d) => d !== "Financeiro")]],
      ["cs", ["Sucesso do cliente"]],
      ["social_media", ["Marketing e tráfego"]],
      ["treinador", ["Treinamento"]],
      ["suporte", ["Operação", "Atendimento"]],
      ["trafego", ["Marketing e tráfego"]],
      ["estrategista", ["Comercial", "Marketing e tráfego"]],
      ["gestor_crm", ["Implantação"]],
    ];
    for (const [perfil, esperado] of casos) {
      await abrir([linha("via-direta", "Via Direta", perfil)]);
      expect(titulosDepto(), perfil).toEqual(esperado);
      if (perfil === "comercial") {
        expect(texto()).toContain("Só os seus leads e vendas em Via Direta.");
      }
      if (perfil === "gestor_crm") {
        expect(document.querySelectorAll("ul a")).toHaveLength(0);
      }
    }
  });

  it("clicar no número abre a lista e clicar de novo fecha", async () => {
    quadroMock.fn.mockReturnValue(
      ok({
        numeros: [
          {
            id: "leads",
            nome: "Leads novos",
            valor: "2",
            nota: "+10% que no período anterior",
            itens: [
              { titulo: "Maria Silva", detalhe: "Novo · ana@exemplo.com", quando: "24/12/2026" },
              { titulo: "João Costa", detalhe: "Proposta · ana@exemplo.com", quando: "23/12/2026" },
            ],
          },
        ],
        barras: [],
        fora: [],
      }),
    );

    await abrir([linha("via-direta", "Via Direta", "comercial")]);

    const botao = [...document.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Leads novos"),
    );
    expect(botao).toBeDefined();
    expect(botao?.getAttribute("aria-expanded")).toBe("false");
    expect(texto()).not.toContain("Maria Silva");

    await act(async () => {
      fireEvent.click(botao!);
    });
    expect(botao?.getAttribute("aria-expanded")).toBe("true");
    expect(texto()).toContain("Maria Silva");
    expect(texto()).toContain("João Costa");

    await act(async () => {
      fireEvent.click(botao!);
    });
    expect(botao?.getAttribute("aria-expanded")).toBe("false");
    expect(texto()).not.toContain("Maria Silva");
  });

  it("avisa em qual empresa o número é só da pessoa", async () => {
    await abrir([linha("soe", "SOE", "comercial"), linha("soe-sales", "SOE Sales", "admin")]);
    expect(texto()).toContain("Só os seus leads e vendas em SOE.");
  });

  it("número não ligado não é botão", async () => {
    quadroMock.fn.mockReturnValue(
      ok({
        numeros: [
          {
            id: "origens",
            nome: "Origem dos leads",
            valor: "2",
            nota: "para 5 leads do período",
            itens: [{ titulo: "Google", detalhe: "5 leads", quando: "" }],
          },
          {
            id: "gasto",
            nome: "Gasto em anúncios",
            valor: null,
            nota: "depende da conexão com Meta e Google",
            itens: null,
          },
        ],
        barras: [],
        fora: [],
      }),
    );

    await abrir([linha("via-direta", "Via Direta", "trafego")]);

    expect(texto()).toContain("Ainda não ligado");
    expect(texto()).toContain("depende da conexão com Meta e Google");
    const botoes = [...document.querySelectorAll("button")];
    expect(botoes.some((b) => b.textContent?.includes("Origem dos leads"))).toBe(true);
    expect(botoes.some((b) => b.textContent?.includes("Gasto em anúncios"))).toBe(false);
    expect(botoes.some((b) => b.textContent?.includes("Ainda não ligado"))).toBe(false);
  });

  it("se um departamento falha, os outros continuam", async () => {
    quadroMock.fn.mockImplementation((depto) =>
      depto === "financeiro"
        ? {
            data: undefined,
            error: { message: "Erro no financeiro" },
            isPending: false,
            isError: true,
          }
        : ok(quadroSimples(depto)),
    );

    await abrir([linha("via-direta", "Via Direta", "admin")]);

    expect(texto()).toContain("Erro no financeiro");
    expect(texto()).toContain("Total comercial");
    expect(texto()).toContain("Total operacao");
    expect(texto()).toContain("Total atendimento");
  });

  it("lista longa abre de 50 em 50", async () => {
    const itens = Array.from({ length: 120 }, (_, i) => ({
      titulo: `Cliente ${i + 1}`,
      detalhe: "Novo",
      quando: "24/12/2026",
    }));
    quadroMock.fn.mockReturnValue(
      ok({
        numeros: [{ id: "leads", nome: "Leads novos", valor: "120", nota: "", itens }],
        barras: [],
        fora: [],
      }),
    );

    await abrir([linha("via-direta", "Via Direta", "comercial")]);

    const botaoNumero = [...document.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Leads novos"),
    );
    await act(async () => {
      fireEvent.click(botaoNumero!);
    });
    expect(texto()).toContain("Cliente 1");
    expect(texto()).toContain("Cliente 50");
    expect(texto()).not.toContain("Cliente 51");

    const mais1 = [...document.querySelectorAll("button")].find(
      (b) => b.textContent === "Mostrar mais",
    );
    expect(mais1).toBeDefined();
    await act(async () => {
      fireEvent.click(mais1!);
    });
    expect(texto()).toContain("Cliente 100");
    expect(texto()).not.toContain("Cliente 101");

    const mais2 = [...document.querySelectorAll("button")].find(
      (b) => b.textContent === "Mostrar mais",
    );
    expect(mais2).toBeDefined();
    await act(async () => {
      fireEvent.click(mais2!);
    });
    expect(texto()).toContain("Cliente 120");
    expect(
      [...document.querySelectorAll("button")].find((b) => b.textContent === "Mostrar mais"),
    ).toBeUndefined();
  });

  it("estrategista vê o total e o aviso, sem nome de cliente", async () => {
    quadroMock.fn.mockImplementation((depto) =>
      depto === "comercial"
        ? ok({
            numeros: [
              {
                id: "leads",
                nome: "Leads novos",
                valor: "14",
                nota: "igual ao período anterior",
                itens: null,
              },
            ],
            barras: [],
            fora: [],
          })
        : ok(quadroSimples(depto)),
    );

    await abrir([linha("via-direta", "Via Direta", "estrategista")]);

    expect(texto()).toContain("14");
    expect(texto()).toContain("Você vê só o total, sem dados de cliente.");
    const secaoComercial = [...document.querySelectorAll("section")].find(
      (s) => s.querySelector("h2")?.textContent === "Comercial",
    );
    expect(secaoComercial?.querySelectorAll("button")).toHaveLength(0);
  });

  it("consultor vê o aviso", async () => {
    await abrir([linha("via-direta", "Via Direta", "consultor")]);

    expect(texto()).toContain(
      "Seu acesso está liberado. Os números aparecem aqui quando o diretor escolher o que você pode ver.",
    );
    expect(titulosDepto()).toEqual([]);
    expect(quadroMock.fn).not.toHaveBeenCalled();
  });

  it("instrutor segue para as aulas dele", async () => {
    await abrir([linha("via-direta", "Via Direta", "instrutor")]);
    expect(texto()).toBe("foi para /painel");
  });

  it("pessoa de empresa cliente não vê a página do grupo", async () => {
    await abrir([linha("cfc", "CFC Modelo", "admin", ["crm", "conversas"], "cliente")]);
    expect(texto()).toBe("foi para /painel");
  });

  it("trocar a empresa muda os números", async () => {
    quadroMock.fn.mockImplementation((depto, escolhida) => {
      if (depto !== "comercial") return ok(quadroSimples(depto));
      return ok({
        numeros: [
          {
            id: "leads",
            nome: "Leads novos",
            valor: escolhida === "soe" ? "19" : "47",
            nota: "",
            itens: [
              {
                titulo: escolhida === "soe" ? "Lead SOE" : "Lead Geral",
                detalhe: escolhida === "soe" ? "SOE" : "Via Direta",
                quando: "24/12/2026",
              },
            ],
          },
        ],
        barras: [],
        fora: [],
      });
    });

    await abrir([
      linha("via-direta", "Via Direta", "admin", ["crm", "aulas"]),
      linha("soe", "SOE", "admin", ["crm", "conversas"]),
    ]);

    const seletor = document.querySelector<HTMLSelectElement>('select[aria-label="Empresa"]');
    expect(seletor).not.toBeNull();
    expect([...seletor!.options].map((o) => o.textContent)).toEqual([
      "Todas as minhas",
      "Via Direta",
      "SOE",
    ]);
    expect(texto()).toContain("47");

    const botaoLeads = [...document.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Leads novos"),
    );
    await act(async () => {
      fireEvent.click(botaoLeads!);
    });
    expect(texto()).toContain("Lead Geral");

    await act(async () => {
      fireEvent.change(seletor!, { target: { value: "soe" } });
    });
    expect(quadroMock.fn).toHaveBeenCalledWith("comercial", "soe", 30);
    expect(texto()).toContain("19");
    expect(texto()).not.toContain("47");
    expect(texto()).not.toContain("Lead Geral");
    expect(texto()).not.toContain("Lead SOE");
  });

  it("super vê as sete empresas do grupo na ordem e só com a logo", async () => {
    await abrir([
      linha("elevare", "Elevare", "super"),
      linha("viagemads", "ViagemAds", "super"),
      linha("soe", "SOE", "super"),
      linha("elevauto", "Elevauto", "super"),
      linha("via-direta", "Via Direta", "super"),
      linha("studio-ufo", "Studio UFO", "super"),
      linha("soe-sales", "SOE Sales", "super"),
    ]);

    expect(document.querySelector("h1")?.textContent).toBe("ROTA");

    const links = [...document.querySelectorAll("ul a")];
    expect(links).toHaveLength(7);
    expect(links.map((a) => a.getAttribute("data-marca"))).toEqual([
      "via-direta",
      "soe",
      "soe-sales",
      "studio-ufo",
      "viagemads",
      "elevauto",
      "elevare",
    ]);
    expect(links.map((a) => a.getAttribute("aria-label"))).toEqual([
      "Entrar em Via Direta",
      "Entrar em SOE",
      "Entrar em SOE Sales",
      "Entrar em Studio UFO",
      "Entrar em ViagemAds",
      "Entrar em Elevauto",
      "Entrar em Elevare",
    ]);
    for (const link of links) {
      expect(link.textContent?.trim()).toBe("");
    }
  });
});
