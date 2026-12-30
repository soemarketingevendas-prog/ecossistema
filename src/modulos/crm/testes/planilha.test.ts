import { deflateRawSync } from "node:zlib";

import { beforeEach, expect, test, vi } from "vitest";

import { importarContatos } from "@/modulos/crm/dados/importacao";
import {
  adivinharColunas,
  lerCsv,
  lerPlanilha,
  montarLinhas,
  type LinhaParaImportar,
} from "@/modulos/crm/regras/planilha";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/modulos/crm/dados/empresa", () => ({ banco: { rpc } }));
beforeEach(() => {
  rpc.mockReset();
});

const arquivo = (b: Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : b;
  return { size: bytes.length, arrayBuffer: async () => bytes.slice().buffer } as unknown as File;
};

/** Um .xlsx de verdade, só com o que a leitura usa. */
function xlsx(arquivos: Record<string, string>) {
  const partes: Buffer[] = [];
  const indice: Buffer[] = [];
  let onde = 0;
  for (const [nome, xml] of Object.entries(arquivos)) {
    const n = Buffer.from(nome);
    const cru = Buffer.from(xml);
    const d = deflateRawSync(cru);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(d.length, 20);
    c.writeUInt32LE(cru.length, 24);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(onde, 42);
    partes.push(local, n, d);
    indice.push(c, n);
    onde += 30 + n.length + d.length;
  }
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(Object.keys(arquivos).length, 10);
  fim.writeUInt32LE(onde, 16);
  return new Uint8Array(Buffer.concat([...partes, ...indice, fim]));
}

test("CSV: separador, aspas, quebra dentro da célula e acento do Excel", async () => {
  expect(lerCsv('\uFEFFNome;Obs\r\n"Silva; Ana";"disse ""oi""\nontem"\r\nBia;\r\n')).toEqual([
    ["Nome", "Obs"],
    ["Silva; Ana", 'disse "oi"\nontem'],
    ["Bia", ""],
  ]);
  expect(lerCsv("Nome,Fone\nAna,1")).toEqual([
    ["Nome", "Fone"],
    ["Ana", "1"],
  ]);
  const doWindows = Uint8Array.from("Nome;Cidade\nJo\u00e3o;Goi\u00e2nia", (c) => c.charCodeAt(0));
  expect((await lerPlanilha(arquivo(doWindows)))[1]).toEqual(["João", "Goiânia"]);
});

test("Excel: a primeira aba, texto comum, telefone como número, célula pulada e linha vazia", async () => {
  const b = xlsx({
    "xl/workbook.xml":
      '<workbook xmlns:r="urn:r"><sheets><sheet name="Leads" r:id="rId7"/><sheet name="B" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet2.xml"/><Relationship Id="rId7" Target="/xl/worksheets/sheet1.xml"/></Relationships>',
    "xl/sharedStrings.xml":
      "<sst><si><t>Nome</t></si><si><r><t>Celu</t></r><r><t>lar</t></r></si><si><t>João</t></si></sst>",
    "xl/worksheets/sheet1.xml":
      '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3" t="s"><v>2</v></c><c r="C3"><v>6.2999990001E10</v></c></row></sheetData></worksheet>',
  });
  const tabela = await lerPlanilha(arquivo(b));
  expect(tabela).toEqual([["Nome", "", "Celular"], [], ["João", "", "62999990001"]]);
  expect(montarLinhas(tabela, adivinharColunas(tabela[0]!), "Evento")).toMatchObject([
    { linha: 3, nome: "João", telefone: "62999990001", origem: "Evento", etapa: null },
  ]);
});

test("arquivo que não serve explica o que fazer", async () => {
  await expect(lerPlanilha(arquivo("Nome;Fone\n"))).rejects.toThrow("pelo menos um contato");
  await expect(lerPlanilha(arquivo(Uint8Array.of(0xd0, 0xcf, 1)))).rejects.toThrow("Excel antigo");
  await expect(lerPlanilha(arquivo(Uint8Array.of(0x50, 0x4b, 1)))).rejects.toThrow(
    "Não consegui abrir",
  );
  await expect(lerPlanilha(arquivo("Nome\n" + "Ana\n".repeat(5001)))).rejects.toThrow("5.000");
});

test("adivinha as colunas pelo título, cada campo uma vez", () => {
  expect(
    adivinharColunas(["Nome completo", "Celular", "Telefone 2", "E-mail", "Situação", "CPF"]),
  ).toEqual(["nome", "telefone", "", "email", "etapa", ""]);
});

const linha = (n: number, extra: Partial<LinhaParaImportar> = {}): LinhaParaImportar => ({
  linha: n,
  nome: `P${n}`,
  telefone: `6299${String(n).padStart(7, "0")}`,
  email: null,
  cidade: null,
  bairro: null,
  origem: "Site",
  observacao: null,
  etapa: null,
  ...extra,
});
const destino = { empresa: "soe", funil: null, responsavel: null };

test("importa em lotes, junta as repetidas e aponta a linha certa do erro", async () => {
  rpc.mockImplementation(async (_n: string, p: { p_linhas: LinhaParaImportar[] }) => ({
    data: p.p_linhas.map((l) =>
      l.linha === 602 ? { situacao: "erro", motivo: "Sem nome" } : { situacao: "novo" },
    ),
    error: null,
  }));
  const linhas = Array.from({ length: 700 }, (_, i) => linha(i + 2));
  const r = await importarContatos([...linhas, linha(5)], destino, false);
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rpc.mock.calls[0]![1]).toMatchObject({ p_gravar: false });
  expect(r).toEqual({
    novos: 699,
    existem: 0,
    juntadas: 1,
    erros: [{ linha: 602, nome: "P602", motivo: "Sem nome" }],
    parou: null,
  });
});

test("se parar no meio, conta o que já entrou", async () => {
  rpc
    .mockResolvedValueOnce({ data: Array(500).fill({ situacao: "novo" }), error: null })
    .mockResolvedValueOnce({ data: null, error: { message: "caiu" } });
  const r = await importarContatos(
    Array.from({ length: 700 }, (_, i) => linha(i + 2)),
    destino,
    true,
  );
  expect(r).toMatchObject({ novos: 500, parou: { message: "caiu" } });
});
