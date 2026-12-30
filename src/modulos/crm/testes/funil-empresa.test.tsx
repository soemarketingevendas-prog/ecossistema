import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { supabase } from "@/demonstracao/banco";
import { AcessoProvider, montarAcesso, type Perfil } from "@/lib/acesso";
import { Pipeline } from "@/modulos/crm/telas/empresa/quadro";

// O banco da demonstração responde de verdade: o que a tela grava, ela lê de volta.
vi.mock("@/integrations/supabase/client", async () => await import("@/demonstracao/banco"));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));
vi.mock("./chamada", () => ({ useLigar: () => vi.fn() }));
vi.mock("@/components/base", async () => {
  const real = await vi.importActual<typeof import("@/components/base")>("@/components/base");
  type P = Parameters<typeof real.Escolha>[0];
  return {
    ...real,
    Escolha: ({ value, onChange, opcoes, placeholder = "Escolha", disabled, rotulo }: P) => (
      <select
        aria-label={rotulo ?? placeholder}
        value={value}
        disabled={disabled}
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
const ler = async (tabela: string, coluna: string, valor: string) =>
  ((
    await supabase
      .from(tabela as never)
      .select()
      .eq(coluna as never, valor as never)
  ).data as unknown as Record<string, unknown>[]) ?? [];
const card = async (id: string) => (await ler("negocios", "id", id))[0]!;

function abrirPipeline(perfil: Perfil, email = "previa@exemplo.com") {
  const linha = {
    empresa_id: S,
    nome: "SOE Sales",
    tipo: "propria",
    perfil,
    modulos: ["crm"],
    marca: null,
    setores: [],
  };
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={montarAcesso(email, [linha])}>
        <Pipeline empresa={S} />
      </AcessoProvider>
    </QueryClientProvider>,
  );
}
/** O Radix troca de aba no aperto do botão, não no clique. */
const apertar = (el: HTMLElement) => {
  fireEvent.mouseDown(el, { button: 0 });
  fireEvent.click(el);
};
async function abrirFicha(nome: string) {
  fireEvent.click(await screen.findByRole("button", { name: new RegExp(nome) }));
  return within(await screen.findByRole("dialog"));
}
const escolher = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

describe("funil de cada empresa", () => {
  beforeEach(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  afterEach(cleanup);

  it("só a direção e o gestor de CRM configuram", async () => {
    abrirPipeline("super");
    expect(await screen.findByRole("button", { name: "Configurar" })).toBeTruthy();
    cleanup();
    for (const perfil of ["comercial", "gestor_comercial"] as const) {
      abrirPipeline(perfil);
      await screen.findByRole("button", { name: "Só atrasados" });
      expect(screen.queryByRole("button", { name: "Configurar" })).toBeNull();
      cleanup();
    }
  });

  it("a direção da empresa do grupo cuida de produtos e campos, mas não desenha o funil", async () => {
    abrirPipeline("admin");
    fireEvent.keyDown(await screen.findByRole("button", { name: "Configurar" }), { key: "Enter" });
    expect(await screen.findByRole("menuitem", { name: "Produtos" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Novo funil" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Etapas do funil/ })).toBeNull();
  });

  it("vendedor não edita o card de outro", async () => {
    abrirPipeline("comercial", "vendas1@exemplo.com");
    const ficha = await abrirFicha("Mercado Modelo");
    expect(ficha.queryByRole("button", { name: "Salvar" })).toBeNull();
    expect(ficha.queryByLabelText("Passar para outro funil")).toBeNull();
  });

  it("salva título, prioridade, valor com milhar e campo próprio", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Clínica Exemplo");
    escolher(ficha.getByLabelText("Título"), "Plano para a clínica");
    escolher(ficha.getByLabelText("Prioridade"), "urgente");
    escolher(ficha.getByLabelText("Valor (R$)"), "1.500");
    escolher(await ficha.findByLabelText("Porte"), "Médio");
    fireEvent.click(ficha.getByRole("button", { name: "Salvar" }));
    await waitFor(async () =>
      expect(await card("sn0")).toMatchObject({
        titulo: "Plano para a clínica",
        prioridade: "urgente",
        valor: 1500,
        campos: { porte: "Médio" },
      }),
    );
  });

  it("produto soma no valor do card e trava a digitação", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Oficina Fictícia");
    apertar(ficha.getByRole("tab", { name: "Produtos" }));
    escolher(await ficha.findByLabelText("Produto"), "pr1");
    escolher(ficha.getByLabelText("Quantidade"), "2");
    fireEvent.click(ficha.getByRole("button", { name: "Adicionar produto" }));
    await waitFor(async () => expect((await card("sn4"))["valor"]).toBe(994));
    apertar(ficha.getByRole("tab", { name: "Dados" }));
    await waitFor(() =>
      expect((ficha.getByLabelText("Valor (R$)") as HTMLInputElement).disabled).toBe(true),
    );
  });

  it("não ganha com o checklist pela metade", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Consultório Teste");
    expect(ficha.getByText("Checklist: 1 de 2")).toBeTruthy();
    escolher(ficha.getByLabelText("Etapa"), "sv-ganho");
    await new Promise((r) => setTimeout(r, 300));
    expect((await card("sn9"))["situacao"]).toBe("aberto");
    fireEvent.click(ficha.getByLabelText("Dados de cobrança conferidos"));
    await ficha.findByText("Checklist: 2 de 2");
    escolher(ficha.getByLabelText("Etapa"), "sv-ganho");
    // Ganhar pergunta quem cuida; antes de confirmar, nada muda.
    const venda = within(await screen.findByRole("dialog", { name: /Venda ganha/ }));
    const confirmar = venda.getByRole("button", { name: "Marcar como ganha" });
    fireEvent.click(await venda.findByLabelText("Treinamento"));
    expect(confirmar).toBeDisabled();
    expect(venda.getByText("Escolha quem cuida de: Treinamento.")).toBeTruthy();
    escolher(venda.getByLabelText("Quem cuida de Treinamento"), "treinador@exemplo.com");
    fireEvent.click(venda.getByLabelText("Implantação do CRM"));
    expect(venda.getByLabelText("Quem cuida de Implantação do CRM")).toHaveValue(
      "previa@exemplo.com",
    );
    expect((await card("sn9"))["situacao"]).toBe("aberto");
    fireEvent.click(confirmar);
    await waitFor(async () => expect((await card("sn9"))["situacao"]).toBe("ganho"));
    const partes = (await ler("tarefas", "negocio_id", "sn9")).filter((t) => t["parte_id"]);
    expect(partes.map((t) => t["responsavel"]).sort()).toEqual([
      "previa@exemplo.com",
      "treinador@exemplo.com",
    ]);
    // A ficha mostra quem cuida, e a direção pode trocar.
    const quem = within(await ficha.findByRole("region", { name: "Quem cuida" }));
    expect(quem.getByText(/treinador@exemplo.com/)).toBeTruthy();
    expect(quem.getByRole("button", { name: "Trocar responsáveis" })).toBeTruthy();
  });

  it("card aberto passa de funil com o histórico, mesmo com checklist marcado", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Loja Amostra");
    fireEvent.click(ficha.getByLabelText("Contrato assinado"));
    await ficha.findByText("Checklist: 1 de 2");
    escolher(ficha.getByLabelText("Passar para outro funil"), "sp");
    fireEvent.click(await screen.findByRole("button", { name: "Passar" }));
    await waitFor(async () => {
      const n = await card("sn8");
      expect(n["funil_id"]).toBe("sp");
      expect(JSON.stringify(n["negocio_historico"])).toContain("Passou do funil Vendas para");
    });
  });

  it("card ganho continua ganho e abre outro no funil escolhido", async () => {
    abrirPipeline("super");
    const antes = (await ler("negocios", "contato_id", "sc11")).length;
    const ficha = await abrirFicha("Construtora Demo");
    escolher(ficha.getByLabelText("Abrir também em outro funil"), "sp");
    fireEvent.click(await screen.findByRole("button", { name: "Abrir" }));
    await waitFor(async () =>
      expect(await ler("negocios", "contato_id", "sc11")).toHaveLength(antes + 1),
    );
    expect(await card("sn11")).toMatchObject({ situacao: "ganho", funil_id: "sv" });
  });

  it("trocar o responsável leva o contato junto", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Escola Demo");
    escolher(ficha.getByLabelText("Responsável"), "previa@exemplo.com");
    await waitFor(async () => {
      expect((await card("sn5"))["responsavel"]).toBe("previa@exemplo.com");
      expect((await ler("contatos", "id", "sc5"))[0]!["responsavel"]).toBe("previa@exemplo.com");
    });
  });

  it("trocar o responsável leva os outros cards abertos do contato e deixa a venda ganha", async () => {
    const base = await card("sn6");
    const irmao = (id: string, situacao: string) =>
      supabase
        .from("negocios" as never)
        .insert({ ...base, id, situacao, titulo: `Irmão ${id}`, negocio_historico: [] } as never);
    await irmao("irmao-aberto", "aberto");
    await irmao("irmao-ganho", "ganho");
    abrirPipeline("super");
    escolher(await screen.findByLabelText("Buscar no pipeline"), "Irmão irmao-aberto");
    const ficha = await abrirFicha("Irmão irmao-aberto");
    escolher(ficha.getByLabelText("Responsável"), "previa@exemplo.com");
    await waitFor(async () => {
      expect((await card("sn6"))["responsavel"]).toBe("previa@exemplo.com");
      expect((await card("irmao-aberto"))["responsavel"]).toBe("previa@exemplo.com");
    });
    expect((await card("irmao-ganho"))["responsavel"]).toBe(base["responsavel"]);
  });

  it("não quebra quando o banco esconde o contato", async () => {
    await supabase
      .from("negocios" as never)
      .update({ contato: null } as never)
      .eq("id" as never, "sn14" as never);
    abrirPipeline("super");
    expect(await screen.findByRole("button", { name: /Contato de outra pessoa/ })).toBeTruthy();
  });

  it("salvar manda só o que a pessoa mudou", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Restaurante Modelo");
    await supabase
      .from("negocios" as never)
      .update({ prioridade: "urgente", proximo_contato: "2027-01-10T12:00:00.000Z" } as never)
      .eq("id" as never, "sn7" as never);
    escolher(ficha.getByLabelText("Título"), "Só o título");
    fireEvent.click(ficha.getByRole("button", { name: "Salvar" }));
    await waitFor(async () => expect((await card("sn7"))["titulo"]).toBe("Só o título"));
    expect(await card("sn7")).toMatchObject({
      prioridade: "urgente",
      proximo_contato: "2027-01-10T12:00:00.000Z",
    });
  });

  it("o total vem do que está gravado, não do que a tela mostrava", async () => {
    abrirPipeline("super");
    const ficha = await abrirFicha("Pet Shop Amostra");
    apertar(ficha.getByRole("tab", { name: "Produtos" }));
    await ficha.findByLabelText("Produto");
    await supabase.from("negocio_produtos" as never).insert({
      empresa_id: S,
      negocio_id: "sn3",
      produto_id: "pr2",
      quantidade: 1,
      preco: 697,
    } as never);
    escolher(ficha.getByLabelText("Produto"), "pr0");
    fireEvent.click(ficha.getByRole("button", { name: "Adicionar produto" }));
    await waitFor(async () => expect((await card("sn3"))["valor"]).toBe(1094));
  });

  it("filtra por prioridade e por atrasados, e mostra em lista", async () => {
    abrirPipeline("super");
    await screen.findByRole("button", { name: /Academia Teste/ });
    fireEvent.click(screen.getByRole("button", { name: "Só atrasados" }));
    expect(screen.queryByRole("button", { name: /Hotel Fictício/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Academia Teste/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Só atrasados" }));
    escolher(screen.getByLabelText("Prioridade"), "baixa");
    fireEvent.click(screen.getByRole("button", { name: "Ver em lista" }));
    const tabela = within(screen.getByRole("table"));
    expect(tabela.getByRole("button", { name: "Hotel Fictício" })).toBeTruthy();
    expect(tabela.queryByRole("button", { name: "Mercado Modelo" })).toBeNull();
  });

  it("cria funil sem tirar o principal do lugar", async () => {
    abrirPipeline("super");
    fireEvent.keyDown(await screen.findByRole("button", { name: "Configurar" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Novo funil" }));
    escolher(await screen.findByLabelText("Nome do funil"), "Autoescolas");
    fireEvent.click(screen.getByRole("button", { name: "Criar funil" }));
    await waitFor(async () => {
      const funis = (await ler("funis", "empresa_id", S)).sort(
        (a, b) =>
          Number(a["ordem"]) - Number(b["ordem"]) ||
          String(a["nome"]).localeCompare(String(b["nome"])),
      );
      expect(funis.map((f) => f["nome"])).toEqual(["Vendas", "Autoescolas", "Prospecção"]);
    });
  });
});
