import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso } from "@/lib/acesso";
import { emailDoConvidado, novaPara, participaDa, type Reuniao } from "@/modulos/crm/regras/agenda";
import { AgendaDoGrupo } from "@/modulos/crm/telas/empresa/agenda";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const S = "soe-sales";
const banco = supabase as unknown as {
  from: (t: string) => { select: (c: string) => PromiseLike<{ data: Record<string, unknown>[] }> };
};
const ler = async (tabela: string) => (await banco.from(tabela).select("*")).data;
function mostrar(email: string) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider
        value={montarAcesso(email, [
          {
            empresa_id: S,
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

describe("agenda com participantes", () => {
  it("as regras: quem participa, o que é novo e o e-mail do convidado", () => {
    const r = {
      participantes: [
        { email: "a@x.com", de_fora: false, visto_em: null },
        { email: "fora@x.com", de_fora: true, visto_em: null },
      ],
    } as Reuniao;
    expect(participaDa(r, "a@x.com")).toBe(true);
    expect(participaDa(r, "fora@x.com")).toBe(false);
    expect(novaPara(r, "a@x.com")).toBe(true);
    expect(
      novaPara({ ...r, participantes: [{ ...r.participantes![0]!, visto_em: "x" }] }, "a@x.com"),
    ).toBe(false);
    expect(emailDoConvidado("  Cliente@Fora.com ")).toBe("cliente@fora.com");
    expect(emailDoConvidado("sem-arroba")).toBeNull();
  });

  it("o responsável inclui um convidado de fora e cancela a reunião", async () => {
    const reuniao = (await ler("reunioes")).find((r) => r["empresa_id"] === S)!;
    mostrar(reuniao["responsavel"] as string);
    fireEvent.click(
      await screen.findByRole("button", { name: new RegExp(reuniao["titulo"] as string) }),
    );
    const janela = within(await screen.findByRole("dialog"));
    expect(janela.getByText("Só o responsável.")).toBeTruthy();

    fireEvent.change(janela.getByLabelText("E-mail do convidado de fora"), {
      target: { value: "torto" },
    });
    fireEvent.click(janela.getByRole("button", { name: "Incluir" }));
    expect(janela.getByText("Confira o e-mail do convidado.")).toBeTruthy();
    fireEvent.change(janela.getByLabelText("E-mail do convidado de fora"), {
      target: { value: "Cliente@Fora.com" },
    });
    fireEvent.click(janela.getByRole("button", { name: "Incluir" }));
    expect(janela.getByRole("button", { name: "Tirar cliente@fora.com" })).toBeTruthy();
    fireEvent.click(janela.getByRole("button", { name: "Salvar" }));
    await waitFor(async () =>
      expect(
        (await ler("reuniao_participantes")).map((p) => [
          p["reuniao_id"],
          p["email"],
          p["de_fora"],
        ]),
      ).toEqual([[reuniao["id"], "cliente@fora.com", true]]),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: new RegExp(reuniao["titulo"] as string) }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancelar reunião" }));
    await waitFor(async () =>
      expect(
        (await ler("reunioes")).find((r) => r["id"] === reuniao["id"])?.["cancelada_em"],
      ).toBeTruthy(),
    );
    expect(await screen.findByText("Cancelada")).toBeTruthy();
  });

  it("quem só foi incluído vê a marca Novo, não edita e pode sair", async () => {
    // Na demonstração, este e-mail é da equipe; os desconhecidos entram como convidados de fora.
    const eu = "vendas1@exemplo.com";
    const outra = (await ler("reunioes")).find(
      (r) => r["empresa_id"] === S && r["responsavel"] !== eu && !r["cancelada_em"],
    )!;
    await (supabase as unknown as { rpc: (f: string, p: unknown) => PromiseLike<unknown> }).rpc(
      "definir_participantes",
      { p_reuniao: outra["id"], p_emails: [eu] },
    );
    mostrar(eu);
    const cartao = await screen.findByRole("button", {
      name: new RegExp(outra["titulo"] as string),
    });
    expect(within(cartao).getByText("Novo")).toBeTruthy();
    fireEvent.click(cartao);
    const janela = within(await screen.findByRole("dialog"));
    expect(janela.getByRole("button", { name: "Sair da reunião" })).toBeTruthy();
    expect(janela.queryByRole("button", { name: "Salvar" })).toBeNull();
    expect(janela.queryByRole("button", { name: "Cancelar reunião" })).toBeNull();
    expect(janela.queryByLabelText("E-mail do convidado de fora")).toBeNull();
  });
});
