import { describe, expect, it } from "vitest";

import { Constants } from "@/integrations/supabase/types";
import {
  CARGOS_EM_PREPARACAO,
  GRUPOS_DE_CARGO,
  montarAcesso,
  podeLiberar,
  type Acesso,
  type Departamentos,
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
  it("sócio pode o que o diretor pode, só no grupo; financeiro, só o financeiro", () => {
    expect(de("socio").pode(E, "admin")).toBe(true);
    expect(com("socio", [], "cliente").pode(E, "admin")).toBe(false);
    expect(de("financeiro").pode(E, "financeiro")).toBe(true);
    expect(de("financeiro").ve(E, "admin")).toBe(false);
  });
  it("implantador mexe em tudo no grupo, libera acesso sem dirigir, e não entra no cliente", () => {
    const a = de("gestor_crm");
    for (const p of ["admin", "financeiro", "comercial"] as const)
      expect(a.pode(E, p), p).toBe(true);
    expect(a.dirige(E)).toBe(false);
    expect(podeLiberar(a, E, "comercial", "outro@exemplo.com")).toBe(true);
    expect(podeLiberar(a, E, "comercial", a.email)).toBe(false);
    for (const p of ["super", "gestor_crm", "admin", "socio", "financeiro"] as const)
      expect(podeLiberar(a, E, p, "outro@exemplo.com"), p).toBe(false);
    expect(com("gestor_crm", [], "cliente").libera(E)).toBe(false);
    expect(com("gestor_crm", [], "cliente").ve(E, "admin", "comercial")).toBe(false);
  });
  it("quem recebeu o poder libera só na empresa dele, sem financeiro nem o próprio poder", () => {
    const a = montarAcesso("a@exemplo.com", [
      { ...linha("comercial"), departamentos: { acessos: "mexer" } },
    ]);
    const outro = "b@exemplo.com";
    expect(a.dirige(E)).toBe(false);
    expect(a.departamentos(E)).toEqual([]);
    expect(podeLiberar(a, E, "cs", outro, { marketing: "ver" })).toBe(true);
    expect(podeLiberar(a, "soe", "cs", outro)).toBe(false);
    expect(podeLiberar(a, E, "cs", outro, { financeiro: "ver" })).toBe(false);
    expect(podeLiberar(a, E, "cs", outro, { acessos: "mexer" })).toBe(false);
  });
  it("departamento liberado: só ver não mexe, e nenhum dos dois dirige", () => {
    const liberado = (departamentos: Departamentos, tipo = "propria") =>
      montarAcesso("a@exemplo.com", [{ ...linha("treinador"), tipo, departamentos }]);
    const v = liberado({ financeiro: "ver" });
    expect(v.ve(E, "financeiro")).toBe(true);
    expect(v.pode(E, "financeiro")).toBe(false);
    expect(v.pode(E, "treinador")).toBe(true);
    const m = liberado({ financeiro: "mexer" });
    expect(m.pode(E, "financeiro")).toBe(true);
    expect(m.ve(E, "admin", "comercial")).toBe(false);
    expect(m.dirige(E)).toBe(false);
    expect(liberado({ financeiro: "mexer" }, "cliente").ve(E, "financeiro")).toBe(false);
  });
  it("cargo criado: a equipe vende só a carteira dela, e o gestor vê o time", () => {
    const criado = (nivel: string, area: Setor, departamentos: Departamentos) =>
      montarAcesso("a@exemplo.com", [
        { ...linha("personalizado"), cargo: "Pré-vendas", nivel, area, departamentos },
      ]);
    const equipe = criado("equipe", "comercial", { comercial: "mexer" });
    expect(equipe.pode(E, "comercial")).toBe(true);
    expect(equipe.ve(E, "gestor_comercial")).toBe(false);
    expect(equipe.coordena(E)).toEqual([]);
    expect(equipe.cargos(E)).toEqual(["Pré-vendas"]);
    const gestor = criado("gestor", "comercial", { comercial: "mexer" });
    expect(gestor.pode(E, "gestor_comercial")).toBe(true);
    expect(gestor.coordena(E)).toEqual(["comercial"]);
    // Fora da própria área, o departamento abre inteiro.
    const designer = criado("equipe", "marketing", { marketing: "mexer", comercial: "ver" });
    expect(designer.ve(E, "gestor_comercial")).toBe(true);
    expect(designer.pode(E, "comercial")).toBe(false);
    expect(telas(designer)).toContain("pipeline");
  });
  it("coordenador de tecnologia abre só a própria agenda", () => {
    expect(telas(com("supervisor", ["tecnologia"]))).toEqual(["clientes", "agenda", "tarefas"]);
  });
  it("design não abre tráfego nem captação; só financeiro não abre conversas no grupo", () => {
    const designer = montarAcesso("a@exemplo.com", [
      { ...linha("personalizado"), departamentos: { design: "mexer" } },
    ]);
    expect(telas(designer)).toEqual(["clientes", "agenda", "tarefas"]);
    const fin = (tipo: string, ...mais: Perfil[]) =>
      telasDa(
        E,
        montarAcesso(
          "a@exemplo.com",
          (["financeiro", ...mais] as Perfil[]).map((p) => ({ ...linha(p), tipo })),
        ),
      ).map((t) => t.tela);
    expect(fin("propria")).toEqual(["contatos", "tarefas"]);
    expect(fin("cliente")).toContain("inbox");
    expect(fin("propria", "comercial")).toContain("inbox");
  });
  it("módulos sensíveis: no grupo, só o Diretor do grupo e o Implantador; no cliente, a direção dele", () => {
    const sensiveis = (p: Perfil, tipo = "propria") =>
      telasDa(E, montarAcesso("a@exemplo.com", [{ ...linha(p), tipo }]))
        .map((t) => t.tela)
        .filter((t) => ["automacoes", "fluxos", "conexoes"].includes(t));
    for (const p of ["super", "gestor_crm"] as const)
      expect(sensiveis(p), p).toEqual(["automacoes", "fluxos", "conexoes"]);
    for (const p of ["admin", "socio", "gestor_comercial", "comercial"] as const)
      expect(sensiveis(p), p).toEqual([]);
    expect(sensiveis("admin", "cliente")).toEqual(["automacoes", "fluxos", "conexoes"]);
    expect(sensiveis("gestor_comercial", "cliente")).toEqual(["automacoes", "fluxos"]);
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
    for (const quem of ["admin", "socio"] as const) {
      const a = de(quem);
      expect(podeLiberar(a, E, "cs", outro), quem).toBe(true);
      expect(podeLiberar(a, E, "cs", a.email), quem).toBe(false);
      expect(podeLiberar(a, "soe", "cs", outro), quem).toBe(false);
      for (const p of ["admin", "socio"] as const)
        expect(podeLiberar(a, E, p, outro), `${quem} ${p}`).toBe(false);
      // O diretor designa quem vê o financeiro.
      expect(podeLiberar(a, E, "financeiro", outro), quem).toBe(true);
      expect(podeLiberar(a, null, "gestor_crm", outro), quem).toBe(false);
    }
    for (const p of ["admin", "socio", "financeiro"] as const)
      expect(podeLiberar(de("super"), E, p, outro)).toBe(true);
    expect(podeLiberar(de("super"), null, "gestor_crm", outro)).toBe(true);
    for (const p of ["comercial", "gestor_comercial", "financeiro"] as const)
      expect(podeLiberar(de(p), E, "comercial", outro)).toBe(false);
    expect(podeLiberar(com("supervisor", ["sucesso"]), E, "cs", outro)).toBe(false);
  });
  it("cada cargo novo abre só as telas dele", () => {
    expect(telas(de("cs"))).toEqual(["inbox", "clientes", "agenda", "tarefas"]);
    expect(telas(com("supervisor", ["sucesso"]))).toEqual([
      "inbox",
      "clientes",
      "agenda",
      "tarefas",
    ]);
    expect(telas(de("trafego"))).toEqual(["captacao", "trafego", "clientes", "agenda", "tarefas"]);
    for (const p of ["treinador", "social_media"] as const)
      expect(telas(de(p)), p).toEqual(["clientes", "agenda", "tarefas"]);
    // Quem vende acompanha os clientes que fechou.
    expect(telas(de("comercial"))).toContain("clientes");
    expect(telas(de("suporte"))).not.toContain("clientes");
  });
  it("a Via Direta tem o menu das outras empresas, menos o Pipeline", () => {
    const via = (p: Perfil) =>
      telasDaVia(montarAcesso("a@exemplo.com", [{ ...linha(p), empresa_id: "via-direta" }])).map(
        (t) => t.tela,
      );
    expect(via("super")).toEqual(telas(de("super")).filter((t) => t !== "pipeline"));
    expect(via("cs")).toEqual(["inbox", "clientes", "agenda", "tarefas"]);
    expect(via("treinador")).toEqual(["agenda", "tarefas"]);
    expect(via("comercial")).toEqual(["inbox", "ligacoes", "contatos", "agenda", "tarefas"]);
    for (const p of ["consultor", "instrutor", "aluno"] as const) expect(via(p), p).toEqual([]);
  });
});
