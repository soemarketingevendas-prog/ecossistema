import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { fireEvent } from "@testing-library/react";
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppSidebar, GRUPO, empresaDoCaminho } from "@/components/app-sidebar";
import { BarraSuperior } from "@/components/barra-superior";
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
  extra: Partial<LinhaAcesso> = {},
): LinhaAcesso {
  return { empresa_id, nome, tipo, perfil, modulos, marca: null, setores: [], ...extra };
}

async function abrirMenu(caminho: string, linhas: LinhaAcesso[], veRota = true) {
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
        <AcessoProvider value={montarAcesso("a@exemplo.com", linhas, veRota)}>
          <SidebarProvider>
            <AppSidebar />
            <BarraSuperior />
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

  it("diretor da SOE vê Acessos e Registros no menu da empresa dele", async () => {
    await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", "admin", ["crm", "conversas"])]);

    const itens = itensMenu();
    expect(itens.map((i) => i.rotulo)).toContain("Pipeline");
    expect(itens[0]?.rotulo).toBe("Indicadores");
    expect(itens.slice(-2)).toEqual([
      { rotulo: "Acessos", href: "/marca/soe/acessos", ativo: false },
      { rotulo: "Registros", href: "/marca/soe/registros", ativo: false },
    ]);
  });

  it("gestor comercial não vê Acessos, Registros, Repasses nem Conexões", async () => {
    const linhas = [
      linha("via-direta", "Via Direta", "gestor_comercial", ["crm", "aulas"]),
      linha("soe", "SOE", "gestor_comercial", ["crm", "conversas"]),
    ];

    await abrirMenu("/painel", linhas);
    const via = itensMenu().map((i) => i.rotulo);
    expect(via).toContain("Painel da central");
    expect(via).not.toContain("Acessos");
    expect(via).not.toContain("Registros");
    expect(via).not.toContain("Repasses");

    await abrirMenu("/marca/soe/pipeline", linhas);
    const soe = itensMenu().map((i) => i.rotulo);
    expect(soe).toContain("Pipeline");
    expect(soe).toContain("Indicadores");
    expect(soe).not.toContain("Acessos");
    expect(soe).not.toContain("Registros");
    expect(soe).not.toContain("Conexões");
  });

  it("Acessos e Registros de dentro da empresa não trocam de empresa", async () => {
    const linhas = [
      linha("via-direta", "Via Direta", "admin", ["crm", "aulas"]),
      linha("soe-sales", "SOE Sales", "admin", ["crm", "conversas"]),
      linha("soe", "SOE", "admin", ["crm", "conversas"]),
    ];
    for (const tela of ["acessos", "registros"]) {
      await abrirMenu(`/marca/soe-sales/${tela}`, linhas);

      const logo = document.querySelector<HTMLImageElement>('[data-sidebar="header"] img');
      expect(logo?.getAttribute("alt")).toBe("SOE Sales");
      const itens = itensMenu();
      expect(itens.map((i) => i.rotulo)).toContain("Pipeline");
      expect(itens.map((i) => i.rotulo)).not.toContain("Painel da central");
      expect(itens.filter((i) => i.ativo).map((i) => i.href)).toEqual([`/marca/soe-sales/${tela}`]);
    }

    await abrirMenu("/painel", linhas);
    expect(
      itensMenu()
        .slice(-2)
        .map((i) => i.href),
    ).toEqual(["/marca/via-direta/acessos", "/marca/via-direta/registros"]);
  });

  it("sócio e implantador veem Acessos e Registros; financeiro não vê", async () => {
    await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", "socio", ["crm"])]);
    const doSocio = itensMenu().map((i) => i.rotulo);
    expect(doSocio).toContain("Acessos");
    expect(doSocio).toContain("Registros");

    await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", "financeiro", ["crm"])]);
    const doFin = itensMenu().map((i) => i.rotulo);
    expect(doFin).not.toContain("Acessos");
    expect(doFin).not.toContain("Registros");
    expect(doFin).toContain("Financeiro");

    await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", "gestor_crm", ["crm"])]);
    const doImp = itensMenu().map((i) => i.rotulo);
    expect(doImp).toContain("Acessos");
    expect(doImp).toContain("Registros");
    expect(doImp).not.toContain("Financeiro");
  });

  it("na Via Direta, o CS vê só as telas dele e o vendedor ganha as do CRM", async () => {
    const via = (p: Perfil) => [linha("via-direta", "Via Direta", p, ["crm", "aulas"])];
    await abrirMenu("/marca/via-direta/clientes", via("cs"));
    expect(itensMenu().map((i) => [i.rotulo, i.href, i.ativo])).toEqual([
      ["Clientes", "/marca/via-direta/clientes", true],
      ["Agenda da equipe", "/marca/via-direta/agenda", false],
      ["Atividades", "/marca/via-direta/tarefas", false],
      ["Meus ganhos", "/marca/via-direta/meus-ganhos", false],
    ]);
    await abrirMenu("/painel", via("comercial"));
    expect(itensMenu().map((i) => i.rotulo)).toContain("Contatos");
    expect(itensMenu().map((i) => i.rotulo)).not.toContain("Clientes");
    await abrirMenu("/painel", via("admin"));
    const doDiretor = itensMenu().map((i) => i.rotulo);
    expect(doDiretor).toContain("Clientes");
    expect(doDiretor.slice(-2)).toEqual(["Acessos", "Registros"]);
  });

  it("diretor de empresa cliente cadastra a equipe em Acessos, sem Registros nem painel de CRMs", async () => {
    await abrirMenu("/marca/clinica/pipeline", [
      linha("clinica", "Clínica", "admin", ["crm", "conversas"], "cliente"),
    ]);

    const itens = itensMenu().map((i) => i.rotulo);
    expect(itens).toContain("Pipeline");
    expect(itens).toContain("Conexões");
    expect(itens).toContain("Acessos");
    expect(itens).not.toContain("Clientes e CRMs");
    expect(itens).not.toContain("Registros");
  });

  const seletor = () => document.querySelector<HTMLSelectElement>("header select");
  const voltar = () =>
    [...document.querySelectorAll<HTMLAnchorElement>('[data-sidebar="header"] a')].find((a) =>
      a.textContent?.includes("ROTA"),
    );

  it("quem tem uma empresa só volta ao grupo pelo link, sem seletor", async () => {
    const linhas = [linha("soe", "SOE", "admin", ["crm", "conversas"])];
    await abrirMenu("/marca/soe/pipeline", linhas);

    expect(seletor()).toBeNull();
    expect(voltar()?.getAttribute("href")).toBe("/inicio");

    await abrirMenu("/inicio", linhas);
    expect(voltar()).toBeUndefined();
    expect(seletor()?.getAttribute("aria-label")).toBe("Ir para empresa");
    expect(itensMenu()).toEqual([
      { rotulo: "Início", href: "/inicio", ativo: true },
      { rotulo: "Atividades", href: "/atividades", ativo: false },
      { rotulo: "Agenda", href: "/compromissos", ativo: false },
      { rotulo: "Meus clientes", href: "/meus-clientes", ativo: false },
      { rotulo: "Meus ganhos", href: "/meus-ganhos", ativo: false },
      { rotulo: "Acessos e cargos", href: "/acessos", ativo: false },
      { rotulo: "Registros", href: "/registros", ativo: false },
    ]);
    const rodape = document.querySelector('[data-sidebar="footer"]')?.textContent ?? "";
    expect(rodape).toContain("Diretor da empresa");
  });

  it("quem não enxerga a ROTA troca de empresa, mas não vê o nome nem o caminho de volta", async () => {
    await abrirMenu(
      "/marca/viagemads/pipeline",
      [
        linha("soe-sales", "SOE Sales", "comercial", ["crm"]),
        linha("viagemads", "ViagemAds", "comercial", ["crm"]),
      ],
      false,
    );
    expect(seletor()?.options).toHaveLength(2);
    expect(voltar()).toBeUndefined();
    expect(document.body.textContent).not.toContain("ROTA");
    expect(document.querySelector('a[href="/inicio"]')).toBeNull();
  });

  it("equipe de cliente com uma empresa só não vê seletor nem volta ao grupo", async () => {
    await abrirMenu("/marca/clinica/pipeline", [
      linha("clinica", "Clínica", "admin", ["crm"], "cliente"),
    ]);
    expect(seletor()).toBeNull();
    expect(voltar()).toBeUndefined();
  });

  it("seletor na barra tem ROTA para quem tem início e só mostra cliente dentro da empresa dona", async () => {
    const marca = (id: string) => ({ marca: { id } });
    const linhas = [
      linha("soe", "SOE", "super", ["crm"], "propria", marca("soe")),
      linha("soe-sales", "SOE Sales", "super", ["crm"], "propria", marca("soe-sales")),
      linha("cfc-modelo", "CFC Modelo", "super", ["crm"], "cliente", marca("soe-sales")),
    ];
    const opcoes = () => [...(seletor()?.options ?? [])].map((o) => o.textContent);

    await abrirMenu("/marca/soe/pipeline", linhas);
    expect(opcoes()).toEqual(["ROTA (todas as empresas)", "SOE", "SOE Sales"]);
    await abrirMenu("/marca/soe-sales/pipeline", linhas);
    expect(opcoes()).toEqual(["ROTA (todas as empresas)", "SOE", "SOE Sales", "CFC Modelo"]);
    await abrirMenu("/inicio", linhas);
    expect(opcoes()).toEqual(["ROTA (todas as empresas)", "SOE", "SOE Sales"]);
    expect(seletor()?.value).toBe(GRUPO);

    await act(async () => {
      fireEvent.change(seletor()!, { target: { value: "soe-sales" } });
    });
    expect(rota.navegar).toHaveBeenCalledWith({
      to: "/marca/$marcaId",
      params: { marcaId: "soe-sales" },
    });
  });

  it("quem tem mais de uma empresa salta pela barra e não vê seletor no menu lateral", async () => {
    const linhas = [
      linha("via-direta", "Via Direta", "admin", ["crm", "aulas"]),
      linha("soe", "SOE", "admin", ["crm", "conversas"]),
    ];
    await abrirMenu("/marca/soe/pipeline", linhas);

    expect(document.querySelector('[data-sidebar="header"] select')).toBeNull();
    expect(seletor()?.getAttribute("aria-label")).toBe("Trocar de empresa");

    await act(async () => {
      fireEvent.change(seletor()!, { target: { value: "via-direta" } });
    });
    expect(rota.navegar).toHaveBeenCalledWith({ to: "/painel" });

    await act(async () => {
      fireEvent.change(seletor()!, { target: { value: GRUPO } });
    });
    expect(rota.navegar).toHaveBeenCalledWith({ to: "/inicio" });
  });

  it("quem tem uma empresa só não vê a caixa de empresa na barra", async () => {
    await abrirMenu("/marca/soe/pipeline", [linha("soe", "SOE", "admin", ["crm"])]);
    expect(document.querySelector("header")?.textContent).toContain("SOE");
    expect(seletor()).toBeNull();
  });

  it("quem vê a ROTA tem a opção ROTA na barra e quem não vê não tem", async () => {
    const linhas = [
      linha("soe", "SOE", "comercial", ["crm"]),
      linha("viagemads", "ViagemAds", "comercial", ["crm"]),
    ];
    const opcoes = () => [...(seletor()?.options ?? [])].map((o) => [o.value, o.textContent]);

    await abrirMenu("/marca/soe/pipeline", linhas, true);
    expect(opcoes()[0]).toEqual([GRUPO, "ROTA (todas as empresas)"]);

    await abrirMenu("/marca/soe/pipeline", linhas, false);
    expect(opcoes()).toEqual([
      ["soe", "SOE"],
      ["viagemads", "ViagemAds"],
    ]);
    expect(document.body.textContent).not.toContain("ROTA");
  });

  it("/acessos e /registros são páginas do grupo", async () => {
    const linhas = [
      linha("via-direta", "Via Direta", "super", ["crm", "aulas"]),
      linha("soe", "SOE", "super", ["crm", "conversas"]),
    ];
    expect(empresaDoCaminho("/registros")).toBe(GRUPO);
    expect(empresaDoCaminho("/acessos")).toBe(GRUPO);

    await abrirMenu("/registros", linhas);

    const itens = itensMenu();
    expect(itens).toEqual([
      { rotulo: "Início", href: "/inicio", ativo: false },
      { rotulo: "Atividades", href: "/atividades", ativo: false },
      { rotulo: "Agenda", href: "/compromissos", ativo: false },
      { rotulo: "Meus clientes", href: "/meus-clientes", ativo: false },
      { rotulo: "Meus ganhos", href: "/meus-ganhos", ativo: false },
      { rotulo: "Financeiro", href: "/financeiro", ativo: false },
      { rotulo: "Acessos e cargos", href: "/acessos", ativo: false },
      { rotulo: "Registros", href: "/registros", ativo: true },
    ]);
    const rodape = document.querySelector('[data-sidebar="footer"]')?.textContent ?? "";
    expect(rodape).toContain("Diretor do grupo");
    expect(rodape).not.toContain("Diretor do grupo, Diretor do grupo");
  });

  it("rodapé mostra o nome do cargo criado", async () => {
    await abrirMenu("/marca/soe/contatos", [
      linha("soe", "SOE", "personalizado", ["crm"], "propria", {
        cargo: "Designer",
        departamentos: { comercial: "ver" },
      }),
    ]);
    const rodape = document.querySelector('[data-sidebar="footer"]')?.textContent ?? "";
    expect(rodape).toContain("Designer");
    expect(rodape).not.toContain("Cargo criado");
  });
});
