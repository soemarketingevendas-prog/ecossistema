import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";

const { useCanaisDa, useContatosDa, useLigacoesDa, useLigar } = vi.hoisted(() => ({
  useCanaisDa: vi.fn(),
  useContatosDa: vi.fn(),
  useLigacoesDa: vi.fn(),
  useLigar: vi.fn(),
}));

vi.mock("@/lib/acesso", () => ({ useAcesso: () => ({ pode: () => true }) }));
vi.mock("@/lib/demonstracao", () => ({ DEMONSTRACAO: false }));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  useCanaisDa,
  useContatosDa,
  useLigacoesDa,
  useGravar: () => vi.fn(),
  whatsapp: vi.fn(),
}));
vi.mock("@/modulos/crm/telas/empresa/chamada", () => ({ useLigar }));

import { ListaDeLigacoes } from "../telas/empresa/ligacoes";

const AVISO = "Simulado: as ligações ainda não estão ligadas ao serviço.";

beforeEach(() => {
  useLigar.mockReturnValue(vi.fn());
  useContatosDa.mockReturnValue({ data: [] });
  useLigacoesDa.mockReturnValue({ data: [], isPending: false, isError: false, error: null });
});

test("avisa que as ligações são simuladas sem número conectado", () => {
  useCanaisDa.mockReturnValue({ data: [] });
  render(<ListaDeLigacoes empresa="soe-sales" />);
  expect(screen.getByText("Conecte um número em Conexões para ligar.")).toBeInTheDocument();
  expect(screen.getByText(AVISO)).toBeInTheDocument();
});

test("avisa que as ligações são simuladas com número conectado", () => {
  useCanaisDa.mockReturnValue({
    data: [
      {
        id: "c1",
        nome: "Comercial",
        numero: "11 99999-0000",
        situacao: "ligado",
        usa_mensagens: true,
        usa_ligacoes: true,
      },
    ],
  });
  render(<ListaDeLigacoes empresa="soe-sales" />);
  expect(screen.getByText("Saem pelo número 11 99999-0000, pelo WhatsApp.")).toBeInTheDocument();
  expect(screen.getByText(AVISO)).toBeInTheDocument();
});
