import { describe, expect, it } from "vitest";

import {
  atrasada,
  chaveDoCampo,
  faltaNoChecklist,
  lerReais,
  proximaTarefa,
  soCadastrados,
  somaDosProdutos,
} from "@/modulos/crm/regras/oportunidade";

const agora = new Date("2026-12-27T15:00:00Z");
const tarefa = (id: string, negocio_id: string, vence_em: string | null, feita_em?: string) => ({
  id,
  negocio_id,
  vence_em,
  feita_em: feita_em ?? null,
});

describe("oportunidade", () => {
  it("lê o valor como se escreve no Brasil", () => {
    expect(lerReais("1.500")).toBe(1500);
    expect(lerReais("1.500,50")).toBe(1500.5);
    expect(lerReais("R$ 2.400,00")).toBe(2400);
    expect(lerReais("99,9")).toBe(99.9);
    expect(lerReais("1200.5")).toBe(1200.5);
    expect(lerReais("")).toBe(0);
    expect(lerReais("abc")).toBeNaN();
    expect(lerReais("1.2.3")).toBeNaN();
  });

  it("soma os produtos sem sobra de centavo", () => {
    expect(
      somaDosProdutos([
        { quantidade: 3, preco: 0.1 },
        { quantidade: 2, preco: 397 },
      ]),
    ).toBe(794.3);
    expect(somaDosProdutos([])).toBe(0);
  });

  it("cria a chave do campo como o banco aceita", () => {
    expect(chaveDoCampo("Nº de alunos (média)")).toBe("n_de_alunos_media");
    expect(chaveDoCampo("???")).toBe("");
  });

  it("não devolve ao banco campo apagado nem vazio", () => {
    expect(
      soCadastrados({ cnpj: " 123 ", antigo: "x", site: " " }, [
        { chave: "cnpj" },
        { chave: "site" },
      ]),
    ).toEqual({ cnpj: "123" });
  });

  it("acha a próxima tarefa aberta do card, sem data por último", () => {
    const lista = [
      tarefa("sem", "a", null),
      tarefa("feita", "a", "2026-12-20T10:00:00Z", "2026-12-20T11:00:00Z"),
      tarefa("depois", "a", "2026-12-30T10:00:00Z"),
      tarefa("antes", "a", "2026-12-28T10:00:00Z"),
      tarefa("outro", "b", "2026-12-27T10:00:00Z"),
    ];
    expect(proximaTarefa("a", lista)?.id).toBe("antes");
    expect(proximaTarefa("c", lista)).toBeUndefined();
  });

  it("atrasa por contato ou por tarefa, só com o card aberto", () => {
    const n = { id: "a", situacao: "aberto", proximo_contato: null as string | null };
    const vencida = [tarefa("t", "a", "2026-12-26T10:00:00Z")];
    expect(atrasada(n, [], agora)).toBe(false);
    expect(atrasada({ ...n, proximo_contato: "2026-12-27T14:00:00Z" }, [], agora)).toBe(true);
    expect(atrasada(n, vencida, agora)).toBe(true);
    expect(atrasada({ ...n, situacao: "ganho" }, vencida, agora)).toBe(false);
  });

  it("diz o que falta no checklist", () => {
    const itens = [
      { id: "1", texto: "Contrato" },
      { id: "2", texto: "Dados" },
    ];
    expect(faltaNoChecklist(itens, [{ item_id: "1" }])).toEqual([itens[1]]);
  });
});
