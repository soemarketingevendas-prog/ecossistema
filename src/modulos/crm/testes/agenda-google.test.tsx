import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso } from "@/lib/acesso";
import { dataSP } from "@/lib/formato";
import { AgendaDoGrupo } from "@/modulos/crm/telas/empresa/agenda";

vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const google = vi.hoisted(() => ({
  estado: { configurado: true, conta: null as string | null },
  ligar: vi.fn(),
  desligar: vi.fn(),
  eventos: [] as object[],
  pedido: null as [string, boolean] | null,
}));
vi.mock("@/modulos/crm/dados/google", () => ({
  useGoogleAgenda: () => ({ ...google.estado, ligar: google.ligar, desligar: google.desligar }),
  useEspelhoDoGoogle: (segunda: string, ligado: boolean) => {
    google.pedido = [segunda, ligado];
    return ligado ? google.eventos : [];
  },
  useOcupados: () => ({}),
  estadoDoGoogle: { queryKey: ["google", "estado"], queryFn: () => google.estado },
  enviarAoGoogle: vi.fn(),
}));

function mostrar() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider
        value={montarAcesso("vendas1@exemplo.com", [
          {
            empresa_id: "soe-sales",
            nome: "SOE Sales",
            tipo: "propria",
            perfil: "comercial",
            modulos: ["crm"],
            marca: null,
            setores: [],
          },
        ])}
      >
        <AgendaDoGrupo />
      </AcessoProvider>
    </QueryClientProvider>,
  );
}
afterEach(cleanup);

describe("agenda com o Google", () => {
  it("sem conta ligada, oferece ligar e não busca o espelho", async () => {
    google.estado = { configurado: true, conta: null };
    mostrar();
    fireEvent.click(await screen.findByRole("button", { name: "Ligar Google Agenda" }));
    expect(google.ligar).toHaveBeenCalledOnce();
    expect(google.pedido?.[1]).toBe(false);
  });

  it("com a conta ligada, mostra a conta e os compromissos do Google só para ver", async () => {
    google.estado = { configurado: true, conta: "ana@gmail.com" };
    google.eventos = [
      {
        id: "g1",
        titulo: "Dentista",
        inicio: `${dataSP(new Date())}T09:00:00-03:00`,
        fim: "",
        diaInteiro: false,
        link: "https://calendar.google.com/x",
      },
    ];
    mostrar();
    expect(await screen.findByText(/Google Agenda: ana@gmail.com/)).toBeTruthy();
    const link = (await screen.findByText("Dentista")).closest("a");
    expect(link?.getAttribute("href")).toBe("https://calendar.google.com/x");
    expect(link?.textContent).toContain("Do Google");
    fireEvent.click(screen.getByRole("button", { name: "Desligar" }));
    expect(google.desligar).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Ligar Google Agenda" })).toBeNull();
  });

  it("sem o projeto do Google configurado, a tela não mostra nada do Google", async () => {
    google.estado = { configurado: false, conta: null };
    mostrar();
    await screen.findByRole("button", { name: "Novo compromisso" });
    expect(screen.queryByText(/Google/)).toBeNull();
  });
});
