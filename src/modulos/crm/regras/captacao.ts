export interface Pergunta {
  /** "email", "cidade" ou o id de um campo da ficha. */
  campo: string;
  nome: string;
  tipo: "texto" | "numero" | "data" | "sim_nao" | "lista" | "email";
  opcoes: string[] | null;
  obrigatoria: boolean;
}
/** O que o banco entrega a quem abre o link, sem login. */
export interface Formulario {
  empresa: string;
  marca: string;
  cliente: boolean;
  cor: string | null;
  logo: string | null;
  oferta: string;
  agradecimento: string;
  whatsapp: string | null;
  texto: string;
  politica: string;
  ofertas: string;
  /** Muda quando o texto da autorização muda. */
  versao: string;
  perguntas: Pergunta[];
}
export interface PerguntaEscolhida {
  campo: string;
  obrigatoria: boolean;
}
export interface Campanha {
  id: string;
  codigo: string;
  nome: string;
  oferta: string;
  funil_id: string | null;
  etapa_id: string | null;
  produto_id: string | null;
  responsavel: string | null;
  etiquetas: string[];
  perguntas: PerguntaEscolhida[];
  agradecimento: string;
  whatsapp: string | null;
  ativa: boolean;
  leads: number;
  vendas: number;
}
interface Item {
  id: string;
  nome: string;
}
export interface Lgpd {
  texto: string;
  politica: string;
  ofertas: string;
}
export interface Captacao {
  campanhas: Campanha[];
  lgpd: Lgpd | null;
  marca: string;
  funis: (Item & { etapas: Item[] })[];
  produtos: Item[];
  etiquetas: Item[];
  campos: (Item & Pick<Pergunta, "tipo" | "opcoes">)[];
  pessoas: string[];
}
/** Um envio guardado na ficha do contato. */
export interface Envio {
  id: string;
  campanha: string;
  gerou_card: boolean;
  nome: string;
  telefone: string;
  respostas: { pergunta: string; resposta: string }[];
  canal: string;
  origem: Record<string, string>;
  aceite: string;
  politica: string;
  ofertas: string | null;
  criado_em: string;
}

export const DOS_CONTATOS: Omit<Pergunta, "obrigatoria">[] = [
  { campo: "email", nome: "E-mail", tipo: "email", opcoes: null },
  { campo: "cidade", nome: "Cidade", tipo: "texto", opcoes: null },
];
export const perguntasPossiveis = (campos: Captacao["campos"]) => [
  ...DOS_CONTATOS,
  ...campos.map(({ id, ...c }) => ({ ...c, campo: id })),
];

/** As escolhidas, na ordem. Campo que a empresa apagou some do formulário. */
export const perguntasDe = (
  escolhidas: PerguntaEscolhida[],
  campos: Captacao["campos"],
): Pergunta[] =>
  escolhidas.flatMap((p) => {
    const c = perguntasPossiveis(campos).find((x) => x.campo === p.campo);
    return c ? [{ ...c, obrigatoria: p.obrigatoria }] : [];
  });

/** Sugestões. A pessoa pode escrever outra. */
export const ORIGENS = [
  "Indicação",
  "Instagram",
  "Facebook",
  "Google",
  "WhatsApp",
  "Site",
  "Evento",
  "Prospecção",
];

const DO_ANUNCIO = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "ttclid",
];

/** O endereço sem o que vem depois de "?" ou "#": pode ter dado pessoal. */
const limpo = (url: string) => url.split(/[?#]/)[0] ?? "";

/** De onde a pessoa veio. No formulário colado num site, quem conta é o formulario.js, pelo endereço. */
export function origemDe(aqui: string, veioDe: string): Record<string, string> {
  const url = new URL(aqui);
  const q = url.searchParams;
  const colado = q.get("pagina");
  const referencia = colado
    ? q.get("referencia")
    : veioDe && new URL(veioDe).host !== url.host
      ? veioDe
      : null;
  const tudo: [string, string | null][] = [
    ...DO_ANUNCIO.map((k): [string, string | null] => [k, q.get(k)]),
    ["pagina", limpo(colado ?? aqui)],
    ["referencia", referencia && limpo(referencia)],
  ];
  return Object.fromEntries(tudo.filter((x): x is [string, string] => !!x[1]));
}

export const linkDe = (site: string, codigo: string) => `${site}/f/${codigo}`;
export const codigoParaColar = (site: string, codigo: string) =>
  `<script src="${site}/formulario.js" data-formulario="${codigo}"></script>`;

/** Troca o item de lugar com o vizinho. Fora da lista, nada muda. */
export function mover<T>(lista: T[], de: number, passo: 1 | -1): T[] {
  const para = de + passo;
  const [a, b] = [lista[de], lista[para]];
  if (a === undefined || b === undefined) return lista;
  return lista.map((x, i) => (i === de ? b : i === para ? a : x));
}

const NOMES: Record<string, string> = {
  utm_source: "Fonte",
  utm_medium: "Meio",
  utm_campaign: "Campanha do anúncio",
  utm_content: "Anúncio",
  utm_term: "Termo",
  pagina: "Página",
  referencia: "Site de onde veio",
  aparelho: "Aparelho",
};
/** Os códigos de clique ficam só no banco: não dizem nada a quem lê. */
export const detalhesDaOrigem = (origem: Record<string, string>) =>
  Object.entries(NOMES).flatMap(([k, nome]) => (origem[k] ? [{ nome, valor: origem[k] }] : []));
