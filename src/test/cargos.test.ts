import { describe, expect, it } from "vitest";

import { Constants } from "@/integrations/supabase/types";
import {
  CARGOS_EM_PREPARACAO,
  GRUPOS_DE_CARGO,
  montarAcesso,
  podeLiberar,
  type Acesso,
  type LinhaAcesso,
  type Perfil,
  type Setor,
} from "@/lib/acesso";
import { ROTULO_PERFIL } from "@/lib/rotulos";
import { telasDa, telasDaVia } from "@/modulos/crm/regras/menu";

const linha = (perfil: Perfil) =>
  ({
    empresa_id: "soe-sales",
    nome: "SOE Sales",
    tipo: "propria",
    perfil,
    marca: null,
    modulos: ["crm", "conversas"],
    setores: [],
  }) as LinhaAcesso;
const de = (...p: Perfil[]) => montarAcesso("a@exemplo.com", p.map(linha));
const E = "soe-sales";
const com = (perfil: Perfil, setores: Setor[], tipo = "propria") =>
  montarAcesso("a@exemplo.com", [{ ...linha(perfil), tipo, setores }]);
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
  it.each(["estrategista", "consultor"] as const)("%s ainda não abre nenhuma tela do CRM", (p) => {
    expect(CARGOS_EM_PREPARACAO).toContain(p);
    expect(telas(de(p))).toEqual([]);
  });
  it("dois cargos na mesma empresa somam", () => {
    const a = de("trafego", "financeiro");
    expect(a.pode("soe-sales", "financeiro")).toBe(true);
    expect(a.empresas).toHaveLength(1);
  });
  it("todo perfil do banco tem nome e grupo", () => {
    const agrupados = GRUPOS_DE_CARGO.flatMap((g) => g.perfis);
    for (const p of Constants.public.Enums.perfil) expect(ROTULO_PERFIL[p], p).toBeTruthy();
    expect([...agrupados].sort()).toEqual([...Constants.public.Enums.perfil].sort());
  });
  it("sócio e financeiro podem o que o diretor pode, só no grupo", () => {
    for (const p of ["socio", "financeiro"] as const) {
      expect(de(p).pode(E, "admin"), p).toBe(true);
      expect(com(p, [], "cliente").pode(E, "admin"), p).toBe(false);
    }
  });
  it("supervisor pode só os cargos dos setores dele", () => {
    const a = com("supervisor", ["sucesso"]);
    expect(a.pode(E, "cs")).toBe(true);
    for (const p of ["suporte", "treinador", "comercial", "admin", "financeiro"] as const)
      expect(a.pode(E, p), p).toBe(false);
    expect(com("supervisor", ["marketing"]).pode(E, "estrategista")).toBe(false);
    expect(com("supervisor", ["sucesso"], "cliente").pode(E, "cs")).toBe(false);
  });
  it("sem a coluna setores nada quebra", () => {
    const { setores: _, ...antiga } = linha("consultor");
    const a = montarAcesso("a@exemplo.com", [antiga as LinhaAcesso]);
    expect(a.setores(E, "consultor")).toEqual([]);
    expect(a.pode(E, "admin")).toBe(false);
  });
  it("só o diretor do grupo libera a direção e o implantador", () => {
    const outro = "b@exemplo.com";
    for (const quem of ["admin", "socio", "financeiro"] as const) {
      const a = de(quem);
      expect(podeLiberar(a, E, "cs", outro), quem).toBe(true);
      expect(podeLiberar(a, E, "cs", a.email), quem).toBe(false);
      expect(podeLiberar(a, "soe", "cs", outro), quem).toBe(false);
      for (const p of ["admin", "socio", "financeiro"] as const)
        expect(podeLiberar(a, E, p, outro), `${quem} ${p}`).toBe(false);
      expect(podeLiberar(a, null, "gestor_crm", outro), quem).toBe(false);
    }
    for (const p of ["admin", "socio", "financeiro"] as const)
      expect(podeLiberar(de("super"), E, p, outro)).toBe(true);
    expect(podeLiberar(de("super"), null, "gestor_crm", outro)).toBe(true);
    for (const p of ["comercial", "gestor_comercial"] as const)
      expect(podeLiberar(de(p), E, "comercial", outro)).toBe(false);
    expect(podeLiberar(com("supervisor", ["sucesso"]), E, "cs", outro)).toBe(false);
  });
  it("cada cargo novo abre só as telas dele", () => {
    expect(telas(de("cs"))).toEqual(["clientes", "agenda", "tarefas"]);
    expect(telas(com("supervisor", ["sucesso"]))).toEqual(["clientes", "agenda", "tarefas"]);
    for (const p of ["treinador", "social_media", "trafego"] as const)
      expect(telas(de(p)), p).toEqual(["agenda", "tarefas"]);
    expect(telas(de("suporte"))).not.toContain("clientes");
  });
  it("na Via Direta, só os cargos novos e a direção ganham telas do CRM", () => {
    const via = (p: Perfil) =>
      telasDaVia(montarAcesso("a@exemplo.com", [{ ...linha(p), empresa_id: "via-direta" }])).map(
        (t) => t.tela,
      );
    expect(via("cs")).toEqual(["clientes", "agenda", "tarefas"]);
    expect(via("financeiro")).toEqual(["clientes", "agenda", "tarefas"]);
    expect(via("treinador")).toEqual(["agenda", "tarefas"]);
    for (const p of ["comercial", "suporte", "consultor"] as const) expect(via(p), p).toEqual([]);
  });
});
