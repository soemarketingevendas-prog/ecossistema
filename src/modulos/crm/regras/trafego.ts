import { somarDias } from "@/lib/formato";

export interface Numeros {
  visitas: number;
  cliques: number;
  leads: number;
  abertas: number;
  vendas: number;
  valor: number;
  investimento: number;
}
/** Os números por campanha de anúncio e anúncio, quando a plataforma manda esses nomes. */
export interface Anuncio extends Pick<Numeros, "leads" | "abertas" | "vendas" | "valor"> {
  grupo: string;
  anuncio: string;
}
export interface Linha extends Numeros {
  campanha_id: string;
  canal: string;
  anuncios: Anuncio[];
}
export interface Investimento {
  campanha_id: string;
  canal: string;
  /** Primeiro dia do mês. */
  mes: string;
  valor: number;
}
/** O que o banco devolve. Só números: nenhum dado de lead. */
export interface Trafego {
  campanhas: { id: string; nome: string; ativa: boolean }[];
  linhas: Linha[];
  investimentos: Investimento[];
}

export const ORIGENS = ["Meta", "Google", "TikTok", "Site"];

export const PERIODOS = [
  { v: "mes", l: "Este mês" },
  { v: "passado", l: "Mês passado" },
  { v: "7", l: "Últimos 7 dias" },
  { v: "30", l: "Últimos 30 dias" },
  { v: "datas", l: "Escolher datas" },
];

/** `hoje` em aaaa-mm-dd. "datas" não passa por aqui: a pessoa escolhe. */
export function periodoDe(chave: string, hoje: string): { de: string; ate: string } {
  const dia1 = `${hoje.slice(0, 8)}01`;
  if (chave === "passado") {
    const ate = somarDias(dia1, -1);
    return { de: `${ate.slice(0, 8)}01`, ate };
  }
  if (chave === "7" || chave === "30") return { de: somarDias(hoje, 1 - Number(chave)), ate: hoje };
  return { de: dia1, ate: hoje };
}

const ZERO: Numeros = {
  visitas: 0,
  cliques: 0,
  leads: 0,
  abertas: 0,
  vendas: 0,
  valor: 0,
  investimento: 0,
};
export const somar = (linhas: Numeros[]): Numeros =>
  linhas.reduce<Numeros>(
    (t, l) => ({
      visitas: t.visitas + l.visitas,
      cliques: t.cliques + l.cliques,
      leads: t.leads + l.leads,
      abertas: t.abertas + l.abertas,
      vendas: t.vendas + l.vendas,
      valor: t.valor + l.valor,
      investimento: t.investimento + l.investimento,
    }),
    ZERO,
  );

/** Nulo: sem investimento digitado, ou sem lead ou venda para dividir. */
export function contas(n: Numeros) {
  const tem = n.investimento > 0;
  return {
    porLead: tem && n.leads > 0 ? n.investimento / n.leads : null,
    porVenda: tem && n.vendas > 0 ? n.investimento / n.vendas : null,
    retorno: tem ? n.valor / n.investimento : null,
  };
}

/** "1.234,56", "1234.56" ou "300". Nulo: não é um valor. */
export function lerReais(texto: string): number | null {
  const t = texto.replace(/[R$\s]/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(t)) return null;
  return Number(t.includes(",") ? t.replaceAll(".", "").replace(",", ".") : t);
}
