import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const { whatsapp } = vi.hoisted(() => ({ whatsapp: vi.fn() }));
vi.mock("@/lib/acesso", () => ({ useAcesso: () => ({ cuidaDoSensivel: () => true }) }));
vi.mock("@/lib/demonstracao", () => ({ DEMONSTRACAO: false }));
vi.mock("@/modulos/crm/dados/empresa", () => ({
  banco: {},
  whatsapp,
  useGravar: () => vi.fn(),
  useCanaisDa: () => ({
    data: [{ id: "c1", nome: "Comercial", numero: null, situacao: "conectando" }],
  }),
}));

import { Conexoes } from "../telas/empresa/conexoes";

const qr = (letra: string) => ({
  data: { situacao: "conectando", qr: `data:image/png;base64,${letra}` },
  error: null,
});

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => void vi.useRealTimers());

test("o QR Code troca sozinho e, quando vence, oferece outro", async () => {
  const consultas = [qr("B"), qr("C")];
  whatsapp.mockImplementation(async ({ acao }: { acao: string }) =>
    acao === "conectar"
      ? qr("A")
      : (consultas.shift() ?? {
          data: { situacao: "desligado", motivo: "O tempo do QR Code acabou. Gere outro." },
          error: null,
        }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Conexoes empresa="soe-sales" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Conectar por QR Code" }));
  const imagem = () => screen.getByAltText("QR Code para conectar o WhatsApp").getAttribute("src");
  await vi.waitFor(() => expect(imagem()).toMatch(/B$/));
  await vi.advanceTimersByTimeAsync(5000);
  await vi.waitFor(() => expect(imagem()).toMatch(/C$/));
  await vi.advanceTimersByTimeAsync(5000);
  await vi.waitFor(() => screen.getByText("O tempo do QR Code acabou. Gere outro."));

  // Vencido, para de consultar até a pessoa pedir outro.
  const antes = whatsapp.mock.calls.length;
  await vi.advanceTimersByTimeAsync(20_000);
  expect(whatsapp.mock.calls.length).toBe(antes);
  consultas.push(qr("D"));
  fireEvent.click(screen.getByRole("button", { name: "Gerar outro QR Code" }));
  await vi.waitFor(() => expect(imagem()).toMatch(/D$/));
});
