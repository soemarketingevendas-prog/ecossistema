import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { Capa } from "@/modulos/base/telas/capa";

const banco = vi.hoisted(() => ({ respostas: {} as Record<string, unknown> }));

vi.mock("@tanstack/react-router", () => ({
  Navigate: ({ to }: { to: string }) => <p>foi para {to}</p>,
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const q: unknown = new Proxy(
        {},
        {
          get: (_, k) =>
            k === "then" ? (ok: (v: unknown) => void) => ok(banco.respostas[tabela]) : () => q,
        },
      );
      return q;
    },
  },
}));

let raiz: Root;
const texto = () => document.body.textContent ?? "";

async function abrir(perfil: Perfil) {
  const linhas = [
    ["via-direta", "Via Direta"],
    ["soe", "SOE"],
  ].map(([empresa_id, nome]) => ({ empresa_id, nome, tipo: "propria", perfil, modulos: [] }));
  const caixa = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caixa);
  await act(async () => {
    raiz.render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AcessoProvider value={montarAcesso("a@exemplo.com", linhas as unknown as LinhaAcesso[])}>
          <Capa />
        </AcessoProvider>
      </QueryClientProvider>,
    );
  });
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("tela da capa", () => {
  beforeEach(() => {
    banco.respostas = {
      negocios: { count: 7, error: null },
      pacotes: { data: [{ preco_total: 500 }, { preco_total: 220 }], error: null },
      instrutores: { count: 3, error: null },
      aulas: { data: [], error: null },
    };
  });
  afterEach(async () => {
    await act(async () => raiz.unmount());
    document.body.innerHTML = "";
  });
  it("manda quem não é super para o painel, sem mostrar números do grupo", async () => {
    await abrir("comercial");
    expect(texto()).toBe("foi para /painel");
  });
  it("soma o recebido e mostra os números da Via Direta", async () => {
    await abrir("super");
    await vi.waitFor(() => expect(texto().match(/720,00/g)).toHaveLength(2));
    expect(texto()).toContain("3 instrutores");
  });
  it("se os números falham, as empresas continuam na tela", async () => {
    banco.respostas["pacotes"] = { data: null, error: { message: "Sem resposta do banco" } };
    await abrir("super");
    await vi.waitFor(() => expect(texto()).toContain("Sem resposta do banco"));
    expect(texto().match(/Entrar/g)).toHaveLength(2);
  });
});
