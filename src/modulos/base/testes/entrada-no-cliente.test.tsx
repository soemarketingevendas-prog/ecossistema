import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import {
  precisaDaPorta,
  respondePedidos,
  situacaoDa,
  type Entrada,
} from "@/modulos/base/regras/entrada-no-cliente";
import {
  EntradasEmClientes,
  PedidosDeAcesso,
  PortaDoCliente,
} from "@/modulos/base/telas/entrada-no-cliente";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const C = "cl1";
const linha = (empresa_id: string, tipo: string, perfil: Perfil): LinhaAcesso => ({
  empresa_id,
  nome: empresa_id,
  tipo,
  perfil,
  modulos: ["crm"],
  marca: null,
  setores: [],
});
const implantador = montarAcesso("crm@exemplo.com", [
  linha("soe-sales", "propria", "gestor_crm"),
  linha(C, "cliente", "gestor_crm"),
]);
const dono = montarAcesso("dono@cliente.com", [linha(C, "cliente", "admin")]);
const rpc = (funcao: string, p: object = {}) => supabase.rpc(funcao as never, p as never);
const mostrar = (tela: React.ReactNode, acesso = implantador) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={acesso}>{tela}</AcessoProvider>
    </QueryClientProvider>,
  );
afterEach(cleanup);

describe("regras da entrada no cliente", () => {
  it("pede a porta só de quem alcança o cliente pelo cargo geral", () => {
    expect(precisaDaPorta(C, implantador)).toBe(true);
    expect(precisaDaPorta("soe-sales", implantador)).toBe(false);
    expect(precisaDaPorta(C, dono)).toBe(false);
    // Com a entrada valendo, o banco devolve o cliente com o cargo de administrador.
    const dentro = montarAcesso("crm@exemplo.com", [
      linha("soe-sales", "propria", "gestor_crm"),
      linha(C, "cliente", "admin"),
    ]);
    expect(precisaDaPorta(C, dentro)).toBe(false);
    expect(respondePedidos(C, dentro)).toBe(false);
    expect(respondePedidos(C, dono)).toBe(true);
    expect(
      respondePedidos(C, montarAcesso("v@cliente.com", [linha(C, "cliente", "comercial")])),
    ).toBe(false);
  });

  it("diz a situação de cada entrada", () => {
    const agora = new Date("2027-01-10T12:00:00Z");
    const e = (p: Partial<Entrada>) => ({ situacao: "aberta", vale_ate: null, ...p }) as Entrada;
    expect(situacaoDa(e({ vale_ate: "2027-01-10T13:00:00Z" }), agora)).toBe("Valendo");
    expect(situacaoDa(e({ vale_ate: "2027-01-10T11:00:00Z" }), agora)).toBe("Encerrada");
    expect(situacaoDa(e({ situacao: "pendente" }), agora)).toBe("Aguardando o cliente");
    expect(situacaoDa(e({ situacao: "negada" }), agora)).toBe("Negada pelo cliente");
  });
});

describe("telas da entrada no cliente", () => {
  it("só entra com motivo; o pedido vai ao cliente, que aprova; o registro mostra os dois", async () => {
    mostrar(<PortaDoCliente empresa={C} />);
    const entrar = await screen.findByRole("button", { name: "Entrar agora" });
    expect(entrar).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "Ajustar o chatbot" } });
    fireEvent.click(screen.getByRole("button", { name: "Pedir autorização" }));
    expect(await screen.findByText(/aguardando a resposta do cliente/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "Manutenção urgente" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar agora" }));
    await waitFor(async () =>
      expect((await rpc("minha_entrada", { p_empresa: C })).data).toBe("valendo"),
    );
    cleanup();

    mostrar(<PedidosDeAcesso empresa={C} />, dono);
    expect(await screen.findByText("Ajustar o chatbot")).toBeTruthy();
    expect(screen.queryByText("Manutenção urgente")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
    await waitFor(() => expect(screen.queryByText("Pedidos de acesso do suporte")).toBeNull());
    cleanup();

    mostrar(<EntradasEmClientes dias={30} pessoa="" />);
    expect(await screen.findByText("Manutenção urgente")).toBeTruthy();
    expect(screen.getByText(/Com pedido · Valendo · Respondido por/)).toBeTruthy();
    expect(screen.getByText(/Entrada livre · Valendo/)).toBeTruthy();
  });
});
