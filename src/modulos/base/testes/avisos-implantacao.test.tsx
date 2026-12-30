import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso } from "@/lib/acesso";
import { deInputLocal } from "@/lib/formato";
import {
  diasSemAvanco,
  precisaDeAtencao,
  type PainelDeImplantacao,
} from "@/modulos/base/regras/implantacao";
import { TelaDeImplantacao } from "@/modulos/base/telas/implantacao";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const S = "soe-sales";
const C = "cl1";
const rpc = (funcao: string, p: object) => supabase.rpc(funcao as never, p as never);
const fichaDa = async () =>
  (
    (await supabase.rpc("implantacoes_painel" as never)).data as unknown as PainelDeImplantacao
  ).implantacoes.find((i) => i.empresa === C)!;
async function abrirFicha() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider
        value={montarAcesso("previa@exemplo.com", [
          {
            empresa_id: S,
            nome: S,
            tipo: "propria",
            perfil: "gestor_crm",
            modulos: ["crm"],
            marca: null,
            setores: [],
          },
        ])}
      >
        <TelaDeImplantacao empresa={S} />
      </AcessoProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
  return within(await screen.findByRole("dialog"));
}
const dia = (d: number) => new Date(Date.now() + d * 86_400_000);

describe("regras dos avisos da implantação", () => {
  const agora = new Date("2027-01-20T12:00:00Z");
  const de = (p: object) => ({
    concluida_em: null,
    parada_motivo: null,
    avancou_em: "2027-01-10T12:00:00Z",
    ...p,
  });
  it("conta os dias sem avanço, menos em concluída e em parada", () => {
    expect(diasSemAvanco(de({}), agora)).toBe(10);
    expect(diasSemAvanco(de({ parada_motivo: "Cliente viajou" }), agora)).toBe(0);
    expect(diasSemAvanco(de({ concluida_em: "2027-01-12T12:00:00Z" }), agora)).toBe(0);
    expect(diasSemAvanco(de({ avancou_em: undefined }), agora)).toBe(0);
  });
  it("precisa de atenção: parada, ou sem avanço há 7 dias; concluída nunca", () => {
    expect(precisaDeAtencao(de({}), agora)).toBe(true);
    expect(precisaDeAtencao(de({ avancou_em: "2027-01-14T12:00:00Z" }), agora)).toBe(false);
    expect(precisaDeAtencao(de({ avancou_em: "2027-01-13T12:00:00Z" }), agora)).toBe(true);
    expect(
      precisaDeAtencao(de({ avancou_em: agora.toISOString(), parada_motivo: "x" }), agora),
    ).toBe(true);
    expect(precisaDeAtencao(de({ concluida_em: agora.toISOString() }), agora)).toBe(false);
  });
});

describe("avisos na ficha de implantação", () => {
  beforeEach(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(cleanup);

  it("o painel marca quem está sem avanço", async () => {
    await rpc("salvar_implantacao", { p_empresa: C, p: { avancou_em: dia(-9).toISOString() } });
    await abrirFicha();
    expect(screen.getByText("Sem avanço há 9 dias")).toBeTruthy();
    await rpc("salvar_implantacao", { p_empresa: C, p: { avancou_em: dia(0).toISOString() } });
  });

  it("o histórico guarda o que foi marcado", async () => {
    const j = await abrirFicha();
    expect(j.queryByText(/Histórico/)).toBeNull();
    fireEvent.click(j.getByRole("button", { name: /Marcar feita: 1\./ }));
    fireEvent.click(await screen.findByRole("button", { name: "Marcar feita" }));
    expect(await j.findByText("Histórico (1)")).toBeTruthy();
    expect(j.getByText("Etapa 1 feita")).toBeTruthy();
  });

  it("treinamento: só aparece com a etapa 15 aberta; agenda e mostra a data", async () => {
    const j = await abrirFicha();
    expect(j.queryByRole("button", { name: "Agendar treinamento" })).toBeNull();
    await rpc("liberar_grupo", { p_empresa: C, p_grupo: 4, p_motivo: "Cliente com pressa" });
    cleanup();
    const k = await abrirFicha();
    fireEvent.click(await k.findByRole("button", { name: "Agendar treinamento" }));
    const a = within(await screen.findByRole("dialog", { name: "Agendar treinamento" }));
    const botao = a.getByRole("button", { name: "Agendar" }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    const quando = `${dia(3).toISOString().slice(0, 10)}T14:00`;
    fireEvent.change(a.getByLabelText("Dia e hora"), { target: { value: quando } });
    fireEvent.click(botao);
    await waitFor(async () =>
      expect((await fichaDa()).treinamento).toMatchObject({
        inicio: deInputLocal(quando),
        realizada_em: null,
      }),
    );
    const t = (await fichaDa()).treinamento!;
    expect(new Date(t.fim).getTime() - new Date(t.inicio).getTime()).toBe(60 * 60_000);
    expect(await k.findByText(/Treinamento agendado para .* 14:00, com /)).toBeTruthy();
    expect(k.getByRole("button", { name: "Remarcar treinamento" })).toBeTruthy();
  });
});
