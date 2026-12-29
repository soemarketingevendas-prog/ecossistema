import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso, type Perfil } from "@/lib/acesso";
import type { PainelCrms } from "@/modulos/base/regras/crms";
import { Acessos } from "@/modulos/base/telas/acessos";
import { Crms } from "@/modulos/base/telas/crms";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("@/components/base", async () => {
  const real = await vi.importActual<typeof import("@/components/base")>("@/components/base");
  type P = Parameters<typeof real.Escolha>[0];
  return {
    ...real,
    Escolha: ({ value, onChange, opcoes, placeholder = "Escolha", rotulo }: P) => (
      <select
        aria-label={rotulo ?? placeholder}
        value={value}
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

const S = "soe-sales";
const painel = async () =>
  (await supabase.rpc("painel_crms" as never)).data as unknown as PainelCrms;

function abrir(perfil: Perfil, tela = <Crms />, empresa = S, tipo = "propria") {
  const linha = {
    empresa_id: empresa,
    nome: empresa,
    tipo,
    perfil,
    modulos: ["crm"],
    marca: null,
    setores: [],
  };
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={montarAcesso("previa@exemplo.com", [linha])}>{tela}</AcessoProvider>
    </QueryClientProvider>,
  );
}
const por = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
/** O Radix troca de aba no aperto do botão, não no clique. */
const aba = async (name: string) =>
  fireEvent.mouseDown(await screen.findByRole("tab", { name }), { button: 0 });

describe("Clientes e CRMs", () => {
  beforeEach(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(cleanup);

  it("cria cliente externo ligado à empresa que vendeu", async () => {
    abrir("super");
    fireEvent.click(await screen.findByRole("button", { name: "Novo CRM" }));
    const j = within(await screen.findByRole("dialog"));
    const criar = j.getByRole("button", { name: "Criar CRM" }) as HTMLButtonElement;
    por(j.getByLabelText("Empresa que vendeu"), "viagemads");
    por(j.getByLabelText("Nome do cliente"), "Agência Fictícia");
    por(j.getByLabelText("Plano"), "pl0");
    por(j.getByLabelText("Primeiro vencimento"), "2027-01-10");
    expect(criar.disabled).toBe(true);
    por(j.getByLabelText("E-mail do administrador do cliente"), "dono@exemplo.com");
    // Escolher o plano traz preço e módulos.
    expect((j.getByLabelText("Mensalidade (R$)") as HTMLInputElement).value).toBe("397");
    expect(j.getByRole("switch", { name: "Conversas" }).getAttribute("aria-checked")).toBe("true");
    expect(j.getByRole("switch", { name: "Follow-up" }).hasAttribute("disabled")).toBe(true);
    por(j.getByLabelText("Mensalidade (R$)"), "");
    expect(criar.disabled).toBe(true);
    por(j.getByLabelText("Mensalidade (R$)"), "350,50");
    fireEvent.click(criar);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const novo = (await painel()).crms.find((c) => c.nome === "Agência Fictícia");
    expect(novo).toMatchObject({
      marca: "viagemads",
      modulos: ["crm", "conversas"],
      licenca: { mensalidade: 350.5, setup: 497, teste_ate: null, usuarios_extra: 0 },
    });
  });

  it("implantador cria e configura, sem ver nenhum valor", async () => {
    abrir("gestor_crm");
    await screen.findByRole("button", { name: "Novo CRM" });
    expect(screen.queryByRole("tab", { name: "Cobranças" })).toBeNull();
    expect(screen.queryByText("Receita mensal")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    const j = within(await screen.findByRole("dialog"));
    expect(j.queryByLabelText("Mensalidade (R$)")).toBeNull();
    expect(j.queryByText("Cobranças")).toBeNull();
    expect(document.body.textContent).not.toContain("R$");
  });

  it("financeiro marca pagamento, mas não cria nem suspende", async () => {
    abrir("financeiro");
    await aba("Cobranças");
    expect(screen.queryByRole("button", { name: "Novo CRM" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: /Marcar como paga Auto Escola/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar pagamento" }));
    expect(
      await screen.findByRole("button", {
        name: "Reabrir Auto Escola Exemplo: Mensalidade anterior",
      }),
    ).toBeTruthy();
    await aba("CRMs");
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    await screen.findByRole("dialog");
    expect(screen.queryByRole("button", { name: "Suspender CRM" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Salvar contrato" })).toBeNull();
  });

  it("suspender pede confirmação e volta para a ficha", async () => {
    abrir("super");
    fireEvent.click(await screen.findByRole("button", { name: /CFC Modelo/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Suspender CRM" }));
    expect((await painel()).crms.find((c) => c.id === "cl2")?.ativa).toBe(true);
    fireEvent.click(await screen.findByRole("button", { name: "Suspender" }));
    expect(await screen.findByRole("button", { name: "Reativar CRM" })).toBeTruthy();
    expect((await painel()).crms.find((c) => c.id === "cl2")?.ativa).toBe(false);
  });

  it("voltar da confirmação e do outro plano não perde o que estava no contrato", async () => {
    await supabase.rpc(
      "salvar_licenca" as never,
      {
        p_empresa: "cl1",
        p: { nome: "Auto Escola Exemplo", plano: "pl1", mensalidade: 333 },
      } as never,
    );
    abrir("super");
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    const campo = (n: string) => screen.getByLabelText(n) as HTMLInputElement;
    por(await screen.findByLabelText("Telefone (opcional)"), "11999990000");
    fireEvent.click(screen.getByRole("switch", { name: "Conversas" }));
    const confirma = await screen.findByRole("dialog", { name: /Desligar Conversas/ });
    fireEvent.click(within(confirma).getByRole("button", { name: "Voltar" }));
    expect(campo("Telefone (opcional)").value).toBe("11999990000");
    por(campo("Plano"), "pl0");
    expect(campo("Mensalidade (R$)").value).toBe("397");
    por(campo("Plano"), "pl1");
    expect(campo("Mensalidade (R$)").value).toBe("333");
    expect(screen.queryByLabelText("Implantação (R$)")).toBeNull();
  });

  it("contrato manda junto o que estava aberto, e a implantação do primeiro é cobrada", async () => {
    const rpc = vi.spyOn(supabase, "rpc");
    abrir("super");
    fireEvent.click(await screen.findByRole("button", { name: /CFC Modelo/ }));
    por(await screen.findByLabelText("Plano"), "pl0");
    por(screen.getByLabelText("Primeiro vencimento"), "2027-01-10");
    fireEvent.click(screen.getByRole("button", { name: "Salvar contrato" }));
    await waitFor(() => expect(screen.queryByLabelText("Implantação (R$)")).toBeNull());
    const salvar = () =>
      rpc.mock.calls.filter(([f]) => (f as string) === "salvar_licenca").map(([, p]) => p) as {
        p: { antes: object };
      }[];
    expect(salvar()[0]!.p.antes).toEqual({ nome: "CFC Modelo" });
    // A cobrança da implantação (setup). "Implantação" sozinho também é a aba e a seção das 16 etapas.
    expect(await screen.findByText(/vence em 10\/01\/2027/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salvar contrato" }));
    await waitFor(() => expect(salvar()).toHaveLength(2));
    expect(salvar()[1]!.p.antes).toMatchObject({ plano_id: "pl0", mensalidade: 397 });
    rpc.mockRestore();
  });

  it("limite só de um cliente vale no lugar do limite do plano, e vazio volta ao plano", async () => {
    abrir("super");
    await aba("Planos");
    fireEvent.click(await screen.findByRole("button", { name: "Editar Business" }));
    por(await screen.findByLabelText("Mensagens por mês"), "5000");
    fireEvent.click(screen.getByRole("button", { name: "Salvar plano" }));
    expect(await screen.findByText(/5\.000 mensagens/)).toBeTruthy();
    await aba("CRMs");
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    const campo = "Limite de mensagens enviadas só desta empresa";
    expect(await screen.findByText("0 de 5.000")).toBeTruthy();
    por(screen.getByLabelText(campo), "300");
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar limite" })[0]!);
    expect(await screen.findByText("0 de 300")).toBeTruthy();
    por(screen.getByLabelText(campo), "");
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar limite" })[0]!);
    expect(await screen.findByText("0 de 5.000")).toBeTruthy();
  });

  it("padrão de uma empresa não muda o de outra", async () => {
    abrir("super");
    await aba("Padrão por empresa");
    por(await screen.findByLabelText("Padrão de"), "pd-soe");
    por(await screen.findByLabelText("Novo departamento"), "Secretaria");
    fireEvent.click(screen.getAllByRole("button", { name: "Adicionar" })[0]!);
    expect(await screen.findByRole("button", { name: "Tirar Secretaria" })).toBeTruthy();
    por(screen.getByLabelText("Padrão de"), "pd-viagemads");
    expect(await screen.findByRole("button", { name: "Tirar Comercial" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tirar Secretaria" })).toBeNull();
  });

  it("administrador do cliente só libera cargos de cliente, sem departamentos do grupo", async () => {
    abrir("admin", <Acessos empresa="cl1" />, "cl1", "cliente");
    const cargo = await screen.findByLabelText("Cargo");
    const opcoes = within(cargo)
      .getAllByRole("option")
      .map((o) => (o as HTMLOptionElement).value);
    expect(opcoes).toEqual(["", "gestor_comercial", "comercial", "suporte", "financeiro"]);
    por(cargo, "comercial");
    expect(screen.queryByText(/departamentos/i)).toBeNull();
  });
});
