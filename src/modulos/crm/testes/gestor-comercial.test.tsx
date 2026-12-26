import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import type { FunilComEtapas, Negocio } from "@/modulos/crm/dados/negocios";
import { DetalheNegocio } from "@/modulos/crm/telas/detalhe-negocio";
import { usePodeMudar } from "@/modulos/crm/telas/empresa/oportunidade";

const banco = vi.hoisted(() => ({
  linhas: {} as Record<string, Record<string, unknown>[]>,
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

vi.mock("@/components/base", async () => {
  const real = await vi.importActual<typeof import("@/components/base")>("@/components/base");
  return {
    ...real,
    Escolha: ({
      value,
      onChange,
      opcoes,
      placeholder = "Escolha",
      disabled = false,
      rotulo,
    }: {
      value: string;
      onChange: (v: string) => void;
      opcoes: { v: string; l: string }[];
      placeholder?: string;
      disabled?: boolean;
      rotulo?: string;
    }) => (
      <select
        aria-label={rotulo ?? placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {opcoes.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
    ),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const filtros: ((l: Record<string, unknown>) => boolean)[] = [];
      const q: Record<string, unknown> = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq: (col: string, val: unknown) => {
          filtros.push((l) => l[col] === val);
          return q;
        },
        in: (col: string, vals: unknown[]) => {
          filtros.push((l) => vals.includes(l[col]));
          return q;
        },
        then: (ok: (v: unknown) => void) => {
          const dados = (banco.linhas[tabela] ?? []).filter((l) => filtros.every((f) => f(l)));
          ok({ data: dados, error: null });
        },
      };
      return q;
    },
  },
}));

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
const texto = () => document.body.textContent ?? "";

const etapaAberta = {
  id: "et-1",
  chave: "novo",
  nome: "Novo",
  ordem: 1,
  tipo: "aberta",
  automatica: false,
};

const funis: FunilComEtapas[] = [
  {
    id: "fun-1",
    nome: "Principal",
    ordem: 1,
    etapas: [
      etapaAberta,
      {
        id: "et-2",
        chave: "proposta",
        nome: "Proposta",
        ordem: 2,
        tipo: "aberta",
        automatica: false,
      },
    ],
  },
];

function lead(responsavel: string | null = "vendas1@exemplo.com"): Negocio {
  return {
    id: "neg-1",
    contato_id: "con-1",
    funil_id: "fun-1",
    etapa_id: "et-1",
    responsavel,
    situacao: "aberto",
    motivo_perda: null,
    proximo_contato: null,
    etapa_desde: "2026-01-01T12:00:00Z",
    criado_em: "2026-01-01T12:00:00Z",
    etapa: etapaAberta,
    contato: {
      id: "con-1",
      nome: "Maria",
      telefone: "11999990000",
      email: "maria@exemplo.com",
      cidade: "São Paulo",
      bairro: "Centro",
      origem: "Site",
      observacao: null,
      responsavel,
      aluno: {
        categoria: "B",
        cambio: "automatico",
        modelos: null,
        horarios: null,
        licenca_aprendizagem: false,
      },
    },
  };
}

function linha(empresa_id: string, nome: string, perfil: Perfil, modulos: string[]): LinhaAcesso {
  return { empresa_id, nome, tipo: "propria", perfil, modulos, marca: null, setores: [] };
}

async function desmontar() {
  if (!raiz) return;
  const antiga = raiz;
  raiz = null;
  await act(async () => antiga.unmount());
  document.body.innerHTML = "";
}

async function montar(tela: ReactNode, email: string, linhas: LinhaAcesso[]) {
  await desmontar();
  const caixa = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caixa);
  await act(async () => {
    raiz?.render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AcessoProvider value={montarAcesso(email, linhas)}>{tela}</AcessoProvider>
      </QueryClientProvider>,
    );
  });
}

function ConferirPodeMudar({
  empresa,
  responsavel,
}: {
  empresa: string;
  responsavel: string | null;
}) {
  const podeMudar = usePodeMudar(empresa);
  return <p>{podeMudar({ responsavel }) ? "pode" : "não pode"}</p>;
}

describe("gestor comercial", () => {
  beforeEach(() => {
    banco.linhas = {
      acessos: [
        {
          email: "gestor@exemplo.com",
          empresa_id: "via-direta",
          perfil: "gestor_comercial",
          ativo: true,
        },
        {
          email: "vendas1@exemplo.com",
          empresa_id: "via-direta",
          perfil: "comercial",
          ativo: true,
        },
        {
          email: "vendas1@exemplo.com",
          empresa_id: "via-direta",
          perfil: "gestor_comercial",
          ativo: true,
        },
        {
          email: "suporte@exemplo.com",
          empresa_id: "via-direta",
          perfil: "suporte",
          ativo: true,
        },
      ],
      negocio_historico: [],
    };
  });

  afterEach(async () => {
    await desmontar();
  });

  it("gestor comercial edita e passa adiante o lead de outro vendedor", async () => {
    await montar(
      <DetalheNegocio negocio={lead("vendas1@exemplo.com")} funis={funis} fechar={() => {}} />,
      "gestor@exemplo.com",
      [linha("via-direta", "Via Direta", "gestor_comercial", ["crm", "aulas"])],
    );

    await vi.waitFor(() =>
      expect(document.querySelector('[aria-label="Passar para outro vendedor"]')).not.toBeNull(),
    );
    expect(texto()).toContain("Editar cadastro");
    expect(texto()).toContain("Passar para outro vendedor");
  });

  it("gestor comercial não vê Vender pacote no lead de outro vendedor", async () => {
    await montar(
      <DetalheNegocio negocio={lead("vendas1@exemplo.com")} funis={funis} fechar={() => {}} />,
      "gestor@exemplo.com",
      [linha("via-direta", "Via Direta", "gestor_comercial", ["crm", "aulas"])],
    );

    await vi.waitFor(() => expect(texto()).toContain("Nada registrado ainda."));
    expect(texto()).toContain("Editar cadastro");
    expect(texto()).not.toContain("Vender pacote");
  });

  it("gestor comercial vê Vender pacote no próprio lead", async () => {
    await montar(
      <DetalheNegocio negocio={lead("gestor@exemplo.com")} funis={funis} fechar={() => {}} />,
      "gestor@exemplo.com",
      [linha("via-direta", "Via Direta", "gestor_comercial", ["crm", "aulas"])],
    );

    await vi.waitFor(() => expect(texto()).toContain("Nada registrado ainda."));
    expect(texto()).toContain("Vender pacote");
  });

  it("vendedor não edita nem passa adiante o lead de outro", async () => {
    await montar(
      <DetalheNegocio negocio={lead("vendas1@exemplo.com")} funis={funis} fechar={() => {}} />,
      "vendas2@exemplo.com",
      [linha("via-direta", "Via Direta", "comercial", ["crm", "aulas"])],
    );

    await vi.waitFor(() => expect(texto()).toContain("Nada registrado ainda."));
    expect(texto()).toContain("Maria");
    expect(texto()).not.toContain("Editar cadastro");
    expect(texto()).not.toContain("Passar para outro vendedor");
    expect(texto()).not.toContain("Vender pacote");
  });

  it("a lista para passar o lead inclui o gestor comercial", async () => {
    await montar(
      <DetalheNegocio negocio={lead("vendas1@exemplo.com")} funis={funis} fechar={() => {}} />,
      "gestor@exemplo.com",
      [linha("via-direta", "Via Direta", "gestor_comercial", ["crm", "aulas"])],
    );

    const select = await vi.waitFor(() => {
      const el = document.querySelector<HTMLSelectElement>(
        '[aria-label="Passar para outro vendedor"]',
      );
      if (!el) throw new Error("Campo não encontrado");
      return el;
    });

    const opcoes = [...select.querySelectorAll("option")].map((o) => o.value).filter(Boolean);
    expect(opcoes).toEqual(["gestor@exemplo.com", "vendas1@exemplo.com"]);
  });

  it("gestor comercial pode mudar oportunidade de outro vendedor no CRM", async () => {
    await montar(
      <ConferirPodeMudar empresa="soe" responsavel="vendas1@exemplo.com" />,
      "gestor@exemplo.com",
      [linha("soe", "SOE", "gestor_comercial", ["crm"])],
    );
    expect(texto()).toBe("pode");

    await montar(
      <ConferirPodeMudar empresa="soe" responsavel="vendas1@exemplo.com" />,
      "vendas2@exemplo.com",
      [linha("soe", "SOE", "comercial", ["crm"])],
    );
    expect(texto()).toBe("não pode");
  });
});
