import type { Acesso, Empresa, Perfil, Setor } from "@/lib/acesso";
import { dataSP, instanteSP, somarDias } from "@/lib/formato";
import { porOrdemDoGrupo } from "@/modulos/base/regras/capa";

const DIA = 86_400_000;
const DIAS_PARADO = 5;
const DIAS_SEM_CONTATO = 30;

/** Na ordem em que aparecem na página. */
export const NOME_DEPTO = {
  comercial: "Comercial",
  marketing: "Marketing e tráfego",
  sucesso: "Sucesso do cliente",
  treinamento: "Treinamento",
  financeiro: "Financeiro",
  operacao: "Operação",
  atendimento: "Atendimento",
  implantacao: "Implantação",
} as const;
export type Depto = keyof typeof NOME_DEPTO;
const DEPTOS = Object.keys(NOME_DEPTO) as Depto[];

const DO_DIRETOR = DEPTOS.filter((d) => d !== "implantacao");
const DO_SUPORTE: Depto[] = ["operacao", "atendimento"];
const DO_CARGO: Partial<Record<Perfil, Depto[]>> = {
  super: DEPTOS,
  admin: DO_DIRETOR,
  gestor_comercial: ["comercial", "operacao"],
  comercial: ["comercial"],
  socio: DO_DIRETOR,
  financeiro: ["financeiro"],
  suporte: DO_SUPORTE,
  cs: ["sucesso"],
  social_media: ["marketing"],
  treinador: ["treinamento"],
  trafego: ["marketing"],
  estrategista: ["comercial", "marketing"],
  gestor_crm: DEPTOS,
};

// Operação e Atendimento abrem as mesmas telas. Tecnologia e Design não têm números no Início.
const doSetor = (s: Setor): Depto[] =>
  s === "tecnologia" || s === "design"
    ? []
    : s === "atendimento" || s === "operacao"
      ? DO_SUPORTE
      : [s];

export interface Item {
  titulo: string;
  detalhe: string;
  quando: string;
}
/** valor null = "Ainda não ligado"; itens null = a pessoa vê só o total. */
export interface Numero {
  id: string;
  nome: string;
  valor: string | null;
  nota: string;
  itens: Item[] | null;
}
export interface Barra {
  nome: string;
  total: number;
  texto: string;
}
export interface Lead {
  id: string;
  nome: string;
  criado_em: string;
  situacao: string;
  responsavel: string | null;
  origem: string | null;
  etapa: string;
  ordem: number;
  etapa_desde: string;
  /** Última anotação ou mudança no histórico. */
  ultimo_registro: string | null;
  proximo_contato: string | null;
  empresa: string;
}
export interface Venda {
  negocio_id: string;
  nome: string;
  valor: number;
  em: string;
  empresa: string;
}
export interface Reuniao {
  titulo: string;
  inicio: string;
  responsavel: string;
}
export interface Totais {
  leads: number;
  vendas: number;
  faturamento: number;
  compraram: number;
  parados: number;
  reunioes: number;
  origens: Barra[];
  etapas: Barra[];
}
export interface ClienteNovo {
  id: string;
  nome: string;
  passos: { nome: string; feito: boolean }[];
}

/** O período conta hoje e começa à meia-noite de São Paulo. `antes` abre o período anterior. */
export function periodo(dias: number, agora: Date) {
  const hoje = dataSP(agora);
  const inicio = (atras: number) => instanteSP(somarDias(hoje, 1 - atras), "00:00");
  return { de: inicio(dias), ate: agora, antes: inicio(dias * 2), fimDoDia: inicio(0) };
}

/** Só as empresas do grupo: a equipe de empresa cliente não usa esta página. */
export function deptosNa(empresa: string, a: Acesso): Depto[] {
  if (a.empresas.find((e) => e.id === empresa)?.tipo !== "propria") return [];
  const meus = [
    ...a.perfis(empresa).flatMap((p) => DO_CARGO[p] ?? []),
    ...a.setores(empresa, "supervisor").flatMap(doSetor),
    ...a.setores(empresa, "consultor").flatMap(doSetor),
    ...a.departamentos(empresa).flatMap(doSetor),
  ];
  return DEPTOS.filter((d) => meus.includes(d));
}

/** A ordem da página. O financeiro abre com o departamento dele. */
export function deptosEmOrdem(a: Acesso): Depto[] {
  const tem = (p: Perfil) => a.empresas.some((e) => a.perfis(e.id).includes(p));
  if (!tem("financeiro") || tem("admin") || a.souSuper) return DEPTOS;
  return ["financeiro", ...DEPTOS.filter((d) => d !== "financeiro")];
}

/** O que precisa estar ligado na empresa para o número existir. */
const PRECISA: Partial<Record<Depto, string>> = {
  comercial: "crm",
  marketing: "crm",
  sucesso: "crm",
  treinamento: "crm",
  financeiro: "aulas",
  operacao: "aulas",
  atendimento: "conversas",
};
export const ligada = (depto: Depto, e: Empresa) =>
  !PRECISA[depto] || e.modulos.includes(PRECISA[depto]);

/** Operação só existe onde há aulas: nas outras empresas o departamento nem aparece. */
export function empresasDo(depto: Depto, a: Acesso, escolhida: string | null): Empresa[] {
  return a.empresas
    .filter((e) => (!escolhida || e.id === escolhida) && deptosNa(e.id, a).includes(depto))
    .filter((e) => depto !== "operacao" || ligada(depto, e))
    .sort(porOrdemDoGrupo);
}

/** Empresas do grupo em que a pessoa tem o que abrir. Instrutor e aluno ficam de fora. */
export function atalhosDe(a: Acesso): Empresa[] {
  return a.empresas
    .filter(
      (e) =>
        e.tipo === "propria" && a.perfis(e.id).some((p) => !["instrutor", "aluno"].includes(p)),
    )
    .sort(porOrdemDoGrupo);
}

/** Quem usa a página inicial do grupo. Os outros seguem para a própria empresa. */
export const usaInicio = (a: Acesso) => atalhosDe(a).length > 0;

/**
 * Tráfego, social media, estrategista e consultor recebem contagens. Só quem lê a empresa inteira usa as linhas:
 * com outro cargo junto, a conta por linha sairia menor do que a verdade.
 */
export function soTotais(depto: Depto, empresa: string, a: Acesso): boolean {
  if (a.ve(empresa, "admin", "gestor_comercial")) return false;
  const meus = a.perfis(empresa);
  return (
    meus.includes("estrategista") ||
    // Quem também vende continua com os próprios números no Comercial.
    (a.setores(empresa, "consultor").includes(depto as Setor) &&
      !(depto === "comercial" && meus.includes("comercial"))) ||
    (depto === "marketing" && a.ve(empresa, "trafego", "social_media"))
  );
}

/** O consultor recebe as contagens sem valores. */
export const semDinheiro = (empresa: string, a: Acesso) =>
  a.perfis(empresa).includes("consultor") &&
  !a.ve(empresa, "admin", "gestor_comercial", "estrategista", "comercial");

/** O executivo comercial vê só o que está no nome dele. */
export function soMeu(empresa: string, a: Acesso): boolean {
  return a.ve(empresa, "comercial") && !a.ve(empresa, "admin", "gestor_comercial", "estrategista");
}

export interface ClienteDoCs {
  id: string;
  nome: string;
  primeira_compra: string;
  /** Anotação, tarefa feita, reunião realizada ou, sem nada disso, a compra. */
  ultimo_contato: string;
  empresa: string;
}
export const semContato = (c: ClienteDoCs, agora: Date) =>
  agora.getTime() - new Date(c.ultimo_contato).getTime() >= DIAS_SEM_CONTATO * DIA;

export function parado(l: Lead, agora: Date): boolean {
  if (l.situacao !== "aberto") return false;
  if (l.proximo_contato && new Date(l.proximo_contato) > agora) return false;
  const ultimo = Math.max(
    ...[l.criado_em, l.etapa_desde, l.ultimo_registro ?? l.criado_em].map((d) =>
      new Date(d).getTime(),
    ),
  );
  return agora.getTime() - ultimo >= DIAS_PARADO * DIA;
}

export const noPeriodo = (quando: string, de: Date, ate: Date) => {
  const t = new Date(quando).getTime();
  return t >= de.getTime() && t < ate.getTime();
};

function agrupar(itens: { nome: string; total: number }[]): Barra[] {
  const soma = new Map<string, number>();
  for (const i of itens) soma.set(i.nome, (soma.get(i.nome) ?? 0) + i.total);
  return [...soma].map(([nome, total]) => ({ nome, total, texto: String(total) }));
}
const porTamanho = (b: Barra[]) =>
  [...b].sort((x, y) => y.total - x.total || x.nome.localeCompare(y.nome));

export const origemDe = (l: { origem: string | null }) => l.origem?.trim() || "Sem origem";

export function somar(
  leads: Lead[],
  vendas: Venda[],
  reunioes: Reuniao[],
  de: Date,
  ate: Date,
): Totais {
  const novos = leads.filter((l) => noPeriodo(l.criado_em, de, ate));
  const doPeriodo = vendas.filter((v) => noPeriodo(v.em, de, ate));
  const compradores = new Set(vendas.map((v) => v.negocio_id));
  return {
    leads: novos.length,
    vendas: doPeriodo.length,
    faturamento: doPeriodo.reduce((t, v) => t + v.valor, 0),
    compraram: novos.filter((l) => compradores.has(l.id)).length,
    parados: leads.filter((l) => parado(l, ate)).length,
    reunioes: reunioes.filter((r) => noPeriodo(r.inicio, de, ate)).length,
    origens: porTamanho(agrupar(novos.map((l) => ({ nome: origemDe(l), total: 1 })))),
    etapas: agrupar(
      [...novos].sort((a, b) => a.ordem - b.ordem).map((l) => ({ nome: l.etapa, total: 1 })),
    ),
  };
}

export function juntar(t: Totais[]): Totais {
  const soma = (c: "leads" | "vendas" | "faturamento" | "compraram" | "parados" | "reunioes") =>
    t.reduce((s, x) => s + x[c], 0);
  return {
    leads: soma("leads"),
    vendas: soma("vendas"),
    faturamento: soma("faturamento"),
    compraram: soma("compraram"),
    parados: soma("parados"),
    reunioes: soma("reunioes"),
    origens: porTamanho(agrupar(t.flatMap((x) => x.origens))),
    etapas: agrupar(t.flatMap((x) => x.etapas)),
  };
}

export function comparar(agora: number, antes: number): string {
  if (agora === antes) return "igual ao período anterior";
  if (antes === 0) return "sem comparação com o período anterior";
  const p = Math.round(((agora - antes) / antes) * 100);
  return `${p > 0 ? "+" : ""}${p}% que no período anterior`;
}

export function passosDe(c: {
  modulos: boolean;
  funil: boolean;
  diretor: boolean;
  equipe: boolean;
  whatsapp: boolean;
}): ClienteNovo["passos"] {
  return [
    { nome: "Módulos ligados", feito: c.modulos },
    { nome: "Funil criado", feito: c.funil },
    { nome: "Diretor com acesso", feito: c.diretor },
    { nome: "Setores e equipe", feito: c.equipe },
    { nome: "WhatsApp ligado", feito: c.whatsapp },
  ];
}
