import type { Acesso, Perfil } from "@/lib/acesso";
import { lerReais } from "@/modulos/crm/regras/oportunidade";

/** Quem administra os CRMs de todos. No banco é a marca com gerencia_crm. */
export const GESTORA = "soe-sales";

export interface Licenca {
  plano_id: string;
  usuarios_extra: number;
  canais_extra: number;
  primeiro_vencimento: string;
  teste_ate: string | null;
  contato: string | null;
  documento: string | null;
  telefone: string | null;
  email: string | null;
  /** Os três só vêm para quem vê valores. */
  mensalidade?: number;
  adicionais?: number;
  setup?: number;
}
export interface Crm {
  id: string;
  nome: string;
  tipo: "propria" | "cliente";
  ativa: boolean;
  marca: string;
  marca_nome: string;
  modulos: string[];
  usuarios: number;
  canais: number;
  atrasado: boolean;
  licenca: Licenca | null;
}
export interface Plano {
  id: string;
  nome: string;
  max_usuarios: number | null;
  max_canais: number | null;
  /** Por mês. Vazio é sem limite. */
  max_mensagens?: number | null;
  max_tokens_ia?: number | null;
  modulos: string[];
  ativo: boolean;
  mensalidade?: number;
  setup?: number;
}
export interface Modulo {
  id: string;
  nome: string;
  descricao: string | null;
  pronto: boolean;
}
export interface PainelCrms {
  crms: Crm[];
  planos: Plano[];
  padroes: { id: string; marca: string; marca_nome: string }[];
  modulos: Modulo[];
}
export interface Cobranca {
  id: string;
  empresa_id: string;
  descricao: string;
  valor: number;
  vence_em: string;
  paga_em: string | null;
  forma: string | null;
  cancelada_em: string | null;
  motivo: string | null;
}

/** Espelho de public.gere_crms(). */
export const gereCrms = (a: Acesso) =>
  a.dirige(GESTORA) || a.empresas.some((e) => a.perfis(e.id).includes("gestor_crm"));
/** Espelho de public.ve_valores() ao ler. Não usa ve(): ela também passa o Implantador. */
export const veValores = (a: Acesso) =>
  a.dirige(GESTORA) ||
  a.perfis(GESTORA).includes("financeiro") ||
  a.departamentos(GESTORA).includes("financeiro");
/** O mesmo ao gravar: quem "só vê" o Financeiro não marca pagamento. Não usa pode(), pelo mesmo motivo. */
export const mexeValores = (a: Acesso) =>
  a.dirige(GESTORA) ||
  a.perfis(GESTORA).includes("financeiro") ||
  a.departamentos(GESTORA, "mexer").includes("financeiro");
export const veCrms = (empresa: string, a: Acesso) =>
  empresa === GESTORA && (gereCrms(a) || veValores(a));

export const CARGOS_DE_CLIENTE: Perfil[] = [
  "admin",
  "gestor_comercial",
  "comercial",
  "suporte",
  "financeiro",
];

export type Situacao = "ativo" | "teste" | "atrasado" | "suspenso" | "sem_plano";
export const ROTULO_SITUACAO: Record<Situacao, string> = {
  ativo: "Ativo",
  teste: "Em teste",
  atrasado: "Atrasado",
  suspenso: "Suspenso",
  sem_plano: "Sem plano",
};
/** `hoje` em aaaa-mm-dd, no horário de São Paulo. */
export function situacaoDo(c: Crm, hoje: string): Situacao {
  if (!c.ativa) return "suspenso";
  if (c.tipo === "propria") return "ativo";
  if (c.atrasado) return "atrasado";
  if (!c.licenca) return "sem_plano";
  return c.licenca.teste_ate && c.licenca.teste_ate >= hoje ? "teste" : "ativo";
}

export const aberta = (c: Cobranca) => !c.paga_em && !c.cancelada_em;
const soma = (v: number[]) => v.reduce((t, x) => t + Math.round(x * 100), 0) / 100;

/** `mes` em aaaa-mm. A receita mensal conta quem paga: fora os suspensos e os que estão em teste. */
export function numerosDos(crms: Crm[], cobrancas: Cobranca[], mes: string, hoje: string) {
  const clientes = crms.filter((c) => c.tipo === "cliente");
  const de = (...s: Situacao[]) => clientes.filter((c) => s.includes(situacaoDo(c, hoje)));
  const vencidas = cobrancas.filter((c) => aberta(c) && c.vence_em < hoje);
  const ativos = clientes.filter((c) => c.ativa);
  const porMarca = new Map<string, number>();
  for (const c of ativos) porMarca.set(c.marca_nome, (porMarca.get(c.marca_nome) ?? 0) + 1);
  return {
    ativos: ativos.length,
    emTeste: de("teste").length,
    atrasados: de("atrasado").length,
    suspensos: de("suspenso").length,
    mensal: soma(
      de("ativo", "atrasado").map(
        (c) => (c.licenca?.mensalidade ?? 0) + (c.licenca?.adicionais ?? 0),
      ),
    ),
    recebido: soma(cobrancas.filter((c) => c.paga_em?.startsWith(mes)).map((c) => c.valor)),
    vencido: soma(vencidas.map((c) => c.valor)),
    porMarca: [...porMarca].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  };
}

/** aaaa-mm somado de n meses. */
export function somarMeses(mes: string, n: number): string {
  const d = new Date(`${mes}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}

/** Vazio não é zero: preço em branco é esquecimento. */
export const valorCerto = (t: string) => t.trim() !== "" && lerReais(t) >= 0;
export const emTexto = (v: number | null | undefined) =>
  v == null ? "" : String(v).replace(".", ",");
/** Vazio é "sem limite". */
export const inteiroOuNada = (t: string) => (t.trim() === "" ? null : Number(t));
export const inteiroCerto = (t: string, minimo = 0, digitos = 6) =>
  t.trim() === "" || (new RegExp(`^\\d{1,${digitos}}$`).test(t.trim()) && Number(t) >= minimo);
/** "3 de 5", "3 de 5 + 2" ou "3, sem limite" */
export function uso(usados: number, limite: number | null | undefined, extra = 0): string {
  return limite == null ? `${usados}, sem limite` : `${usados} de ${limite + extra}`;
}

export type Recurso = "mensagens" | "tokens_ia";
export const RECURSOS: { id: Recurso; nome: string }[] = [
  { id: "mensagens", nome: "Mensagens enviadas" },
  { id: "tokens_ia", nome: "Uso de IA (tokens)" },
];
/** `cota` é o limite só desta empresa; `limite` é o que vale: a cota ou, sem ela, o do plano. */
export interface Consumo {
  usado: number;
  limite: number | null;
  cota: number | null;
}
export type ConsumoDosCrms = Record<string, Record<Recurso, Consumo>>;
const milhar = (n: number) => n.toLocaleString("pt-BR");
/** "1.200 de 5.000" ou "1.200, sem limite" */
export const consumoEmTexto = (usado: number, limite: number | null) =>
  limite == null ? `${milhar(usado)}, sem limite` : `${milhar(usado)} de ${milhar(limite)}`;
