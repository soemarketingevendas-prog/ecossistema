import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { dataSP } from "@/lib/formato";
import { somarMeses } from "@/modulos/base/regras/crms";
import type { Ganho } from "@/modulos/financeiro/regras/financeiro";
import { MeusGanhos } from "@/modulos/financeiro/telas/meus-ganhos";

const dados = vi.hoisted(() => ({
  ganhos: [] as Ganho[],
  chamadas: [] as [string, string | undefined][],
}));

vi.mock("@/modulos/financeiro/dados/financeiro", () => ({
  useGanhos: (mes: string, de?: string) => {
    dados.chamadas.push([mes, de]);
    return { data: dados.ganhos, isPending: false, isError: false, error: null };
  },
}));

function ganho(parcial: Partial<Ganho>): Ganho {
  return {
    id: "g1",
    empresa_id: "soe",
    email: "eu@exemplo.com",
    descricao: "Comissão: Lara",
    valor: 100,
    vence_em: "2027-01-10",
    situacao: "previsto",
    adiantado: false,
    competencia: "2027-01-01",
    pagar_ate: null,
    pago_em: null,
    decidido_por: null,
    observacao: null,
    forma: null,
    ...parcial,
  };
}

function linha(empresa_id: string, nome: string, perfil: Perfil): LinhaAcesso {
  return {
    empresa_id,
    nome,
    tipo: "propria",
    perfil,
    marca: null,
    modulos: ["crm"],
    setores: [],
    departamentos: {},
  } as unknown as LinhaAcesso;
}

function comAcesso(tela: ReactNode, linhas: LinhaAcesso[]) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={montarAcesso("eu@exemplo.com", linhas)}>{tela}</AcessoProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  dados.ganhos = [];
  dados.chamadas = [];
});

afterEach(cleanup);

describe("Meus ganhos", () => {
  it("mostra totais, data limite de pagamento, itens e observação", () => {
    dados.ganhos = [
      ganho({
        id: "g1",
        empresa_id: "soe",
        descricao: "Comissão: Lara",
        valor: 800,
        situacao: "liberado",
        pagar_ate: "2027-01-10",
      }),
      ganho({
        id: "g2",
        empresa_id: "viagemads",
        descricao: "Bônus campanha",
        valor: 400,
        situacao: "liberado",
        pagar_ate: "2027-01-15",
        observacao: "Liberado pela diretoria",
      }),
      ganho({
        id: "g3",
        empresa_id: "soe",
        descricao: "Mensalidade: Bruno",
        valor: 300,
        situacao: "previsto",
        vence_em: "2027-01-20",
      }),
      ganho({
        id: "g4",
        empresa_id: "soe",
        descricao: "Implantação: Ana",
        valor: 150,
        situacao: "segurado",
        vence_em: "2027-01-05",
        observacao: "Aguardando quitação",
      }),
      ganho({
        id: "g5",
        empresa_id: "soe",
        descricao: "Comissão anterior",
        valor: 500,
        situacao: "pago",
        pago_em: "2027-01-03",
      }),
    ];

    comAcesso(<MeusGanhos />, [
      linha("soe", "SOE", "trafego"),
      linha("viagemads", "ViagemAds", "trafego"),
    ]);

    const atual = dataSP(new Date()).slice(0, 7);
    expect(dados.chamadas[0]).toEqual([atual, "eu@exemplo.com"]);

    const texto = document.body.textContent ?? "";
    expect(texto).toMatch(/Liberado[\s\S]*R\$\s*1\.200,00/);
    expect(texto).toMatch(/Previsto[\s\S]*R\$\s*450,00/);
    expect(texto).toContain("O cliente ainda não pagou");
    expect(texto).toMatch(/Já recebido[\s\S]*R\$\s*500,00/);
    expect(texto).toContain("Você recebe até 15/01/2027.");

    expect(texto).toContain("Comissão: Lara");
    expect(texto).toContain("ViagemAds");
    expect(texto).toContain("vence em 20/01/2027");
    expect(texto).toContain("pago em 03/01/2027");
    expect(texto).toContain("Liberado pela diretoria");
    expect(texto).toContain("Aguardando quitação");
  });

  it("sem itens mostra aviso e as setas vão até um mês à frente", () => {
    comAcesso(<MeusGanhos />, [linha("soe", "SOE", "trafego")]);

    const atual = dataSP(new Date()).slice(0, 7);
    expect(screen.getByText("Nada neste mês.")).toBeTruthy();
    expect(screen.queryByText(/Você recebe até/)).toBeNull();

    const proximo = screen.getByRole("button", { name: "Próximo mês" }) as HTMLButtonElement;
    const anterior = screen.getByRole("button", { name: "Mês anterior" });

    expect(proximo.disabled).toBe(false);
    fireEvent.click(proximo);
    expect(dados.chamadas.at(-1)).toEqual([somarMeses(atual, 1), "eu@exemplo.com"]);
    expect(proximo.disabled).toBe(true);

    fireEvent.click(anterior);
    fireEvent.click(anterior);
    expect(dados.chamadas.at(-1)).toEqual([somarMeses(atual, -1), "eu@exemplo.com"]);
    expect(proximo.disabled).toBe(false);
  });

  it("quem não faz parte da equipe do grupo não acessa a tela", () => {
    comAcesso(<MeusGanhos />, [linha("via-direta", "Via Direta", "instrutor")]);
    expect(screen.getByText("Seu perfil não tem acesso a esta tela.")).toBeTruthy();
  });
});
