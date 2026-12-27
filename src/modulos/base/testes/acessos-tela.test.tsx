import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type LinhaAcesso, type Perfil } from "@/lib/acesso";
import { dataSP, fmtData, instanteSP, somarDias } from "@/lib/formato";
import { Painel } from "@/modulos/aulas/telas/painel";
import { Acessos } from "@/modulos/base/telas/acessos";

const banco = vi.hoisted(() => ({
  respostas: {} as Record<string, { data: unknown; error: unknown }>,
  inserts: [] as { tabela: string; dados: unknown }[],
  updates: [] as { tabela: string; dados: unknown; eq: Record<string, unknown> }[],
  erroInsert: null as { message: string; code?: string } | null,
}));

const toast = vi.hoisted(() => ({
  error: vi.fn(),
  success: vi.fn(),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock("@tanstack/react-router", () => ({
  Navigate: ({ to }: { to: string }) => <p>foi para {to}</p>,
  Link: ({ children }: { children: ReactNode }) => <a href="/">{children}</a>,
}));

vi.mock("@/components/base", async () => {
  const real = await vi.importActual<typeof import("@/components/base")>("@/components/base");
  return {
    ...real,
    Escolha: ({
      value,
      onChange,
      opcoes,
      placeholder = "Escolha",
      disabled = false,
      rotulo,
    }: {
      value: string;
      onChange: (v: string) => void;
      opcoes: { v: string; l: string; grupo?: string }[];
      placeholder?: string;
      disabled?: boolean;
      rotulo?: string;
    }) => (
      <select
        aria-label={rotulo ?? placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {opcoes.map((o) => (
          <option key={o.v} value={o.v} data-grupo={o.grupo}>
            {o.l}
          </option>
        ))}
      </select>
    ),
  };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      let modo: "select" | "insert" | "update" = "select";
      let payload: unknown = null;
      const eq: Record<string, unknown> = {};
      const q: Record<string, unknown> = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq: (col: string, val: unknown) => {
          eq[col] = val;
          return q;
        },
        insert: (dados: unknown) => {
          modo = "insert";
          payload = dados;
          return q;
        },
        update: (dados: unknown) => {
          modo = "update";
          payload = dados;
          return q;
        },
        then: (ok: (v: unknown) => void) => {
          if (modo === "insert") {
            banco.inserts.push({ tabela, dados: payload });
            ok({ data: null, error: banco.erroInsert });
          } else if (modo === "update") {
            banco.updates.push({ tabela, dados: payload, eq: { ...eq } });
            ok({ data: [{ id: eq["id"] ?? "1" }], error: null });
          } else {
            ok(banco.respostas[tabela] ?? { data: [], error: null });
          }
        },
      };
      return q;
    },
  },
}));

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

let raiz: Root;
const texto = () => document.body.textContent ?? "";

function linha(empresa_id: string, nome: string, perfil: Perfil, tipo = "propria"): LinhaAcesso {
  return {
    empresa_id,
    nome,
    tipo,
    perfil,
    modulos: [],
  } as unknown as LinhaAcesso;
}

async function montar(tela: ReactNode, linhas: LinhaAcesso[]) {
  const caixa = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caixa);
  await act(async () => {
    raiz.render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <AcessoProvider value={montarAcesso("diretor@exemplo.com", linhas)}>{tela}</AcessoProvider>
      </QueryClientProvider>,
    );
  });
}

async function definirValor(el: HTMLInputElement | HTMLSelectElement, valor: string) {
  const proto =
    el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const set = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  await act(async () => {
    set?.call(el, valor);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function clicar(el: HTMLElement) {
  await act(async () => {
    el.click();
  });
}

function campo<T extends HTMLElement>(rotulo: string): T {
  const el = document.querySelector<T>(`[aria-label="${rotulo}"]`);
  if (!el) throw new Error(`Campo não encontrado: ${rotulo}`);
  return el;
}

function botao(rotulo: string): HTMLButtonElement {
  const el = [...document.querySelectorAll<HTMLButtonElement>("button")].find(
    (b) => b.textContent?.trim() === rotulo,
  );
  if (!el) throw new Error(`Botão não encontrado: ${rotulo}`);
  return el;
}

function caixaEmpresa(nome: string): HTMLButtonElement {
  const label = [...document.querySelectorAll("fieldset label")].find(
    (l) => l.textContent?.trim() === nome,
  );
  if (!label) throw new Error(`Empresa não encontrada: ${nome}`);
  const btn = label.querySelector<HTMLButtonElement>('[role="checkbox"]');
  if (!btn) throw new Error(`Caixa não encontrada: ${nome}`);
  return btn;
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("tela de acessos", () => {
  const empresasSuper = [linha("via-direta", "Via Direta", "super"), linha("soe", "SOE", "super")];

  beforeEach(() => {
    banco.respostas = {
      acessos: { data: [], error: null },
      cargos: { data: [], error: null },
      instrutores: { data: [], error: null },
      contatos: { data: [], error: null },
    };
    banco.inserts = [];
    banco.updates = [];
    banco.erroInsert = null;
    toast.error.mockReset();
    toast.success.mockReset();
  });

  afterEach(async () => {
    await act(async () => raiz.unmount());
    document.body.innerHTML = "";
  });

  it("libera a mesma pessoa em duas empresas numa gravação só", async () => {
    await montar(<Acessos />, empresasSuper);

    expect(document.querySelector("fieldset legend")?.textContent).toBe("Empresas");

    await definirValor(campo<HTMLInputElement>("E-mail"), "ana@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "comercial");
    await clicar(caixaEmpresa("Via Direta"));
    await clicar(caixaEmpresa("SOE"));

    expect(botao("Liberar").disabled).toBe(false);
    await clicar(botao("Liberar"));

    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]).toEqual({
      tabela: "acessos",
      dados: [
        {
          email: "ana@exemplo.com",
          perfil: "comercial",
          empresa_id: "via-direta",
          instrutor_id: null,
          contato_id: null,
          vale_ate: null,
          setores: [],
          cargo_id: null,
          departamentos: {},
        },
        {
          email: "ana@exemplo.com",
          perfil: "comercial",
          empresa_id: "soe",
          instrutor_id: null,
          contato_id: null,
          vale_ate: null,
          setores: [],
          cargo_id: null,
          departamentos: {},
        },
      ],
    });
    await vi.waitFor(() => expect(campo<HTMLInputElement>("E-mail").value).toBe(""));
    expect(campo<HTMLSelectElement>("Cargo").value).toBe("");
  });

  const opcoesDeCargo = () =>
    [...campo<HTMLSelectElement>("Cargo").querySelectorAll("option")]
      .filter((o) => o.value)
      .map((o) => [o.dataset["grupo"], o.value]);
  const acesso = (
    email: string,
    perfil: Perfil,
    setores: string[] = [],
    extra: {
      empresa_id?: string | null;
      cargo_id?: string | null;
      departamentos?: Record<string, string>;
    } = {},
  ) => ({
    id: `id-${email}`,
    email,
    perfil,
    empresa_id: extra.empresa_id === undefined ? "soe" : extra.empresa_id,
    instrutor_id: null,
    contato_id: null,
    ativo: true,
    criado_em: "2025-01-01T00:00:00Z",
    vale_ate: null,
    setores,
    cargo_id: extra.cargo_id ?? null,
    departamentos: extra.departamentos ?? {},
  });
  const naLinha = (email: string, rotulo: string) =>
    [...document.querySelectorAll<HTMLButtonElement>("li button")].find(
      (b) => b.closest("li")?.textContent?.includes(email) && b.textContent?.trim() === rotulo,
    );

  it("cargos aparecem em grupos e só o diretor do grupo vê os da direção", async () => {
    await montar(<Acessos />, empresasSuper);
    expect(opcoesDeCargo()).toContainEqual(["Diretoria", "socio"]);
    expect(opcoesDeCargo()).toContainEqual(["Coordenadores e gestores", "supervisor"]);
    expect(opcoesDeCargo().map(([, v]) => v)).not.toContain("personalizado");
    await act(async () => raiz.unmount());
    document.body.innerHTML = "";

    for (const p of ["admin", "socio"] as const) {
      await montar(<Acessos />, [linha("soe", "SOE", p)]);
      const cargos = opcoesDeCargo();
      expect(cargos).toContainEqual(["Equipe", "cs"]);
      expect(cargos).toContainEqual(["Equipe", "financeiro"]);
      for (const x of ["super", "admin", "socio", "gestor_crm", "personalizado"])
        expect(
          cargos.map(([, v]) => v),
          `${p} ${x}`,
        ).not.toContain(x);
      await act(async () => raiz.unmount());
      document.body.innerHTML = "";
    }
    await montar(<Acessos />, empresasSuper);
  });

  it("supervisor só é liberado com setor, e os setores valem para todas as empresas", async () => {
    await montar(<Acessos />, empresasSuper);
    await definirValor(campo<HTMLInputElement>("E-mail"), "carol@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "supervisor");
    await clicar(caixaEmpresa("Via Direta"));
    await clicar(caixaEmpresa("SOE"));
    expect([...document.querySelectorAll("legend")].map((l) => l.textContent)).toContain("Setores");
    expect(botao("Liberar").disabled).toBe(true);
    await clicar(caixaEmpresa("Sucesso do cliente"));
    await clicar(caixaEmpresa("Treinamento"));
    await clicar(botao("Liberar"));
    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    const dados = banco.inserts[0]!.dados as { empresa_id: string; setores: string[] }[];
    expect(dados.map((d) => [d.empresa_id, d.setores])).toEqual([
      ["via-direta", ["sucesso", "treinamento"]],
      ["soe", ["sucesso", "treinamento"]],
    ]);
  });

  it("trocar de cargo limpa os setores escolhidos", async () => {
    await montar(<Acessos />, empresasSuper);
    await definirValor(campo<HTMLInputElement>("E-mail"), "ana@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "supervisor");
    await clicar(caixaEmpresa("Sucesso do cliente"));
    await definirValor(campo<HTMLSelectElement>("Cargo"), "cs");
    expect([...document.querySelectorAll("legend")].map((l) => l.textContent)).toEqual([
      "Empresas",
    ]);
    await clicar(caixaEmpresa("SOE"));
    await clicar(botao("Liberar"));
    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]!.dados).toMatchObject([{ perfil: "cs", setores: [] }]);
  });

  it("consultor grava os departamentos escolhidos", async () => {
    await montar(<Acessos />, empresasSuper);
    await definirValor(campo<HTMLInputElement>("E-mail"), "externo@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "consultor");
    await clicar(caixaEmpresa("SOE"));
    await clicar(caixaEmpresa("Marketing e tráfego"));
    await definirValor(campo("Vale até"), somarDias(dataSP(new Date()), 10));
    await clicar(botao("Liberar"));
    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]!.dados).toMatchObject([{ setores: ["marketing"] }]);
  });

  it("quem pode liberar muda os setores depois", async () => {
    banco.respostas["acessos"] = {
      data: [
        acesso("carol@exemplo.com", "supervisor", ["sucesso"]),
        acesso("cs@exemplo.com", "cs"),
      ],
      error: null,
    };
    await montar(<Acessos />, [linha("soe", "SOE", "socio")]);
    await vi.waitFor(() => expect(texto()).toContain("carol@exemplo.com"));
    expect(texto()).toContain("Coordenador de área: Sucesso do cliente");
    expect(naLinha("cs@exemplo.com", "Mudar setores")).toBeUndefined();
    await clicar(naLinha("carol@exemplo.com", "Mudar setores")!);
    await clicar(caixaEmpresa("Sucesso do cliente"));
    expect(botao("Salvar setores").disabled).toBe(true);
    await clicar(caixaEmpresa("Treinamento"));
    await clicar(botao("Salvar setores"));
    await vi.waitFor(() => expect(banco.updates).toHaveLength(1));
    expect(banco.updates[0]).toEqual({
      tabela: "acessos",
      dados: { setores: ["treinamento"] },
      eq: { id: "id-carol@exemplo.com" },
    });
  });

  it("sem botão de mudar em quem é da direção nem no próprio e-mail", async () => {
    banco.respostas["acessos"] = {
      data: [
        acesso("dono@exemplo.com", "admin"),
        acesso("socia@exemplo.com", "socio"),
        acesso("luan@exemplo.com", "financeiro"),
        acesso("diretor@exemplo.com", "cs"),
        acesso("vende@exemplo.com", "comercial"),
      ],
      error: null,
    };
    await montar(<Acessos />, [linha("soe", "SOE", "socio")]);
    await vi.waitFor(() => expect(texto()).toContain("vende@exemplo.com"));
    for (const e of ["dono", "socia", "diretor"])
      expect(naLinha(`${e}@exemplo.com`, "Desativar"), e).toBeUndefined();
    expect(naLinha("luan@exemplo.com", "Desativar")).toBeDefined();
    expect(naLinha("vende@exemplo.com", "Desativar")).toBeDefined();
  });

  it("consultor só é liberado com data final", async () => {
    const hoje = dataSP(new Date());
    const ontem = somarDias(hoje, -1);
    const futuro = somarDias(hoje, 10);

    await montar(<Acessos />, empresasSuper);

    await definirValor(campo<HTMLInputElement>("E-mail"), "consultor@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "consultor");
    await clicar(caixaEmpresa("Via Direta"));

    const campoData = campo<HTMLInputElement>("Vale até");
    expect(campoData.min).toBe(hoje);
    expect(botao("Liberar").disabled).toBe(true);

    await definirValor(campoData, ontem);
    expect(botao("Liberar").disabled).toBe(true);

    await definirValor(campoData, futuro);
    expect(botao("Liberar").disabled).toBe(false);
    await clicar(botao("Liberar"));

    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]).toEqual({
      tabela: "acessos",
      dados: [
        {
          email: "consultor@exemplo.com",
          perfil: "consultor",
          empresa_id: "via-direta",
          instrutor_id: null,
          contato_id: null,
          vale_ate: instanteSP(futuro, "23:59").toISOString(),
          setores: [],
          cargo_id: null,
          departamentos: {},
        },
      ],
    });
  });

  it("outros cargos gravam vale_ate nulo", async () => {
    await montar(<Acessos />, empresasSuper);

    await definirValor(campo<HTMLInputElement>("E-mail"), "trafego@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "trafego");
    expect(document.querySelector('[aria-label="Vale até"]')).toBeNull();

    await clicar(caixaEmpresa("SOE"));
    await clicar(botao("Liberar"));

    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]).toEqual({
      tabela: "acessos",
      dados: [
        {
          email: "trafego@exemplo.com",
          perfil: "trafego",
          empresa_id: "soe",
          instrutor_id: null,
          contato_id: null,
          vale_ate: null,
          setores: [],
          cargo_id: null,
          departamentos: {},
        },
      ],
    });
  });

  it("consultor vencido aparece como Vencido e pode ganhar nova data", async () => {
    const hoje = dataSP(new Date());
    const passado = instanteSP(somarDias(hoje, -5), "23:59").toISOString();
    const novaData = somarDias(hoje, 20);
    banco.respostas["acessos"] = {
      data: [
        {
          id: "acc-1",
          email: "externo@exemplo.com",
          perfil: "consultor",
          empresa_id: "via-direta",
          instrutor_id: null,
          contato_id: null,
          ativo: true,
          criado_em: "2025-01-01T00:00:00Z",
          vale_ate: passado,
        },
      ],
      error: null,
    };

    await montar(<Acessos />, empresasSuper);
    await vi.waitFor(() => expect(texto()).toContain("externo@exemplo.com"));

    expect(texto()).toContain(`até ${fmtData(passado)}`);
    expect(texto()).toContain("Vencido");
    expect(texto()).not.toContain("Ativo");

    await clicar(botao("Mudar data"));
    await definirValor(campo<HTMLInputElement>("Nova data para externo@exemplo.com"), novaData);
    await clicar(botao("Salvar data"));

    await vi.waitFor(() => expect(banco.updates).toHaveLength(1));
    expect(banco.updates[0]).toEqual({
      tabela: "acessos",
      dados: { vale_ate: instanteSP(novaData, "23:59").toISOString() },
      eq: { id: "acc-1" },
    });
  });

  it("diretor de outra empresa abre a tela e só escolhe a empresa dele", async () => {
    await montar(<Acessos />, [
      linha("soe", "SOE", "admin"),
      linha("via-direta", "Via Direta", "comercial"),
    ]);

    expect(texto()).toContain("Liberar acesso");
    expect(texto()).not.toContain("Seu perfil não tem acesso a esta tela.");

    const labels = [...document.querySelectorAll("fieldset label")].map((l) =>
      l.textContent?.trim(),
    );
    expect(labels).toEqual(["SOE"]);
    expect(caixaEmpresa("SOE").getAttribute("aria-checked")).toBe("true");

    await definirValor(campo<HTMLInputElement>("E-mail"), "novo@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "comercial");
    await clicar(botao("Liberar"));

    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]?.dados).toEqual([
      {
        email: "novo@exemplo.com",
        perfil: "comercial",
        empresa_id: "soe",
        instrutor_id: null,
        contato_id: null,
        vale_ate: null,
        setores: [],
        cargo_id: null,
        departamentos: {},
      },
    ]);
  });

  it("vendedor não abre a tela", async () => {
    await montar(<Acessos />, [
      linha("via-direta", "Via Direta", "comercial"),
      linha("soe", "SOE", "comercial"),
    ]);

    expect(texto()).toContain("Seu perfil não tem acesso a esta tela.");
    expect(texto()).not.toContain("Liberar acesso");
  });

  it("cargo em preparação vê o aviso no painel, e não sem permissão", async () => {
    await montar(<Painel />, [linha("via-direta", "Via Direta", "estrategista")]);

    expect(texto()).toContain("Via Direta");
    expect(texto()).toContain(
      "Seu acesso está liberado. As telas do seu cargo ainda estão em preparação.",
    );
    expect(texto()).not.toContain("Seu perfil não tem acesso a esta tela.");
  });

  it("se uma das empresas já tem o acesso, mostra o erro e mantém o formulário", async () => {
    banco.erroInsert = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "acessos_email_empresa_id_perfil"',
    };
    await montar(<Acessos />, empresasSuper);

    await definirValor(campo<HTMLInputElement>("E-mail"), "ana@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "comercial");
    await clicar(caixaEmpresa("Via Direta"));
    await clicar(caixaEmpresa("SOE"));
    await clicar(botao("Liberar"));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Este e-mail já tem esse cargo em uma das empresas escolhidas. Nada foi liberado.",
      ),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(campo<HTMLInputElement>("E-mail").value).toBe("ana@exemplo.com");
    expect(campo<HTMLSelectElement>("Cargo").value).toBe("comercial");
  });

  it("não mostra botões em acesso de empresa que a pessoa não administra", async () => {
    banco.respostas["acessos"] = {
      data: [
        {
          id: "acc-via",
          email: "vendas@exemplo.com",
          perfil: "comercial",
          empresa_id: "via-direta",
          instrutor_id: null,
          contato_id: null,
          ativo: true,
          criado_em: "2025-01-01T00:00:00Z",
          vale_ate: null,
        },
        {
          id: "acc-soe",
          email: "vendedor-soe@exemplo.com",
          perfil: "comercial",
          empresa_id: "soe",
          instrutor_id: null,
          contato_id: null,
          ativo: true,
          criado_em: "2025-01-01T00:00:00Z",
          vale_ate: null,
        },
      ],
      error: null,
    };

    await montar(<Acessos />, [
      linha("soe", "SOE", "admin"),
      linha("via-direta", "Via Direta", "gestor_comercial"),
    ]);
    await vi.waitFor(() => expect(texto()).toContain("vendas@exemplo.com"));

    const itens = [...document.querySelectorAll("li")];
    const itemVia = itens.find((li) => li.textContent?.includes("vendas@exemplo.com"));
    const itemSoe = itens.find((li) => li.textContent?.includes("vendedor-soe@exemplo.com"));

    expect(itemVia).toBeDefined();
    expect(itemVia?.textContent).not.toContain("Desativar");
    expect(itemVia?.querySelector("button")).toBeNull();
    expect(itemSoe?.textContent).toContain("Desativar");
  });

  it("implantador libera acesso, sem direção nem financeiro, e não mexe em quem os tem", async () => {
    banco.respostas["acessos"] = {
      data: [
        acesso("equipe@exemplo.com", "comercial"),
        acesso("caixa@exemplo.com", "financeiro"),
        acesso("ve.caixa@exemplo.com", "comercial", [], { departamentos: { financeiro: "ver" } }),
        acesso("tem.poder@exemplo.com", "comercial", [], { departamentos: { acessos: "mexer" } }),
      ],
      error: null,
    };
    await montar(<Acessos />, [linha("soe", "SOE", "gestor_crm")]);
    await vi.waitFor(() => expect(texto()).toContain("equipe@exemplo.com"));
    const cargos = opcoesDeCargo().map(([, v]) => v);
    expect(cargos).toContain("cs");
    for (const c of ["super", "gestor_crm", "admin", "socio", "financeiro"])
      expect(cargos).not.toContain(c);
    expect(naLinha("equipe@exemplo.com", "Desativar")).toBeDefined();
    for (const e of ["caixa", "ve.caixa", "tem.poder"])
      expect(naLinha(`${e}@exemplo.com`, "Desativar"), e).toBeUndefined();
    await clicar(naLinha("equipe@exemplo.com", "Mudar permissões")!);
    expect(texto()).not.toContain("Pode liberar acessos");
    expect(document.querySelectorAll('[id$="-financeiro-ver"]')).toHaveLength(0);
    expect(document.querySelectorAll('[id$="-marketing-ver"]')).toHaveLength(1);
  });

  it("a direção marca quem pode liberar acessos na empresa", async () => {
    banco.respostas["acessos"] = {
      data: [acesso("equipe@exemplo.com", "comercial")],
      error: null,
    };
    await montar(<Acessos empresa="soe" />, [linha("soe", "SOE", "admin")]);
    await vi.waitFor(() => expect(texto()).toContain("equipe@exemplo.com"));
    await clicar(naLinha("equipe@exemplo.com", "Mudar permissões")!);
    await clicar(document.querySelector<HTMLButtonElement>('[id$="-acessos"]')!);
    await clicar(botao("Salvar permissões"));
    await vi.waitFor(() => expect(banco.updates).toHaveLength(1));
    expect(banco.updates[0]?.dados).toEqual({ departamentos: { acessos: "mexer" } });
  });

  it("financeiro não abre a tela", async () => {
    await montar(<Acessos />, [linha("soe", "SOE", "financeiro")]);
    expect(texto()).toContain("Seu perfil não tem acesso a esta tela.");
    await act(async () => raiz.unmount());
    document.body.innerHTML = "";
    await montar(<Acessos />, empresasSuper);
  });

  it("diretor do grupo cria, edita e desativa cargo; outros diretores não veem a área", async () => {
    await montar(<Acessos />, [linha("soe", "SOE", "admin")]);
    expect(texto()).not.toContain("O cargo sozinho não libera acesso para outras pessoas.");
    await act(async () => raiz.unmount());
    document.body.innerHTML = "";

    await montar(<Acessos />, empresasSuper);
    expect(texto()).toContain("O cargo sozinho não libera acesso para outras pessoas.");

    await clicar(botao("Criar cargo"));
    await definirValor(campo<HTMLInputElement>("Nome"), "Designer");
    await definirValor(campo<HTMLSelectElement>("Nível"), "equipe");
    await definirValor(campo<HTMLSelectElement>("Área"), "marketing");

    const grupoMkt = document.querySelector<HTMLElement>(
      '[role="radiogroup"][aria-labelledby="cargo-form-marketing-rotulo"]',
    );
    expect(grupoMkt).not.toBeNull();
    const semMkt = document.getElementById(
      "cargo-form-marketing-nenhum",
    ) as HTMLButtonElement | null;
    const mexerMkt = document.getElementById(
      "cargo-form-marketing-mexer",
    ) as HTMLButtonElement | null;
    expect(semMkt?.disabled).toBe(true);
    expect(mexerMkt?.getAttribute("aria-checked")).toBe("true");

    const verComercial = document.getElementById(
      "cargo-form-comercial-ver",
    ) as HTMLButtonElement | null;
    expect(verComercial).not.toBeNull();
    await clicar(verComercial!);

    await clicar(botao("Salvar cargo"));
    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]).toEqual({
      tabela: "cargos",
      dados: {
        nome: "Designer",
        nivel: "equipe",
        area: "marketing",
        departamentos: { marketing: "mexer", comercial: "ver" },
      },
    });
  });

  it("cargo criado ativo aparece pelo nome em Criados pela direção e grava cargo_id", async () => {
    banco.respostas["cargos"] = {
      data: [
        {
          id: "c-ativo",
          nome: "Projetos",
          nivel: "gestor",
          area: "sucesso",
          departamentos: { sucesso: "mexer", financeiro: "ver" },
          ativo: true,
        },
        {
          id: "c-desativado",
          nome: "Antigo",
          nivel: "equipe",
          area: "marketing",
          departamentos: { marketing: "ver" },
          ativo: false,
        },
      ],
      error: null,
    };
    banco.respostas["acessos"] = {
      data: [acesso("proj@exemplo.com", "personalizado", [], { cargo_id: "c-ativo" })],
      error: null,
    };

    await montar(<Acessos />, empresasSuper);
    await vi.waitFor(() => expect(texto()).toContain("Projetos"));

    const opcoes = opcoesDeCargo();
    expect(opcoes).toContainEqual(["Criados pela direção", "cargo:c-ativo"]);
    expect(opcoes.map(([, v]) => v)).not.toContain("cargo:c-desativado");
    expect(opcoes.map(([, v]) => v)).not.toContain("personalizado");
    expect(texto()).toContain("proj@exemplo.com");

    await definirValor(campo<HTMLInputElement>("E-mail"), "nova@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "cargo:c-ativo");
    await clicar(caixaEmpresa("SOE"));
    await clicar(botao("Liberar"));

    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]).toEqual({
      tabela: "acessos",
      dados: [
        {
          email: "nova@exemplo.com",
          perfil: "personalizado",
          empresa_id: "soe",
          instrutor_id: null,
          contato_id: null,
          vale_ate: null,
          setores: [],
          cargo_id: "c-ativo",
          departamentos: {},
        },
      ],
    });

    const noCargo = (nome: string, rotulo: string) =>
      [
        ...document.querySelectorAll<HTMLButtonElement>(
          '[aria-labelledby="titulo-cargos"] li button',
        ),
      ].find(
        (b) => b.closest("li")?.textContent?.includes(nome) && b.textContent?.trim() === rotulo,
      );

    await clicar(noCargo("Projetos", "Editar")!);
    expect(texto()).toContain("A mudança vale na hora para quem já tem este cargo.");
    await clicar(botao("Cancelar"));

    await clicar(noCargo("Projetos", "Desativar")!);
    await vi.waitFor(() => expect(banco.updates).toHaveLength(1));
    expect(banco.updates[0]).toEqual({
      tabela: "cargos",
      dados: { ativo: false },
      eq: { id: "c-ativo" },
    });
  });

  it("libera departamento no cadastro e altera departamentos na lista", async () => {
    banco.respostas["acessos"] = {
      data: [
        acesso("treinador@exemplo.com", "treinador", [], {
          departamentos: { financeiro: "ver" },
        }),
      ],
      error: null,
    };

    await montar(<Acessos />, [linha("soe", "SOE", "admin")]);
    await vi.waitFor(() => expect(texto()).toContain("treinador@exemplo.com"));
    expect(texto()).toContain("Financeiro (só ver)");

    await definirValor(campo<HTMLInputElement>("E-mail"), "cs@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "cs");
    await clicar(botao("Permissões por departamento"));

    const finVer = document.getElementById(
      "novo-acesso-financeiro-ver",
    ) as HTMLButtonElement | null;
    expect(finVer).not.toBeNull();
    await clicar(finVer!);
    await clicar(botao("Liberar"));

    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect(banco.inserts[0]?.dados).toMatchObject([
      {
        email: "cs@exemplo.com",
        perfil: "cs",
        departamentos: { financeiro: "ver" },
      },
    ]);

    await clicar(naLinha("treinador@exemplo.com", "Mudar permissões")!);
    const finMexer = document.getElementById(
      "acesso-id-treinador@exemplo.com-financeiro-mexer",
    ) as HTMLButtonElement | null;
    expect(finMexer).not.toBeNull();
    await clicar(finMexer!);
    await clicar(botao("Salvar permissões"));

    await vi.waitFor(() => expect(banco.updates).toHaveLength(1));
    expect(banco.updates[0]).toEqual({
      tabela: "acessos",
      dados: { departamentos: { financeiro: "mexer" } },
      eq: { id: "id-treinador@exemplo.com" },
    });
  });

  it("não mostra Mudar permissões em acesso de empresa cliente", async () => {
    banco.respostas["acessos"] = {
      data: [
        acesso("grupo@exemplo.com", "comercial", [], { empresa_id: "soe" }),
        acesso("cliente@exemplo.com", "comercial", [], { empresa_id: "cfc" }),
      ],
      error: null,
    };

    await montar(<Acessos />, [
      linha("soe", "SOE", "super"),
      linha("cfc", "CFC", "super", "cliente"),
    ]);
    await vi.waitFor(() => expect(texto()).toContain("cliente@exemplo.com"));

    expect(naLinha("grupo@exemplo.com", "Mudar permissões")).toBeDefined();
    expect(naLinha("cliente@exemplo.com", "Mudar permissões")).toBeUndefined();
    expect(naLinha("cliente@exemplo.com", "Desativar")).toBeDefined();
  });

  it("mostra o que já vem do cargo ao liberar acesso e ao mudar departamentos", async () => {
    banco.respostas["cargos"] = {
      data: [
        {
          id: "c-proj",
          nome: "Projetos",
          nivel: "gestor",
          area: "sucesso",
          departamentos: { sucesso: "mexer", financeiro: "ver" },
          ativo: true,
        },
      ],
      error: null,
    };
    banco.respostas["acessos"] = {
      data: [
        acesso("coord@exemplo.com", "supervisor", ["sucesso"]),
        acesso("proj@exemplo.com", "personalizado", [], { cargo_id: "c-proj" }),
        acesso("est@exemplo.com", "estrategista"),
      ],
      error: null,
    };

    await montar(<Acessos />, empresasSuper);
    await vi.waitFor(() => expect(texto()).toContain("coord@exemplo.com"));
    await vi.waitFor(() => expect(texto()).toContain("Projetos"));

    await definirValor(campo<HTMLSelectElement>("Cargo"), "cs");
    await clicar(botao("Permissões por departamento"));
    expect(texto()).toContain("Já vem do cargo: Sucesso do cliente");

    await definirValor(campo<HTMLSelectElement>("Cargo"), "estrategista");
    await clicar(botao("Permissões por departamento"));
    expect(texto()).not.toContain("Já vem do cargo:");

    await definirValor(campo<HTMLSelectElement>("Cargo"), "supervisor");
    await clicar(botao("Permissões por departamento"));
    expect(texto()).not.toContain("Já vem do cargo:");
    await clicar(caixaEmpresa("Sucesso do cliente"));
    await clicar(caixaEmpresa("Treinamento"));
    expect(texto()).toContain("Já vem do cargo: Sucesso do cliente, Treinamento");

    await definirValor(campo<HTMLSelectElement>("Cargo"), "cargo:c-proj");
    await clicar(botao("Permissões por departamento"));
    expect(texto()).toContain(
      "Já vem do cargo: Sucesso do cliente (ver e mexer), Financeiro (só ver)",
    );

    await definirValor(campo<HTMLSelectElement>("Cargo"), "");

    await clicar(naLinha("coord@exemplo.com", "Mudar permissões")!);
    expect(texto()).toContain("Já vem do cargo: Sucesso do cliente");

    await clicar(naLinha("proj@exemplo.com", "Mudar permissões")!);
    expect(texto()).toContain(
      "Já vem do cargo: Sucesso do cliente (ver e mexer), Financeiro (só ver)",
    );

    await clicar(naLinha("est@exemplo.com", "Mudar permissões")!);
    expect(texto()).not.toContain("Já vem do cargo:");
  });

  it("na tela da empresa, só libera para ela e quem entra em todas fica só para leitura", async () => {
    banco.respostas["acessos"] = {
      data: [
        acesso("grupo@exemplo.com", "super", [], { empresa_id: null }),
        acesso("soe@exemplo.com", "comercial"),
        acesso("via@exemplo.com", "comercial", [], { empresa_id: "via-direta" }),
      ],
      error: null,
    };
    await montar(<Acessos empresa="soe" />, empresasSuper);
    await vi.waitFor(() => expect(texto()).toContain("soe@exemplo.com"));

    expect(texto()).toContain("Quem pode entrar em SOE");
    expect(texto()).not.toContain("via@exemplo.com");
    expect(texto()).toContain("grupo@exemplo.com");
    expect(naLinha("grupo@exemplo.com", "Desativar")).toBeUndefined();
    expect(naLinha("soe@exemplo.com", "Desativar")).toBeDefined();
    const cargos = opcoesDeCargo().map(([, v]) => v);
    expect(cargos).toContain("comercial");
    expect(cargos).not.toContain("super");
    expect(cargos).not.toContain("gestor_crm");
    expect(
      [...document.querySelectorAll("fieldset label")].map((l) => l.textContent?.trim()),
    ).toEqual(["SOE"]);

    await definirValor(campo<HTMLInputElement>("E-mail"), "ana@exemplo.com");
    await definirValor(campo<HTMLSelectElement>("Cargo"), "comercial");
    await clicar(botao("Liberar"));
    await vi.waitFor(() => expect(banco.inserts).toHaveLength(1));
    expect((banco.inserts[0]?.dados as { empresa_id: string }[]).map((d) => d.empresa_id)).toEqual([
      "soe",
    ]);
  });

  it("tela da empresa não abre para empresa de cliente nem para quem não dirige", async () => {
    await montar(<Acessos empresa="clinica" />, [linha("clinica", "Clínica", "super", "cliente")]);
    expect(texto()).toContain("não tem acesso");
    await act(async () => raiz.unmount());
    document.body.innerHTML = "";
    await montar(<Acessos empresa="soe" />, [
      linha("soe", "SOE", "comercial"),
      linha("via-direta", "Via Direta", "admin"),
    ]);
    expect(texto()).toContain("não tem acesso");
  });
});
