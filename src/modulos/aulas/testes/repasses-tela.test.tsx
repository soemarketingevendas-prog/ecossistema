import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AcessoProvider,
  montarAcesso,
  type Departamentos,
  type LinhaAcesso,
  type Perfil,
} from "@/lib/acesso";
import { Repasses } from "@/modulos/aulas/telas/repasses";

const banco = vi.hoisted(() => ({
  tabelas: {} as Record<string, unknown[]>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabela: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "lt", "order", "limit"]) q[m] = () => q;
      q["then"] = (ok: (v: unknown) => void) =>
        ok({ data: banco.tabelas[tabela] ?? [], error: null });
      return q;
    },
    rpc: vi.fn(async () => ({ data: null, error: null })),
  },
}));

function abrir(perfil: Perfil, departamentos: Departamentos = {}) {
  const linhas: LinhaAcesso[] = [
    {
      empresa_id: "via-direta",
      nome: "Via Direta",
      tipo: "propria",
      perfil,
      marca: null,
      modulos: ["aulas"],
      setores: [],
      departamentos,
    },
  ];
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AcessoProvider value={montarAcesso("pessoa@exemplo.com", linhas)}>
        <Repasses />
      </AcessoProvider>
    </QueryClientProvider>,
  );
}

describe("tela de repasses (ve x pode)", () => {
  beforeEach(() => {
    banco.tabelas = {
      repasses: [
        {
          id: "rep-1",
          segunda: "2026-12-21",
          valor: 150,
          status: "aberto",
          pago_em: null,
          comprovante: null,
          instrutor_id: "inst-1",
          instrutor: { nome: "Carlos Silva" },
          itens: [
            {
              valor: 150,
              aula: {
                id: "aula-1",
                inicio: "2026-12-19T14:00:00Z",
                validacoes: [
                  { lado: "aluno", aconteceu: true },
                  { lado: "instrutor", aconteceu: true },
                ],
              },
            },
          ],
        },
        {
          id: "rep-2",
          segunda: "2026-12-14",
          valor: 200,
          status: "aprovado",
          pago_em: null,
          comprovante: null,
          instrutor_id: "inst-2",
          instrutor: { nome: "Maria Souza" },
          itens: [],
        },
      ],
      aulas: [
        {
          id: "aula-solta",
          instrutor_id: "inst-1",
          repasse_itens: null,
          pacote: { repasse: { valor_aula_instrutor: 75 } },
        },
      ],
      instrutor_pagamento: [{ instrutor_id: "inst-1", chave_pix: "carlos@pix" }],
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("quem só vê o financeiro abre Repasses sem botões de mudar", async () => {
    abrir("treinador", { financeiro: "ver" });

    await waitFor(() => expect(screen.getByText("Carlos Silva")).toBeInTheDocument());
    expect(screen.getByText("Maria Souza")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fechar semana" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Aprovar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar pagamento" })).not.toBeInTheDocument();
  });

  it("quem mexe no financeiro vê os botões de fechar e avançar repasse", async () => {
    abrir("financeiro");

    await waitFor(() => expect(screen.getByText("Carlos Silva")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Fechar semana" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aprovar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar pagamento" })).toBeInTheDocument();
  });

  it("quem não tem acesso ao financeiro vê SemPermissao", () => {
    abrir("comercial");
    expect(screen.getByText("Seu perfil não tem acesso a esta tela.")).toBeInTheDocument();
  });
});
