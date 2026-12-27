import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { mudarNivel } from "@/modulos/base/dados/ver-como";
import { VerComo } from "@/modulos/base/telas/ver-como";

const m = vi.hoisted(() => ({ rpc: vi.fn(), ligado: true }));
vi.mock("@/lib/chaves", () => ({
  PORTA: "/entrada",
  get VER_COMO() {
    return m.ligado;
  },
}));
vi.mock("@/modulos/crm/dados/empresa", () => ({ banco: { rpc: m.rpc } }));

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VerComo />
    </QueryClientProvider>,
  );
const nivel = (email: string, perfil: string, atual = false) => ({
  email,
  perfil,
  nome: perfil === "comercial" ? "Luiz Fernando" : null,
  empresas: "SOE",
  cliente: false,
  atual,
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  m.rpc.mockReset();
  m.ligado = true;
});

it("mostra o nível atual", async () => {
  m.rpc.mockResolvedValue({
    data: [nivel("s@t.co", "super"), nivel("v@t.co", "comercial", true)],
    error: null,
  });
  abrir();
  const campo = await screen.findByRole("combobox", { name: "Ver como" });
  expect(campo.textContent).toContain("Luiz Fernando: Executivo comercial (SOE)");
});

it("fora do teste não pergunta ao banco, e para os outros logins não aparece", async () => {
  m.ligado = false;
  abrir();
  expect(m.rpc).not.toHaveBeenCalled();
  cleanup();
  m.ligado = true;
  m.rpc.mockResolvedValue({ data: [], error: null });
  abrir();
  await waitFor(() => expect(m.rpc).toHaveBeenCalled());
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("trocar recarrega na entrada; recusado, fica onde está", async () => {
  const assign = vi.fn();
  vi.stubGlobal("location", { assign, href: "http://x/", pathname: "/" });
  m.rpc.mockResolvedValue({ data: null, error: { message: "Este nível não está na lista" } });
  await mudarNivel("x@t.co");
  expect(assign).not.toHaveBeenCalled();
  m.rpc.mockResolvedValue({ data: null, error: null });
  await mudarNivel("v@t.co");
  expect(m.rpc).toHaveBeenLastCalledWith("mudar_ver_como", { p_email: "v@t.co" });
  expect(assign).toHaveBeenCalledWith("/entrada");
});
