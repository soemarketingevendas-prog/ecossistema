import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso } from "@/lib/acesso";
import type { Tarefa } from "@/modulos/crm/dados/empresa";
import { QuadroDeAtividades, situacaoDa } from "@/modulos/crm/telas/empresa/quadro-de-atividades";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const S = "soe-sales";
const ler = async () =>
  ((
    await supabase
      .from("tarefas" as never)
      .select("*")
      .eq("empresa_id", S)
  ).data ?? []) as unknown as Tarefa[];
function Tela({ email }: { email: string }) {
  return (
    <AcessoProvider
      value={montarAcesso(email, [
        {
          empresa_id: S,
          nome: S,
          tipo: "propria",
          perfil: "comercial",
          modulos: ["crm"],
          marca: null,
          setores: [],
        },
      ])}
    >
      <Quadro />
    </AcessoProvider>
  );
}
let lista: Tarefa[] = [];
const Quadro = () => <QuadroDeAtividades lista={lista} />;
async function mostrar(email: string) {
  lista = await ler();
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Tela email={email} />
    </QueryClientProvider>,
  );
}
afterEach(cleanup);
/** A caixa de escolha abre com Enter e a opção é escolhida pelo teclado, como no navegador. */
function escolher(campo: string, opcao?: string) {
  fireEvent.keyDown(screen.getByRole("combobox", { name: campo }), { key: "Enter" });
  const opcoes = screen.getAllByRole("option");
  const alvo = opcao ? opcoes.find((o) => o.textContent === opcao)! : opcoes[1]!;
  fireEvent.keyDown(alvo, { key: "Enter" });
  return alvo.textContent ?? "";
}

describe("quadro de atividades", () => {
  it("a situação segue feita_em, e sem coluna nova a tarefa fica em A fazer", () => {
    const t = { feita_em: null } as Tarefa;
    expect(situacaoDa(t)).toBe("a_fazer");
    expect(situacaoDa({ ...t, situacao: "fazendo" })).toBe("fazendo");
    expect(situacaoDa({ ...t, situacao: "fazendo", feita_em: "2027-01-01T00:00:00Z" })).toBe(
      "feita",
    );
  });

  it("mostra as três colunas, move pelo botão, inclui pessoa e comenta", async () => {
    const [primeira] = (await ler()).filter((t) => !t.feita_em);
    const dona = primeira!.responsavel;
    await mostrar(dona);
    for (const nome of ["A fazer", "Fazendo", "Feito"])
      expect(screen.getByRole("region", { name: nome })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("region", { name: "A fazer" })).getByRole("button", {
        name: new RegExp(primeira!.titulo),
      }),
    );
    const janela = within(await screen.findByRole("dialog"));

    escolher("Mover para", "Fazendo");
    await waitFor(async () =>
      expect((await ler()).find((t) => t.id === primeira!.id)?.situacao).toBe("fazendo"),
    );

    await janela.findByRole("combobox", { name: "Incluir pessoa" });
    const outra = escolher("Incluir pessoa");
    fireEvent.click(janela.getByRole("button", { name: "Incluir" }));
    expect(await janela.findByRole("button", { name: `Tirar ${outra}` })).toBeTruthy();

    fireEvent.change(janela.getByLabelText("Novo comentário"), { target: { value: "Já liguei" } });
    fireEvent.click(janela.getByRole("button", { name: "Comentar" }));
    expect(await janela.findByText("Já liguei")).toBeTruthy();

    escolher("Mover para", "Feito");
    await waitFor(async () =>
      expect((await ler()).find((t) => t.id === primeira!.id)?.feita_em).toBeTruthy(),
    );
  });

  it("quem só foi incluído não vê os botões de descrição e de incluir", async () => {
    await mostrar("incluida@exemplo.com");
    fireEvent.click(screen.getAllByRole("button")[0]!);
    const janela = within(await screen.findByRole("dialog"));
    expect(janela.queryByRole("button", { name: "Salvar descrição" })).toBeNull();
    expect(janela.queryByRole("combobox", { name: "Incluir pessoa" })).toBeNull();
    expect(janela.getByRole("combobox", { name: "Mover para" })).toBeTruthy();
  });
});
