import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type Perfil } from "@/lib/acesso";
import { Painel } from "@/modulos/aulas/telas/painel";
import { Route } from "@/routes/_authenticated/marca/$marcaId/route";
import { Route as RotaTela } from "@/routes/_authenticated/marca/$marcaId/$tela";

const rota = vi.hoisted(() => ({ params: {} as Record<string, string> }));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Navigate: ({ to, params }: { to: string; params?: Record<string, string> }) => (
    <p>foi para {Object.entries(params ?? {}).reduce((u, [k, v]) => u.replace(`$${k}`, v), to)}</p>
  ),
  Outlet: () => <p>abriu a tela</p>,
  useParams: () => rota.params,
}));
vi.mock("@/modulos/crm/dados/empresa", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modulos/crm/dados/empresa")>()),
  useTempoReal: () => undefined,
}));

const ver = (tela: ReactNode, perfil: Perfil, empresa = "via-direta", tipo = "propria") => {
  cleanup();
  const acesso = montarAcesso("a@exemplo.com", [
    {
      empresa_id: empresa,
      nome: empresa,
      tipo,
      perfil,
      marca: null,
      modulos: ["crm", "aulas"],
      setores: [],
    },
  ]);
  return render(<AcessoProvider value={acesso}>{tela}</AcessoProvider>).container.textContent;
};
const abrir = (perfil: Perfil, tela?: string) => {
  rota.params = { marcaId: "via-direta", ...(tela ? { tela } : {}) };
  vi.spyOn(Route, "useParams").mockReturnValue(rota.params as never);
  const Marca = Route.options.component as () => ReactNode;
  return ver(<Marca />, perfil);
};

afterEach(cleanup);

it("cs entra na Via Direta e cai em Clientes", () => {
  expect(ver(<Painel />, "cs")).toBe("foi para /marca/via-direta/clientes");
  expect(ver(<Painel />, "treinador")).toBe("foi para /marca/via-direta/agenda");
  expect(abrir("cs", "clientes")).toBe("abriu a tela");
});

it("na Via Direta, o resto do CRM continua voltando ao painel", () => {
  expect(abrir("comercial", "pipeline")).toBe("foi para /painel");
  expect(abrir("admin", "pipeline")).toBe("foi para /painel");
  expect(abrir("treinador", "clientes")).toBe("foi para /painel");
  expect(abrir("cs")).toBe("foi para /painel");
});

it("treinador não abre os clientes da SOE", () => {
  vi.spyOn(RotaTela, "useParams").mockReturnValue({ marcaId: "soe", tela: "clientes" } as never);
  const Tela = RotaTela.options.component as () => ReactNode;
  expect(ver(<Tela />, "treinador", "soe")).toContain("não tem acesso");
});

it("consultor na Via Direta vê o aviso de acesso liberado", () => {
  expect(ver(<Painel />, "consultor")).toContain("Seu acesso está liberado");
});

it("Acessos e Registros da Via Direta abrem só para quem pode", () => {
  expect(abrir("admin", "acessos")).toBe("abriu a tela");
  expect(abrir("admin", "registros")).toBe("abriu a tela");
  expect(abrir("gestor_crm", "registros")).toBe("abriu a tela");
  expect(abrir("gestor_crm", "acessos")).toBe("foi para /painel");
  expect(abrir("comercial", "acessos")).toBe("foi para /painel");
});

it("endereço de Acessos de empresa cliente dá sem permissão", () => {
  vi.spyOn(RotaTela, "useParams").mockReturnValue({ marcaId: "soe", tela: "acessos" } as never);
  const Tela = RotaTela.options.component as () => ReactNode;
  expect(ver(<Tela />, "comercial", "soe")).toContain("não tem acesso");
});

it("Acessos e Registros de empresa cliente dão sem permissão até para o diretor do grupo", () => {
  const Tela = RotaTela.options.component as () => ReactNode;
  for (const tela of ["acessos", "registros"]) {
    vi.spyOn(RotaTela, "useParams").mockReturnValue({ marcaId: "clinica", tela } as never);
    expect(ver(<Tela />, "super", "clinica", "cliente")).toContain("não tem acesso");
  }
});

it("endereço com nome de tela inventado dá sem permissão, sem quebrar", () => {
  const Tela = RotaTela.options.component as () => ReactNode;
  for (const tela of ["constructor", "__proto__", "toString", "nada"]) {
    vi.spyOn(RotaTela, "useParams").mockReturnValue({ marcaId: "soe", tela } as never);
    expect(ver(<Tela />, "admin", "soe")).toContain("não tem acesso");
  }
});
