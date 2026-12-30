import type { ContatoDaPlanilha } from "@/modules/crm-rota/adaptadores/planilha";

/** Uma linha pronta para o banco conferir. `linha` é o número dela na planilha, para a pessoa achar o erro. */
export type LinhaParaImportar = ContatoDaPlanilha & { linha: number };
export type CampoDaPlanilha = keyof ContatoDaPlanilha;

export const PLANILHA_MAXIMA = 5_000_000;
export const LINHAS_MAXIMAS = 5000;

export const CAMPOS: { v: CampoDaPlanilha; l: string; nomes: string[] }[] = [
  { v: "nome", l: "Nome", nomes: ["nome completo", "contato", "cliente", "aluno", "name"] },
  {
    v: "telefone",
    l: "Telefone",
    nomes: ["whatsapp", "celular", "fone", "tel", "numero", "phone", "mobile"],
  },
  { v: "email", l: "E-mail", nomes: ["email", "mail"] },
  { v: "cidade", l: "Cidade", nomes: ["municipio", "city"] },
  { v: "bairro", l: "Bairro", nomes: [] },
  { v: "origem", l: "Origem", nomes: ["canal", "fonte", "como conheceu", "source"] },
  { v: "observacao", l: "Observação", nomes: ["observacoes", "obs", "nota", "notas", "anotacoes"] },
  { v: "etapa", l: "Etapa do funil", nomes: ["etapa", "situacao", "status", "fase", "stage"] },
];

const simples = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** O palpite para cada coluna, pelo título. Cada campo é usado uma vez; o que não casar fica vazio. */
export function adivinharColunas(titulos: string[]): (CampoDaPlanilha | "")[] {
  const saida: (CampoDaPlanilha | "")[] = titulos.map(() => "");
  // Primeiro o nome exato; depois, o título que começa igual ("Telefone 1", "Nome do lead").
  for (const casa of [
    (t: string, n: string) => t === n,
    (t: string, n: string) => t.startsWith(`${n} `),
  ])
    for (const c of CAMPOS) {
      if (saida.includes(c.v)) continue;
      const nomes = [simples(c.l), ...c.nomes];
      const i = titulos.findIndex((t, j) => !saida[j] && nomes.some((n) => casa(simples(t), n)));
      if (i >= 0) saida[i] = c.v;
    }
  return saida;
}

/** A primeira linha é o título. Linha toda vazia sai. Duas colunas no mesmo campo: vale a primeira preenchida. */
export function montarLinhas(
  tabela: string[][],
  colunas: (CampoDaPlanilha | "")[],
  origemPadrao: string,
): LinhaParaImportar[] {
  return tabela.slice(1).flatMap((celulas, i) => {
    if (!celulas.some((c) => c.trim())) return [];
    const l: LinhaParaImportar = {
      linha: i + 2,
      nome: "",
      telefone: null,
      email: null,
      cidade: null,
      bairro: null,
      origem: null,
      observacao: null,
      etapa: null,
    };
    colunas.forEach((c, j) => {
      const v = celulas[j]?.trim();
      if (c && v && !l[c]) l[c] = v;
    });
    l.origem ??= origemPadrao;
    return [l];
  });
}

export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, "");
  // O Excel em português separa por ponto e vírgula. Vale o separador que mais aparece no título.
  const titulo = t.split(/\r?\n/, 1)[0] ?? "";
  const vezes = (s: string) => titulo.split(s).length;
  const separador = [";", ",", "\t"].reduce((a, b) => (vezes(b) > vezes(a) ? b : a));
  const linhas: string[][] = [];
  let linha: string[] = [];
  let celula = "";
  let aspas = false;
  const fecharLinha = () => {
    linhas.push([...linha, celula]);
    linha = [];
    celula = "";
  };
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (aspas) {
      if (c !== '"') celula += c;
      else if (t[i + 1] === '"') {
        celula += '"';
        i++;
      } else aspas = false;
    } else if (c === '"' && !celula) aspas = true;
    else if (c === separador) {
      linha.push(celula);
      celula = "";
    } else if (c === "\n") fecharLinha();
    else if (c !== "\r") celula += c;
  }
  if (celula || linha.length) fecharLinha();
  return linhas;
}

/** Abre um arquivo de dentro do .xlsx, que é um zip. null: não existe. */
async function doZip(b: Uint8Array, nome: string): Promise<Document | null> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let fim = b.length - 22;
  while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error("zip");
  let p = v.getUint32(fim + 16, true);
  for (let n = v.getUint16(fim + 10, true); n > 0; n--) {
    const tamanho = v.getUint16(p + 28, true);
    const este = new TextDecoder().decode(b.subarray(p + 46, p + 46 + tamanho));
    if (este === nome) {
      const local = v.getUint32(p + 42, true);
      const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const dados = b.slice(inicio, inicio + v.getUint32(p + 20, true));
      let xml: string;
      if (v.getUint16(p + 10, true) === 0) xml = new TextDecoder().decode(dados);
      else {
        const abrir = new DecompressionStream("deflate-raw");
        const escrita = abrir.writable.getWriter();
        // Se o arquivo estiver estragado, o erro aparece na leitura logo abaixo.
        void escrita.write(dados).catch(() => {});
        void escrita.close().catch(() => {});
        xml = await new Response(abrir.readable).text();
      }
      return new DOMParser().parseFromString(xml, "application/xml");
    }
    p += 46 + tamanho + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return null;
}
const todos = (d: Document | Element | null, nome: string) => [
  ...(d?.getElementsByTagNameNS("*", nome) ?? []),
];

/**
 * A primeira aba do Excel, como texto.
 * shortcut: data vem como o número interno do Excel; nenhum campo de contato é data. Se um dia for, ler os estilos.
 */
export async function lerXlsx(b: Uint8Array): Promise<string[][]> {
  const [livro, ligacoes, textos] = await Promise.all([
    doZip(b, "xl/workbook.xml"),
    doZip(b, "xl/_rels/workbook.xml.rels"),
    doZip(b, "xl/sharedStrings.xml"),
  ]);
  const aba = todos(livro, "sheet")[0];
  const id = [...(aba?.attributes ?? [])].find((a) => a.localName === "id" && a.prefix)?.value;
  const alvo = todos(ligacoes, "Relationship")
    .find((r) => r.getAttribute("Id") === id)
    ?.getAttribute("Target");
  const folha = alvo && (await doZip(b, alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`));
  if (!folha) throw new Error("aba");
  const texto = (e: Element) =>
    todos(e, "t")
      .filter((t) => t.parentElement?.localName !== "rPh")
      .map((t) => t.textContent)
      .join("");
  const comuns = todos(textos, "si").map(texto);
  const linhas: string[][] = [];
  for (const r of todos(folha, "row")) {
    const linha: string[] = [];
    for (const c of todos(r, "c")) {
      const letras = /^[A-Z]+/.exec(c.getAttribute("r") ?? "")?.[0];
      const coluna = letras
        ? [...letras].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1
        : linha.length;
      const tipo = c.getAttribute("t") ?? "n";
      const valor = todos(c, "v")[0]?.textContent ?? "";
      while (linha.length < coluna) linha.push("");
      linha[coluna] =
        tipo === "s"
          ? (comuns[Number(valor)] ?? "")
          : tipo === "inlineStr"
            ? texto(c)
            : tipo === "n" && valor
              ? // Telefone digitado como número pode vir em notação científica.
                String(Number(valor))
              : tipo === "e"
                ? ""
                : valor;
    }
    // Linha vazia não vem no arquivo: sem isto, o número da linha com erro sairia trocado.
    const numero = Number(r.getAttribute("r")) || linhas.length + 1;
    while (linhas.length < numero - 1 && linhas.length <= LINHAS_MAXIMAS) linhas.push([]);
    linhas.push(linha);
  }
  return linhas;
}

/** Lê o arquivo escolhido. O erro já vem na frase que a pessoa vai ler. */
export async function lerPlanilha(arquivo: File): Promise<string[][]> {
  if (arquivo.size > PLANILHA_MAXIMA) throw new Error("O arquivo passa de 5 MB. Divida em partes.");
  const b = new Uint8Array(await arquivo.arrayBuffer());
  let tabela: string[][];
  if (b[0] === 0x50 && b[1] === 0x4b) {
    tabela = await lerXlsx(b).catch(() => {
      throw new Error("Não consegui abrir este Excel. Salve de novo como .xlsx ou .csv.");
    });
  } else if (b[0] === 0xd0 && b[1] === 0xcf) {
    throw new Error("Este é o Excel antigo (.xls) ou tem senha. Salve como .xlsx sem senha.");
  } else {
    let texto: string;
    try {
      texto = new TextDecoder("utf-8", { fatal: true }).decode(b);
    } catch {
      // O "CSV" do Excel no Windows não é UTF-8: sem isto, "João" viraria "Jo?o".
      texto = new TextDecoder("windows-1252").decode(b);
    }
    tabela = lerCsv(texto);
  }
  const cheias = tabela.slice(1).filter((l) => l.some((c) => c?.trim())).length;
  if (!tabela[0]?.some((c) => c.trim()) || cheias === 0)
    throw new Error("A planilha precisa ter os títulos na primeira linha e pelo menos um contato.");
  if (cheias > LINHAS_MAXIMAS)
    throw new Error("A planilha passa de 5.000 contatos. Divida em partes.");
  return tabela;
}
