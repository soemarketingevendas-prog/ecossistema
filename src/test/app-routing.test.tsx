import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { fireEvent } from "@testing-library/react";
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppSidebar, GRUPO, empresaDoCaminho } from "@/components/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { routeTree } from "@/routeTree.gen";

type EstadoRota = { location: { pathname: string } };
type LinkProps = ComponentProps<"a"> & { to: string; params?: Record<string, string> };

const rota = vi.hoisted(() => ({ caminho: "/", navegar: vi.fn() }));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const atual = await importOriginal<typeof import("@tanstack/react-router")>();
  return {
    ...atual,
    Link: ({ to, params, children, ...props }: LinkProps) => {
      const href = params
        ? Object.entries(params).reduce((u, [k, v]) => u.replace(`$${k}`, v), to)
        : to;
      return (
        <a {...props} href={href}>
          {children}
        </a>
      );
    },
    useNavigate: () => rota.navegar,
    useRouterState: ({ select }: { select: (s: EstadoRota) => unknown }) =>
      select({ location: { pathname: rota.caminho } }),
  };
});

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

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;

function linha(
  empresa_id: string,
  nome: string,
  perfil: Perfil,
  modulos: string[],
  tipo = "propria",
): LinhaAcesso {
  return { empresa_id, nome, tipo, perfil, modulos, marca: null, setores: [] };
}

async function abrirMenu(caminho: string, linhas: LinhaAcesso[]) {
  if (raiz) {
    const antiga = raiz;
    raiz = null;
    await act(async () => antiga.unmount());
    document.body.innerHTML = "";
  }
  rota.caminho = caminho;
  const caixa = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caixa);
  await act(async () => {
    raiz?.render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AcessoProvider value={montarAcesso("a@exemplo.com", linhas)}>
          <SidebarProvider>
            <AppSidebar />
          </SidebarProvider>
        </AcessoProvider>
      </QueryClientProvider>,
    );
  });
}

const SELETOR_ITEM = '[data-sidebar="menu-button"]';
const itensMenu = () =>
  [...document.querySelectorAll<HTMLAnchorElement>(SELETOR_ITEM)].map((a) => ({
    rotulo: a.textContent ?? "",
    href: a.getAttribute("href"),
    ativo: a.getAttribute("data-active") === "true",
  }));

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

describe("Menu lateral", () => {
  afterEach(async () => {
    rota.navegar.mockReset();
    if (raiz) {
      const antiga = raiz;
      raiz = null;
      await act(async () => antiga.unmount());
    }
    document.body.innerHTML = "";
  });

  it("diretor da SOE vê Acessos no menu da empresa dele", async () => {
    await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", "admin", ["crm", "conversas"])]);

    const itens = itensMenu();
    expect(itens.map((i) => i.rotulo)).toContain("Pipeline");
    expect(itens.at(-1)).toEqual({ rotulo: "Acessos", href: "/acessos", ativo: false });
  });

  it("gestor comercial não vê Acessos, Repasses nem Conexões", async () => {
    const linhas = [
      linha("via-direta", "Via Direta", "gestor_comercial", ["crm", "aulas"]),
      linha("soe", "SOE", "gestor_comercial", ["crm", "conversas"]),
    ];

    await abrirMenu("/painel", linhas);
    const via = itensMenu().map((i) => i.rotulo);
    expect(via).toContain("Painel da central");
    expect(via).not.toContain("Acessos");
    expect(via).not.toContain("Repasses");

    await abrirMenu("/marca/soe/pipeline", linhas);
    const soe = itensMenu().map((i) => i.rotulo);
    expect(soe).toContain("Pipeline");
    expect(soe).toContain("Relatórios");
    expect(soe).not.toContain("Acessos");
    expect(soe).not.toContain("Conexões");
  });

  it("em /acessos, quem não é da Via Direta continua vendo o menu da própria empresa", async () => {
    const linhas = [
      linha("soe-sales", "SOE Sales", "admin", ["crm", "conversas"]),
      linha("soe", "SOE", "admin", ["crm", "conversas"]),
    ];
    const acesso = montarAcesso("a@exemplo.com", linhas);
    expect(empresaDoCaminho("/acessos", acesso.empresas)).toBe("soe");

    await abrirMenu("/acessos", linhas);

    const logo = document.querySelector<HTMLImageElement>('[data-sidebar="header"] img');
    expect(logo?.getAttribute("alt")).toBe("SOE");

    const itens = itensMenu();
    expect(itens.map((i) => i.rotulo)).toContain("Pipeline");
    expect(itens.map((i) => i.rotulo)).not.toContain("Painel da central");
    expect(itens.find((i) => i.rotulo === "Acessos")).toEqual({
      rotulo: "Acessos",
      href: "/acessos",
      ativo: true,
    });
  });

  it("sócio e financeiro veem Acessos no menu", async () => {
    for (const p of ["socio", "financeiro"] as const) {
      await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", p, ["crm"])]);
      expect(
        itensMenu().map((i) => i.rotulo),
        p,
      ).toContain("Acessos");
    }
  });

  it("na Via Direta, o CS vê só as telas dele e o vendedor não ganha nenhuma", async () => {
    const via = (p: Perfil) => [linha("via-direta", "Via Direta", p, ["crm", "aulas"])];
    await abrirMenu("/marca/via-direta/clientes", via("cs"));
    expect(itensMenu().map((i) => [i.rotulo, i.href, i.ativo])).toEqual([
      ["Clientes", "/marca/via-direta/clientes", true],
      ["Agenda da equipe", "/marca/via-direta/agenda", false],
      ["Tarefas", "/marca/via-direta/tarefas", false],
    ]);
    await abrirMenu("/painel", via("comercial"));
    expect(itensMenu().map((i) => i.rotulo)).not.toContain("Tarefas");
    await abrirMenu("/painel", via("admin"));
    const doDiretor = itensMenu().map((i) => i.rotulo);
    expect(doDiretor).toContain("Clientes");
    expect(doDiretor.at(-1)).toBe("Acessos");
  });

  it("diretor de empresa cliente não vê Acessos", async () => {
    await abrirMenu("/marca/clinica/pipeline", [
      linha("clinica", "Clínica", "admin", ["crm", "conversas"], "cliente"),
    ]);

    const itens = itensMenu().map((i) => i.rotulo);
    expect(itens).toContain("Pipeline");
    expect(itens).toContain("Conexões");
    expect(itens).not.toContain("Acessos");
  });

  it("quem tem uma empresa só consegue voltar ao Início", async () => {
    const linhas = [linha("soe", "SOE", "admin", ["crm", "conversas"])];
    await abrirMenu("/marca/soe/pipeline", linhas);

    const seletor = document.querySelector<HTMLSelectElement>(
      'select[aria-label="Trocar de empresa"]',
    );
    expect(seletor).not.toBeNull();
    expect([...seletor!.options].map((o) => o.textContent)).toEqual(["Ecossistema", "SOE"]);

    await act(async () => {
      fireEvent.change(seletor!, { target: { value: GRUPO } });
    });
    expect(rota.navegar).toHaveBeenCalledWith({ to: "/inicio" });

    await abrirMenu("/inicio", linhas);
    expect(itensMenu()).toEqual([{ rotulo: "Início", href: "/inicio", ativo: true }]);
    const rodape = document.querySelector('[data-sidebar="footer"]')?.textContent ?? "";
    expect(rodape).toContain("Diretor da empresa");
  });

  it("painel geral não aparece mais no menu", async () => {
    await abrirMenu("/inicio", [
      linha("via-direta", "Via Direta", "super", ["crm", "aulas"]),
      linha("soe", "SOE", "super", ["crm", "conversas"]),
    ]);

    const itens = itensMenu();
    expect(itens).toEqual([{ rotulo: "Início", href: "/inicio", ativo: true }]);
    expect(itens.map((i) => i.rotulo)).not.toContain("Painel geral");
    const rodape = document.querySelector('[data-sidebar="footer"]')?.textContent ?? "";
    expect(rodape).toContain("Diretor do grupo");
    expect(rodape).not.toContain("Diretor do grupo, Diretor do grupo");
  });
});
