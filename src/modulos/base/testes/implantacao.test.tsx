import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso, type Perfil } from "@/lib/acesso";
import {
  emTreinamento,
  etapaAtual,
  telaDeImplantacao,
  travaDa,
  type Etapa,
  type Implantacao,
  type PainelDeImplantacao,
} from "@/modulos/base/regras/implantacao";
import { TelaDeImplantacao } from "@/modulos/base/telas/implantacao";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const S = "soe-sales";
const C = "cl1";
const linha = (empresa: string, perfil: Perfil, tipo = "propria") => ({
  empresa_id: empresa,
  nome: empresa,
  tipo,
  perfil,
  modulos: ["crm"],
  marca: null,
  setores: [],
});
const acesso = (perfil: Perfil, empresa = S, tipo = "propria") =>
  montarAcesso("previa@exemplo.com", [linha(empresa, perfil, tipo)]);
function abrir(perfil: Perfil, empresa = S, tipo = "propria") {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={acesso(perfil, empresa, tipo)}>
        <TelaDeImplantacao empresa={empresa} />
      </AcessoProvider>
    </QueryClientProvider>,
  );
}
const fichaDa = async (empresa = C) =>
  (
    (await supabase.rpc("implantacoes_painel" as never)).data as unknown as PainelDeImplantacao
  ).implantacoes.find((i) => i.empresa === empresa)!;
const etapas = (feitas: number[]): Etapa[] =>
  Array.from({ length: 16 }, (_, k) => ({
    n: k + 1,
    sozinha: false,
    situacao: feitas.includes(k + 1) ? "feita" : "pendente",
  }));
const de = (feitas: number[], liberado_ate = 1) =>
  ({ etapas: etapas(feitas), liberado_ate, concluida_em: null }) as Implantacao;

describe("regras da implantação", () => {
  it("um grupo só abre com o anterior resolvido, ou liberado", () => {
    expect(travaDa(de([]), 4)).toBeNull();
    expect(travaDa(de([1, 2, 3]), 5)).toBe("Abre quando o grupo anterior terminar");
    expect(travaDa(de([1, 2, 3, 4]), 5)).toBeNull();
    expect(travaDa(de([], 3), 9)).toBeNull();
    expect(travaDa(de([], 3), 13)).toBe("Abre quando o grupo anterior terminar");
  });

  it("a entrega pede todas as outras, mesmo com o grupo liberado", () => {
    expect(travaDa(de([], 4), 16)).toBe("Abre com as outras etapas resolvidas");
    const quinze = Array.from({ length: 15 }, (_, k) => k + 1);
    expect(travaDa(de(quinze), 16)).toBeNull();
    expect(etapaAtual(etapas(quinze))?.n).toBe(16);
    expect(etapaAtual(etapas([...quinze, 16]))).toBeNull();
  });

  it("treinamento em andamento é quem chegou ao último grupo sem treinar", () => {
    const doze = Array.from({ length: 12 }, (_, k) => k + 1);
    expect(emTreinamento(de([1, 2]))).toBe(false);
    expect(emTreinamento(de(doze))).toBe(true);
    expect(emTreinamento(de([...doze, 15]))).toBe(false);
    expect(emTreinamento({ ...de(doze), concluida_em: "2026-12-01" })).toBe(false);
  });

  it("o painel é da SOE Sales; a direção do cliente só lê a dela", () => {
    for (const p of ["gestor_crm", "admin", "cs", "treinador", "suporte"] as const)
      expect(telaDeImplantacao(S, acesso(p)), p).toBe("painel");
    for (const p of ["comercial", "financeiro", "trafego"] as const)
      expect(telaDeImplantacao(S, acesso(p)), p).toBeNull();
    expect(telaDeImplantacao(C, acesso("admin", C, "cliente"))).toBe("cliente");
    expect(telaDeImplantacao(C, acesso("comercial", C, "cliente"))).toBeNull();
    // Empresa do grupo não tem implantação.
    expect(telaDeImplantacao("soe", acesso("admin", "soe"))).toBeNull();
  });
});

describe("tela da implantação", () => {
  beforeEach(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(cleanup);

  it("quem não cuida de implantação não entra", () => {
    abrir("comercial");
    expect(screen.queryByText("Implantação")).toBeNull();
  });

  it("marca etapa com observação, respeita a trava e o que o sistema confere", async () => {
    abrir("gestor_crm");
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    const j = within(await screen.findByRole("dialog"));
    // Do segundo grupo em diante, nada abre antes de o primeiro terminar.
    const operacao = within(j.getByRole("region", { name: "Operação" }));
    expect(operacao.getAllByText("Abre quando o grupo anterior terminar")).toHaveLength(3);
    expect(j.queryByRole("button", { name: /Marcar feita: 6\./ })).toBeNull();
    // Etapa conferida pelo sistema não tem "Marcar feita".
    expect(j.queryByRole("button", { name: /Marcar feita: 2\./ })).toBeNull();
    fireEvent.click(j.getByRole("button", { name: /Marcar feita: 1\./ }));
    const c = within(await screen.findByRole("dialog", { name: /1\. Dados do cliente/ }));
    fireEvent.change(c.getByLabelText("Observação"), { target: { value: "Veio por e-mail" } });
    fireEvent.click(c.getByRole("button", { name: "Marcar feita" }));
    await waitFor(async () =>
      expect((await fichaDa()).etapas[0]).toMatchObject({
        situacao: "feita",
        nota: "Veio por e-mail",
      }),
    );
    expect(await j.findByText("Veio por e-mail")).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: /Não se aplica: 4\./ }));
    fireEvent.click(await screen.findByRole("button", { name: "Marcar que não se aplica" }));
    // Grupo 1 resolvido: o segundo abre.
    expect(await j.findByRole("button", { name: /Marcar feita: 6\./ })).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: /Desfazer: 1\./ }));
    await waitFor(async () => expect((await fichaDa()).etapas[0]?.situacao).toBe("pendente"));
  });

  it("marca como parada com motivo e retoma", async () => {
    abrir("gestor_crm");
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    const j = within(await screen.findByRole("dialog"));
    fireEvent.click(j.getByRole("button", { name: "Marcar como parada" }));
    const c = within(await screen.findByRole("dialog", { name: "Marcar como parada" }));
    const botao = c.getByRole("button", { name: "Marcar como parada" }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    fireEvent.change(c.getByLabelText("Motivo"), { target: { value: "Cliente sem os dados" } });
    fireEvent.click(botao);
    expect(await j.findByText("Parada: Cliente sem os dados")).toBeTruthy();
    expect((await fichaDa()).parada_motivo).toBe("Cliente sem os dados");
    fireEvent.click(j.getByRole("button", { name: "Retomar" }));
    await waitFor(async () => expect((await fichaDa()).parada_motivo).toBeNull());
  });

  it("a direção do cliente lê a própria, sem botões nem observações", async () => {
    await supabase.rpc(
      "marcar_etapa" as never,
      { p_empresa: C, p_numero: 1, p_situacao: "feita", p_nota: "Nota interna" } as never,
    );
    abrir("admin", C, "cliente");
    expect(await screen.findByText("Sua implantação")).toBeTruthy();
    expect(await screen.findByText("1. Dados do cliente recebidos")).toBeTruthy();
    expect(screen.getAllByText("Feita").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.body.textContent).not.toContain("Nota interna");
    expect(document.body.textContent).not.toContain("exemplo.com");
  });
});
