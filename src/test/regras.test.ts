import { describe, expect, it } from "vitest";

import { fmtData } from "@/lib/formato";

describe("datas", () => {
  it("usa dd/mm/aaaa no fuso de São Paulo", () => {
    expect(fmtData("2026-12-24")).toBe("24/12/2026");
    expect(fmtData("2026-12-25T01:30:00Z")).toBe("24/12/2026");
  });
});
