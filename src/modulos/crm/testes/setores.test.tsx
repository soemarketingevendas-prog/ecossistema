import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcessoProvider, montarAcesso, type Perfil, type Setor } from "@/lib/acesso";
import { useAgendaDa } from "@/modulos/crm/dados/agenda";
import {
  useClientesDa,
  useConversasDa,
  useEscolhaDeContato,
  useTarefasDa,
} from "@/modulos/crm/dados/empresa";
import { telasDa } from "@/modulos/crm/regras/menu";

const banco = vi.hoisted(() => ({
  tabelas: {} as Record<string, unknown[]>,
  funcoes: {} as Record<string, unknown[]>,
  chamadas: [] as string[],
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      banco.chamadas.push(tabela);
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "order", "limit"]) q[m] = () => q;
      q["then"] = (ok: (v: unknown) => void) =>
        ok({ data: banco.tabelas[tabela] ?? [], error: null });
      return q;
    },
    rpc: (nome: string) => {
      banco.chamadas.push(nome);
      const data = banco.funcoes[nome] ?? [];
      return Object.assign(Promise.resolve({ data, error: null }), {
        range: async (de: number, ate: number) => ({ data: data.slice(de, ate + 1), error: null }),
      });
    },
  },
}));

const EU = "eu@exemplo.com";
function usar<T>(gancho: () => T, perfil: Perfil, setores: Setor[] = []) {
  const acesso = montarAcesso(EU, [
    {
      empresa_id: "soe",
      nome: "SOE",
      tipo: "propria",
      perfil,
      marca: null,
      modulos: ["crm"],
      setores,
    },
  ]);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(gancho, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>
        <AcessoProvider value={acesso}>{children}</AcessoProvider>
      </QueryClientProvider>
    ),
  }).result;
}
const tarefa = (id: string, responsavel: string, contato_id: string | null = null) => ({
  id,
  titulo: id,
  vence_em: "2026-12-26T12:00:00Z",
  responsavel,
  feita_em: null,
  contato_id,
  contato: null,
});
const cliente = { id: "c1", nome: "Lara" };

beforeEach(() => {
  banco.tabelas = {};
  banco.funcoes = { clientes_da_empresa: [cliente] };
  banco.chamadas = [];
});

describe("cargos de setor no CRM", () => {
  it("o cs lê as conversas com o nome do cliente, sem abrir os contatos", async () => {
    banco.tabelas = { conversas: [{ id: "cv1", contato_id: "c1", contato: null, mensagens: [] }] };
    const c = usar(() => useConversasDa("soe"), "cs");
    await waitFor(() =>
      expect(c.current.data?.[0]?.contato).toMatchObject({ id: "c1", nome: "Lara" }),
    );
    const telas = (perfil: Perfil) =>
      telasDa(
        "soe",
        montarAcesso(EU, [
          {
            empresa_id: "soe",
            nome: "SOE",
            tipo: "propria",
            perfil,
            marca: null,
            modulos: ["crm", "conversas"],
            setores: [],
          },
        ]),
      ).map((t) => t.tela);
    expect(telas("cs")).toContain("inbox");
    expect(telas("cs")).not.toContain("ligacoes");
    expect(telas("trafego")).not.toContain("inbox");
  });

  it("nome do cliente aparece na tarefa e na reunião do cs", async () => {
    banco.tabelas = {
      tarefas: [tarefa("t1", EU, "c1"), tarefa("t2", EU)],
      reunioes: [{ ...tarefa("r1", EU, "c1"), inicio: "2026-12-26T12:00:00Z", realizada_em: null }],
    };
    const t = usar(() => useTarefasDa("soe"), "cs");
    await waitFor(() => expect(t.current.data).toHaveLength(2));
    expect(t.current.data!.map((x) => x.contato?.nome ?? null)).toEqual(["Lara", null]);
    const a = usar(() => useAgendaDa("soe"), "cs");
    await waitFor(() => expect(a.current.itens).toHaveLength(3));
    expect(a.current.itens.find((i) => i.id === "r1")?.contato).toBe("Lara");
  });

  it("só quem é do CS busca a lista de clientes", async () => {
    banco.tabelas = { tarefas: [tarefa("t1", EU, "c1")] };
    const t = usar(() => useTarefasDa("soe"), "comercial");
    await waitFor(() => expect(t.current.data).toHaveLength(1));
    expect(banco.chamadas).not.toContain("clientes_da_empresa");
    const c = usar(() => useClientesDa("soe"), "cs");
    await waitFor(() => expect(c.current.data).toEqual([cliente]));
  });

  it("cada cargo liga a tarefa só a quem pode ver", async () => {
    banco.tabelas = { contatos: [{ id: "l1", nome: "Lead" }] };
    const cs = usar(() => useEscolhaDeContato("soe"), "cs");
    await waitFor(() => expect(cs.current).toEqual([cliente]));
    const vendas = usar(() => useEscolhaDeContato("soe"), "comercial");
    await waitFor(() => expect(vendas.current).toEqual([{ id: "l1", nome: "Lead" }]));
    banco.chamadas = [];
    for (const p of ["treinador", "social_media", "trafego"] as const)
      expect(usar(() => useEscolhaDeContato("soe"), p).current).toBeNull();
    expect(banco.chamadas).toEqual([]);
  });

  it("supervisor vê a agenda da equipe e escolhe quem é do setor", async () => {
    banco.tabelas = {
      tarefas: [tarefa("t1", "cs@x")],
      negocios: [
        {
          id: "n1",
          titulo: "Lead",
          situacao: "aberto",
          proximo_contato: "2026-12-26T12:00:00Z",
          responsavel: "vendas@x",
          contato_id: "l1",
          contato: { nome: "Lead" },
        },
      ],
    };
    banco.funcoes["equipe_do_setor"] = [
      { email: "cs@x", setor: "sucesso" },
      { email: "nova@x", setor: "sucesso" },
    ];
    const a = usar(() => useAgendaDa("soe"), "supervisor", ["sucesso"]);
    await waitFor(() => expect(a.current.vendedores).toEqual([EU, "cs@x", "nova@x"]));
    await waitFor(() => expect(a.current.itens.map((i) => i.id)).toEqual(["t1"]));
    expect(a.current.veTodos).toBe(true);
    expect(usar(() => useAgendaDa("soe"), "cs").current.veTodos).toBe(false);
  });
});
