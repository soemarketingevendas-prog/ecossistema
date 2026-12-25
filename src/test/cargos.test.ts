import { describe, expect, it } from "vitest";

import { Constants } from "@/integrations/supabase/types";
import {
  CARGOS_EM_PREPARACAO,
  montarAcesso,
  type Acesso,
  type LinhaAcesso,
  type Perfil,
} from "@/lib/acesso";
import { ROTULO_PERFIL } from "@/lib/rotulos";
import { telasDa } from "@/modulos/crm/regras/menu";

const linha = (perfil: Perfil) =>
  ({
    empresa_id: "soe-sales",
    nome: "SOE Sales",
    tipo: "propria",
    perfil,
    marca: null,
    modulos: ["crm", "conversas"],
  }) as LinhaAcesso;
const de = (...p: Perfil[]) => montarAcesso("a@exemplo.com", p.map(linha));
const telas = (a: Acesso) => telasDa("soe-sales", a).map((t) => t.tela);

describe("cargos", () => {
  it("gestor comercial faz o que o vendedor faz, sem financeiro nem conexões", () => {
    const a = de("gestor_comercial");
    expect(a.pode("soe-sales", "comercial")).toBe(true);
    expect(a.pode("soe-sales", "financeiro")).toBe(false);
    expect(a.pode("soe-sales", "admin")).toBe(false);
    expect(telas(a)).toContain("relatorios");
    expect(telas(a)).not.toContain("conexoes");
  });
  it("vendedor não vira gestor", () => {
    expect(de("comercial").pode("soe-sales", "gestor_comercial")).toBe(false);
    expect(telas(de("comercial"))).not.toContain("relatorios");
  });
  it.each(["trafego", "estrategista", "consultor"] as const)(
    "%s ainda não abre nenhuma tela do CRM",
    (p) => {
      expect(CARGOS_EM_PREPARACAO).toContain(p);
      expect(telas(de(p))).toEqual([]);
    },
  );
  it("dois cargos na mesma empresa somam", () => {
    const a = de("trafego", "financeiro");
    expect(a.pode("soe-sales", "financeiro")).toBe(true);
    expect(a.empresas).toHaveLength(1);
  });
  it("todo perfil do banco tem nome na tela", () => {
    for (const p of Constants.public.Enums.perfil) expect(ROTULO_PERFIL[p], p).toBeTruthy();
  });
});
