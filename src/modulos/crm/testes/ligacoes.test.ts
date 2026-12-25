import { expect, it } from "vitest";

import { fmtTempo } from "@/modulos/crm/regras/ligacoes";

it("mostra o tempo da ligação", () => {
  const i = "2026-12-24T12:00:00Z";
  expect(fmtTempo(i, "2026-12-24T12:01:05Z")).toBe("01:05");
  expect(fmtTempo(i, "2026-12-24T13:00:09Z")).toBe("1:00:09");
  expect(fmtTempo(null, i)).toBe("00:00");
  // Relógio do computador atrasado não pode dar tempo negativo.
  expect(fmtTempo(i, "2026-12-24T11:59:00Z")).toBe("00:00");
});
