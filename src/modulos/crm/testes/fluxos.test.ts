import { describe, expect, it } from "vitest";

import {
  desenhar,
  faltaNoFluxo,
  incluir,
  ligar,
  passosIniciais,
  podeIrPara,
  tirar,
  tiposQueCabem,
  type Passo,
} from "@/modulos/crm/regras/fluxos";

const PASSOS: Passo[] = [
  { id: "a", tipo: "mensagem", texto: "Oi", vai: "b" },
  {
    id: "b",
    tipo: "pergunta",
    texto: "Como ajudo?",
    opcoes: [{ texto: "Planos", vai: "c" }, { texto: "Cliente", vai: "e" }, { texto: "Alguém" }],
  },
  { id: "c", tipo: "ia", vai: "d" },
  { id: "d", tipo: "etapa", etapa: "x" },
  { id: "e", tipo: "etiqueta", etiqueta: "y", vai: "f" },
  { id: "f", tipo: "pessoa" },
];
const ids = (p: Passo[]) => p.map((x) => x.id);
const falta = (passos: Passo[]) => faltaNoFluxo({ nome: "Ensaio", passos });
const troca = (id: string, muda: Partial<Passo>) =>
  PASSOS.map((p) => (p.id === id ? { ...p, ...muda } : p));

describe("fluxos de atendimento", () => {
  it("diz o que falta, com as regras do banco", () => {
    expect(falta(PASSOS)).toBeNull();
    expect(falta(passosIniciais())).toBeNull();
    expect(faltaNoFluxo({ nome: " ", passos: PASSOS })).toMatch(/nome/);
    expect(falta([])).toMatch(/ao menos um/);
    expect(falta(troca("a", { texto: " " }))).toMatch(/Escreva o texto/);
    expect(falta(troca("b", { opcoes: [{ texto: "Só" }] }))).toMatch(/2 a 9/);
    expect(falta(troca("b", { opcoes: [{ texto: "Sim" }, { texto: "sim " }] }))).toMatch(/repet/);
    expect(falta(troca("e", { etiqueta: undefined }))).toMatch(/etiqueta/);
    expect(falta(troca("a", { vai: "a" }))).toMatch(/voltas/);
    expect(falta(troca("c", { vai: "a" }))).toMatch(/Depois da IA/);
    // Voltar ao menu pode: a pergunta espera o cliente.
    expect(falta(troca("e", { vai: "b" }))).toBeNull();
  });
  it("inclui sem perder o que vinha depois", () => {
    const meio = incluir(PASSOS, { de: "a" }, "mensagem", "n");
    expect(meio.find((p) => p.id === "a")?.vai).toBe("n");
    expect(meio.find((p) => p.id === "n")?.vai).toBe("b");
    expect(incluir(PASSOS, null, "mensagem", "n")[0]).toMatchObject({ id: "n", vai: "a" });
    const opcao = incluir(PASSOS, { de: "b", opcao: 2 }, "pessoa", "n");
    expect(opcao.find((p) => p.id === "b")?.opcoes?.[2]?.vai).toBe("n");
    expect(incluir([], null, "pergunta", "n")).toHaveLength(1);
  });
  it("só oferece o que cabe no lugar", () => {
    expect(tiposQueCabem(PASSOS, { de: "a" })).not.toContain("pessoa");
    expect(tiposQueCabem(PASSOS, { de: "b", opcao: 2 })).toContain("pessoa");
    expect(tiposQueCabem(PASSOS, { de: "d" })).toEqual(["etiqueta", "etapa", "pessoa"]);
  });
  it("só deixa voltar a um passo quando o caminho pergunta algo antes de repetir", () => {
    const mudo: Passo[] = [
      { id: "a", tipo: "mensagem", texto: "Oi", vai: "b" },
      { id: "b", tipo: "etiqueta", etiqueta: "y" },
    ];
    expect(podeIrPara(mudo, { de: "b" }, "a")).toBe(false);
    expect(podeIrPara(PASSOS, { de: "b", opcao: 2 }, "a")).toBe(true);
    expect(podeIrPara(PASSOS, { de: "d" }, "a")).toBe(false);
    expect(podeIrPara(PASSOS, { de: "d" }, "e")).toBe(true);
  });
  it("tira emendando o caminho e leva junto o que ficou solto", () => {
    expect(tirar(PASSOS, "e").find((p) => p.id === "b")?.opcoes?.[1]?.vai).toBe("f");
    expect(ids(tirar(PASSOS, "b"))).toEqual(["a", "c", "d"]);
    expect(ids(tirar(PASSOS, "a"))[0]).toBe("b");
    expect(tirar([PASSOS[5]!], "f")).toEqual([]);
    expect(ids(ligar(PASSOS, { de: "b", opcao: 1 }, null))).toEqual(["a", "b", "c", "d"]);
  });
  it("desenha os ramos e marca onde o caminho volta", () => {
    const [a, b] = desenhar(troca("e", { vai: "b" }));
    expect(a).toMatchObject({ numero: 1 });
    expect(b).toMatchObject({
      numero: 2,
      ramos: [
        { partes: [{ numero: 3 }, { numero: 4 }] },
        { partes: [{ numero: 5 }, { volta: 2 }] },
        { partes: [] },
      ],
    });
  });
});
