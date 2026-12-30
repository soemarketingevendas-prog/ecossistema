/** O caminho da conversa do WhatsApp até chegar a uma pessoa. Espelha banco/67-fluxos-de-atendimento.sql. */
export type TipoDePasso = "mensagem" | "pergunta" | "etiqueta" | "etapa" | "ia" | "pessoa";

export interface Opcao {
  texto: string;
  /** O próximo passo. Sem ele, a conversa passa para uma pessoa. */
  vai?: string | null | undefined;
}
export interface Passo {
  id: string;
  tipo: TipoDePasso;
  /** Só mensagem e pergunta. */
  texto?: string | undefined;
  /** Só pergunta: cada opção tem o próprio caminho, e o `vai` da pergunta não é usado. */
  opcoes?: Opcao[] | undefined;
  etiqueta?: string | undefined;
  etapa?: string | undefined;
  vai?: string | null | undefined;
}
export interface Fluxo {
  id: string;
  nome: string;
  /** O primeiro da lista é o começo. */
  passos: Passo[];
}

export const PASSOS: Record<TipoDePasso, string> = {
  mensagem: "Enviar mensagem",
  pergunta: "Perguntar com opções",
  etiqueta: "Colocar etiqueta",
  etapa: "Mudar etapa do funil",
  ia: "Passar para a IA",
  pessoa: "Passar para uma pessoa",
};
export const MAX_PASSOS = 30;
export const MAX_OPCOES = 9;
const CALADOS: TipoDePasso[] = ["etiqueta", "etapa", "pessoa"];

/** Um lugar do desenho: depois de um passo (ou de uma opção dele). Nulo = antes de tudo. */
export type Lugar = { de: string; opcao?: number } | null;

const achar = (passos: Passo[], id?: string | null) => passos.find((p) => p.id === id);
const saidas = (p: Passo) =>
  p.tipo === "pergunta" ? (p.opcoes ?? []).map((o) => o.vai) : p.tipo === "pessoa" ? [] : [p.vai];

const destino = (passos: Passo[], lugar: Lugar) => {
  if (!lugar) return passos[0]?.id ?? null;
  const p = achar(passos, lugar.de);
  return (lugar.opcao === undefined ? p?.vai : p?.opcoes?.[lugar.opcao]?.vai) ?? null;
};

/** Tira o que ninguém alcança mais a partir do começo. */
function podar(passos: Passo[]) {
  const vistos = new Set<string>();
  const fila = [passos[0]?.id];
  while (fila.length) {
    const p = achar(passos, fila.pop());
    if (!p || vistos.has(p.id)) continue;
    vistos.add(p.id);
    fila.push(...saidas(p).map((v) => v ?? undefined));
  }
  return passos.filter((p) => vistos.has(p.id));
}

/** Liga um lugar a outro passo, ou ao fim (nulo). */
export function ligar(passos: Passo[], lugar: NonNullable<Lugar>, vai: string | null) {
  return podar(
    passos.map((p) =>
      p.id !== lugar.de
        ? p
        : lugar.opcao === undefined
          ? { ...p, vai }
          : { ...p, opcoes: p.opcoes?.map((o, i) => (i === lugar.opcao ? { ...o, vai } : o)) },
    ),
  );
}

/** Os passos que cabem num lugar. "Passar para uma pessoa" encerra: só entra onde o caminho acaba. */
export function tiposQueCabem(passos: Passo[], lugar: Lugar): TipoDePasso[] {
  const acaba = destino(passos, lugar) === null;
  // Depois da IA não sai mais mensagem: volta até achar a IA ou uma pergunta.
  let depoisDaIa = false;
  const vistos = new Set<string>();
  let p = lugar?.opcao === undefined ? achar(passos, lugar?.de) : undefined;
  while (p && p.tipo !== "pergunta" && !vistos.has(p.id)) {
    if (p.tipo === "ia") depoisDaIa = true;
    vistos.add(p.id);
    const id = p.id;
    p = passos.find((x) => x.tipo !== "pergunta" && x.vai === id);
  }
  return (Object.keys(PASSOS) as TipoDePasso[]).filter(
    (t) => (t !== "pessoa" || acaba) && (!depoisDaIa || CALADOS.includes(t)),
  );
}

/** Põe um passo novo no lugar; o que vinha depois continua depois dele. */
export function incluir(
  passos: Passo[],
  lugar: Lugar,
  tipo: TipoDePasso,
  id: string = crypto.randomUUID(),
) {
  const vai = destino(passos, lugar);
  const novo: Passo =
    tipo === "pergunta"
      ? { id, tipo, texto: "", opcoes: [{ texto: "", vai }, { texto: "" }] }
      : tipo === "pessoa"
        ? { id, tipo }
        : tipo === "mensagem"
          ? { id, tipo, texto: "", vai }
          : { id, tipo, vai };
  return lugar ? ligar([...passos, novo], lugar, id) : [novo, ...passos];
}

/** Tira o passo e emenda o caminho. Numa pergunta, segue o caminho da primeira opção e os outros somem. */
export function tirar(passos: Passo[], id: string) {
  const alvo = achar(passos, id);
  if (!alvo) return passos;
  const seguinte = saidas(alvo)[0] ?? null;
  const vai = seguinte === id ? null : seguinte;
  const emenda = (v?: string | null) => (v === id ? vai : v);
  const resto = passos
    .filter((p) => p.id !== id)
    .map((p) => ({
      ...p,
      ...(p.vai === id && { vai }),
      ...(p.opcoes && { opcoes: p.opcoes.map((o) => ({ ...o, vai: emenda(o.vai) })) }),
    }));
  // O começo é sempre o primeiro da lista.
  if (passos[0]?.id === id) resto.sort((a, b) => Number(b.id === vai) - Number(a.id === vai));
  return passos[0]?.id === id && !vai ? [] : podar(resto);
}

/** O desenho para a tela: uma fila de passos que se abre em cada pergunta. */
export type Parte =
  | { passo: Passo; numero: number; ramos?: { opcao: Opcao; partes: Parte[] }[] }
  /** O caminho junta com um passo já desenhado, ou volta a ele. */
  | { volta: number };

export function desenhar(passos: Passo[]): Parte[] {
  const numeros = new Map<string, number>();
  const seguir = (id?: string | null): Parte[] => {
    const partes: Parte[] = [];
    let p = achar(passos, id);
    while (p) {
      const ja = numeros.get(p.id);
      if (ja) return [...partes, { volta: ja }];
      const numero = numeros.size + 1;
      numeros.set(p.id, numero);
      if (p.tipo === "pergunta") {
        const ramos = (p.opcoes ?? []).map((opcao) => ({ opcao, partes: seguir(opcao.vai) }));
        return [...partes, { passo: p, numero, ramos }];
      }
      partes.push({ passo: p, numero });
      p = p.tipo === "pessoa" ? undefined : achar(passos, p.vai);
    }
    return partes;
  };
  return seguir(passos[0]?.id);
}

/** Segue cada passo até alguém precisar responder. Nulo quando o caminho serve. */
function caminhoErrado(passos: Passo[]): string | null {
  for (const p of passos) {
    let c: Passo | undefined = p;
    for (let n = 0; c && c.tipo !== "pergunta" && c.tipo !== "pessoa"; n++) {
      if (n > passos.length) return "O fluxo dá voltas sem perguntar nada ao cliente.";
      c = achar(passos, c.vai);
      if (p.tipo === "ia" && c && !CALADOS.includes(c.tipo))
        return "Depois da IA só cabem etiqueta, etapa ou pessoa.";
    }
  }
  return null;
}

/** Se o fim de um caminho pode continuar num passo que já existe. */
export const podeIrPara = (passos: Passo[], lugar: NonNullable<Lugar>, id: string) =>
  caminhoErrado(ligar(passos, lugar, id)) === null;

/** O que falta para salvar, em palavras. Nulo quando pode salvar. As mesmas regras do banco. */
export function faltaNoFluxo({ nome, passos }: Pick<Fluxo, "nome" | "passos">): string | null {
  const letras = nome.trim().length;
  if (letras < 2 || letras > 60) return "Dê um nome ao fluxo.";
  if (!passos.length) return "Coloque ao menos um passo.";
  if (passos.length > MAX_PASSOS) return `O fluxo vai até ${MAX_PASSOS} passos.`;
  for (const p of passos) {
    if (p.tipo === "mensagem" || p.tipo === "pergunta") {
      if (!p.texto?.trim()) return "Escreva o texto de todas as mensagens.";
      if (p.texto.trim().length > 1000) return "Cada mensagem vai até 1000 letras.";
    }
    if (p.tipo === "pergunta") {
      const opcoes = (p.opcoes ?? []).map((o) => o.texto.trim().toLowerCase());
      if (opcoes.length < 2 || opcoes.length > MAX_OPCOES)
        return `Cada pergunta precisa de 2 a ${MAX_OPCOES} opções.`;
      if (opcoes.some((o) => !o || o.length > 60))
        return "Escreva todas as opções, com até 60 letras.";
      if (new Set(opcoes).size < opcoes.length) return "Há opções repetidas na mesma pergunta.";
    }
    if (p.tipo === "etiqueta" && !p.etiqueta) return "Escolha a etiqueta do passo.";
    if (p.tipo === "etapa" && !p.etapa) return "Escolha a etapa do funil.";
  }
  return caminhoErrado(passos);
}

/** Por onde se começa um fluxo novo. */
export const passosIniciais = (): Passo[] => {
  const pergunta = crypto.randomUUID();
  return [
    {
      id: crypto.randomUUID(),
      tipo: "mensagem",
      texto: "Oi, {nome}! Obrigado pelo contato.",
      vai: pergunta,
    },
    {
      id: pergunta,
      tipo: "pergunta",
      texto: "Como posso ajudar?",
      opcoes: [{ texto: "Quero conhecer" }, { texto: "Falar com alguém" }],
    },
  ];
};
