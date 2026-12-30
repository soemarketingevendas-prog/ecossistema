import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso } from "@/lib/acesso";
import {
  fmtCnpj,
  linkDaImplantacao,
  marcarAnuncio,
  type PainelDeImplantacao,
} from "@/modulos/base/regras/implantacao";
import { PaginaDaImplantacao } from "@/modulos/base/telas/formulario-implantacao";
import { TelaDeImplantacao } from "@/modulos/base/telas/implantacao";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));

const S = "soe-sales";
const C = "cl1";
const acesso = (empresa: string, perfil: "gestor_crm" | "admin", tipo: string) =>
  montarAcesso("previa@exemplo.com", [
    {
      empresa_id: empresa,
      nome: empresa,
      tipo,
      perfil,
      modulos: ["crm"],
      marca: null,
      setores: [],
    },
  ]);
const com = (tela: ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {tela}
    </QueryClientProvider>,
  );
const fichaDa = async () =>
  (
    (await supabase.rpc("implantacoes_painel" as never)).data as unknown as PainelDeImplantacao
  ).implantacoes.find((i) => i.empresa === C)!;
const gerar = async () =>
  (await supabase.rpc("gerar_link_implantacao" as never, { p_empresa: C } as never))
    .data as unknown as string;
const escrever = (rotulo: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });
function responder() {
  escrever("Razão social", "Auto Escola Exemplo Ltda");
  escrever("CNPJ", "11.222.333/0001-81");
  escrever("Cidade", "Goiânia");
  escrever("Estado", "GO");
  escrever("Nome", "Ana Dona");
  escrever("WhatsApp com DDD", "(62) 99999-0001");
  escrever("E-mail", "ana@cliente.example");
  escrever(/Número de WhatsApp/, "(62) 3333-0001");
  escrever("Dias e horário de atendimento", "Segunda a sexta, 8h às 18h");
  escrever("Tem lista de contatos antigos para trazer?", "sim");
}

describe("regras do formulário de implantação", () => {
  it("monta o link, mostra o CNPJ e separa o não anuncia das plataformas", () => {
    expect(linkDaImplantacao("https://site.example", "abc")).toBe("https://site.example/i/abc");
    expect(fmtCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(marcarAnuncio(["meta"], "google", true)).toEqual(["meta", "google"]);
    expect(marcarAnuncio(["meta", "google"], "nao", true)).toEqual(["nao"]);
    expect(marcarAnuncio(["nao"], "meta", true)).toEqual(["meta"]);
    expect(marcarAnuncio(["meta", "google"], "meta", false)).toEqual(["google"]);
  });
});

describe("formulário de implantação", () => {
  beforeEach(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(cleanup);

  it("link que não vale mostra o aviso, sem perguntas", async () => {
    com(<PaginaDaImplantacao codigo="nao-existe" />);
    expect(await screen.findByText(/Este link não vale mais/)).toBeTruthy();
    expect(screen.queryByLabelText("CNPJ")).toBeNull();
  });

  it("o cliente envia pelo link: pede onde anuncia e o aceite, guarda e marca a etapa 1", async () => {
    const codigo = await gerar();
    com(<PaginaDaImplantacao codigo={codigo} />);
    expect(await screen.findByText("Auto Escola Exemplo")).toBeTruthy();
    responder();
    const aceite = screen.getByRole("checkbox", { name: /Autorizo a SOE Sales/ });
    expect((aceite as HTMLInputElement).required).toBe(true);
    fireEvent.click(aceite);
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect((await screen.findByRole("alert")).textContent).toContain("onde a empresa anuncia");
    fireEvent.click(screen.getByRole("checkbox", { name: "Não anuncia" }));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar pessoa" }));
    escrever("Nome da pessoa 1", "Beto");
    escrever("E-mail da pessoa 1", "beto@cliente.example");
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect((await screen.findByRole("status")).textContent).toContain("Recebemos seus dados");
    const f = await fichaDa();
    expect(f.etapas[0]).toMatchObject({ situacao: "feita", por: "formulário do cliente" });
    expect(f.formulario).toMatchObject({ codigo: null, preenchido_por: null });
    expect(f.formulario?.respostas).toMatchObject({
      cnpj: "11222333000181",
      contatos_antigos: true,
      anuncia: ["nao"],
      equipe: [{ nome: "Beto", email: "beto@cliente.example" }],
    });
    expect(f.formulario?.respostas).not.toHaveProperty("aceite");
  });

  it("na ficha: gera o link, mostra as respostas e a equipe corrige", async () => {
    com(
      <AcessoProvider value={acesso(S, "gestor_crm", "propria")}>
        <TelaDeImplantacao empresa={S} />
      </AcessoProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /Auto Escola Exemplo/ }));
    const j = within(await screen.findByRole("dialog"));
    expect(j.getByText(/pelo formulário do cliente/)).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: "Reabrir com um link novo" }));
    const link = (await j.findByLabelText("Link do formulário")) as HTMLInputElement;
    expect(link.value).toMatch(/\/i\/demo/);
    expect(j.getByRole("button", { name: "Copiar link" })).toBeTruthy();
    fireEvent.click(j.getByRole("button", { name: "Ver respostas" }));
    const r = within(await screen.findByRole("dialog", { name: "Dados do cliente" }));
    expect(r.getByText("11.222.333/0001-81")).toBeTruthy();
    expect(r.getByText("Não anuncia")).toBeTruthy();
    fireEvent.click(r.getByRole("button", { name: /Fechar|Close/ }));
    fireEvent.click(j.getByRole("button", { name: "Corrigir respostas" }));
    await screen.findByRole("button", { name: "Guardar respostas" });
    expect((screen.getByLabelText("Cidade") as HTMLInputElement).value).toBe("Goiânia");
    escrever("Cidade", "Anápolis");
    fireEvent.click(screen.getByRole("button", { name: "Guardar respostas" }));
    await waitFor(async () =>
      expect((await fichaDa()).formulario).toMatchObject({
        preenchido_por: "previa@exemplo.com",
        respostas: { cidade: "Anápolis" },
      }),
    );
  });

  it("a direção do cliente vê o que foi enviado, sem link nem botões", async () => {
    com(
      <AcessoProvider value={acesso(C, "admin", "cliente")}>
        <TelaDeImplantacao empresa={C} />
      </AcessoProvider>,
    );
    const dados = within(await screen.findByRole("region", { name: "Dados enviados" }));
    expect(dados.getByText("Auto Escola Exemplo Ltda")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByLabelText("Link do formulário")).toBeNull();
  });
});
