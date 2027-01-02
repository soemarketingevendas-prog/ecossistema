import { lerReais } from "@/modulos/crm/regras/oportunidade";

export type Papel = "vendeu" | "atende" | "implanta";
export interface PessoaDoContrato {
  id: string;
  email: string;
  papel: Papel;
  /** O combinado deste cliente: em %, para quem vendeu; em reais, para os outros. Vazio, vale a forma da pessoa. */
  valor: number | null;
}
export interface Contrato {
  id: string;
  empresa_id: string;
  contato_id: string | null;
  crm_id: string | null;
  negocio_id: string | null;
  servico: string;
  valor_fechamento: number;
  fechamento_vence_em: string | null;
  mensalidade: number;
  primeira_mensalidade: string | null;
  abre_em: string;
  corta_em: string | null;
  observacao: string | null;
  contato: { nome: string } | null;
  crm: { nome: string } | null;
  contrato_pessoas: PessoaDoContrato[];
}
/** Cobrança de um contrato ou de um CRM vendido: as duas aparecem juntas em "A receber". */
export interface Recebivel {
  id: string;
  origem: "contrato" | "crm";
  empresa_id: string;
  cliente: string;
  descricao: string;
  valor: number;
  vence_em: string;
  paga_em: string | null;
  forma: string | null;
  cancelada_em: string | null;
  motivo: string | null;
}
export type TipoDeForma = "fixo" | "percentual" | "por_cliente" | "por_implantacao";
export interface FormaDeGanho {
  id: string;
  empresa_id: string;
  email: string;
  tipo: TipoDeForma;
  valor: number;
  repete: "uma_vez" | "todo_mes";
  base: "proprias" | "empresa" | null;
  atraso: "espera" | "paga" | "decide";
  observacao: string | null;
  desde: string;
  ate: string | null;
}
export interface Ganho {
  id: string;
  empresa_id: string;
  email: string;
  descricao: string;
  valor: number;
  vence_em: string;
  situacao: "previsto" | "liberado" | "segurado" | "pago";
  adiantado: boolean;
  /** Primeiro dia do mês em que entra. */
  competencia: string | null;
  pagar_ate: string | null;
  pago_em: string | null;
  decidido_por: string | null;
  observacao: string | null;
  /** Só vem para quem cuida do dinheiro. */
  forma: { atraso: FormaDeGanho["atraso"] } | null;
}
export interface Fechamento {
  empresa_id: string;
  mes: string;
  abre_em: string;
  corta_em: string;
  pagar_ate: string;
  observacao: string | null;
  fechado_em: string | null;
  fechado_por: string | null;
}

export const FORMAS_DE_PAGAR = [
  { v: "pix", l: "Pix" },
  { v: "boleto", l: "Boleto" },
  { v: "cartao", l: "Cartão" },
  { v: "transferencia", l: "Transferência" },
  { v: "dinheiro", l: "Dinheiro" },
];
export const ROTULO_PAPEL: Record<Papel, string> = {
  vendeu: "Vendeu",
  atende: "Atende",
  implanta: "Implanta",
};
export const ROTULO_TIPO: Record<TipoDeForma, string> = {
  percentual: "Percentual",
  fixo: "Fixo",
  por_cliente: "Valor por cliente",
  por_implantacao: "Valor por implantação",
};
export const ROTULO_ATRASO: Record<FormaDeGanho["atraso"], string> = {
  espera: "Espera o cliente pagar",
  paga: "Paga mesmo assim",
  decide: "A diretoria decide",
};
export const ROTULO_GANHO: Record<Ganho["situacao"], string> = {
  previsto: "Previsto",
  liberado: "Liberado",
  segurado: "Segurado",
  pago: "Pago",
};

export const nomeDoCliente = (c: Contrato) => c.contato?.nome ?? c.crm?.nome ?? "Cliente";

/** Em centavos: em reais, 0,10 + 0,20 não dá 0,30. */
export const somar = (v: number[]) => v.reduce((t, x) => t + Math.round(x * 100), 0) / 100;

export type SituacaoDaCobranca = "paga" | "cancelada" | "vencida" | "aberta";
/** `hoje` em aaaa-mm-dd. No dia do vencimento ainda não está vencida. */
export function situacaoDaCobranca(r: Recebivel, hoje: string): SituacaoDaCobranca {
  if (r.paga_em) return "paga";
  if (r.cancelada_em) return "cancelada";
  return r.vence_em < hoje ? "vencida" : "aberta";
}

/** `mes` em aaaa-mm. Vencido conta tudo o que está em atraso, também de meses anteriores. */
export function numerosDoMes(cobrancas: Recebivel[], ganhos: Ganho[], mes: string, hoje: string) {
  const de = (s: SituacaoDaCobranca) => cobrancas.filter((c) => situacaoDaCobranca(c, hoje) === s);
  const doMes = ganhos.filter((g) => g.competencia?.startsWith(mes));
  return {
    recebido: somar(
      de("paga")
        .filter((c) => c.paga_em!.startsWith(mes))
        .map((c) => c.valor),
    ),
    aReceber: somar(
      de("aberta")
        .filter((c) => c.vence_em.startsWith(mes))
        .map((c) => c.valor),
    ),
    vencido: somar(de("vencida").map((c) => c.valor)),
    aPagar: somar(doMes.filter((g) => g.situacao === "liberado").map((g) => g.valor)),
    pago: somar(doMes.filter((g) => g.situacao === "pago").map((g) => g.valor)),
  };
}

/** O cliente atrasou e a forma da pessoa manda a diretoria decidir. */
export const esperaDecisao = (g: Ganho, hoje: string) =>
  g.situacao === "previsto" && g.forma?.atraso === "decide" && g.vence_em < hoje;

export interface ContaDaPessoa {
  email: string;
  itens: Ganho[];
  previsto: number;
  liberado: number;
  segurado: number;
  pago: number;
}
export function porPessoa(ganhos: Ganho[]): ContaDaPessoa[] {
  const grupos = new Map<string, Ganho[]>();
  for (const g of ganhos) grupos.set(g.email, [...(grupos.get(g.email) ?? []), g]);
  return [...grupos]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([email, itens]) => {
      const de = (s: Ganho["situacao"]) =>
        somar(itens.filter((g) => g.situacao === s).map((g) => g.valor));
      return {
        email,
        itens,
        previsto: de("previsto"),
        liberado: de("liberado"),
        segurado: de("segurado"),
        pago: de("pago"),
      };
    });
}

/** O que a pessoa digita. Dinheiro e percentual em texto, no jeito brasileiro. */
export interface FormaDigitada {
  empresa_id: string;
  email: string;
  tipo: TipoDeForma;
  valor: string;
  repete: FormaDeGanho["repete"];
  base: "proprias" | "empresa";
  atraso: FormaDeGanho["atraso"];
  observacao: string;
  desde: string;
  ate: string;
}
export function faltaNaForma(f: FormaDigitada): string | null {
  const v = lerReais(f.valor);
  if (!f.empresa_id) return "Escolha a empresa.";
  if (!f.email) return "Escolha a pessoa.";
  if (!(v > 0)) return "Digite um valor maior que zero.";
  if (f.tipo === "percentual" && v > 100) return "O percentual vai até 100.";
  if (!f.desde) return "Informe desde quando vale.";
  if (f.ate && f.ate < f.desde) return "O fim não pode ser antes do início.";
  return null;
}
/** As mesmas amarras das regras da tabela formas_de_ganho, em banco/73. */
export const paraForma = (f: FormaDigitada) => ({
  valor: lerReais(f.valor),
  repete: f.tipo === "por_implantacao" ? ("uma_vez" as const) : f.repete,
  base: f.tipo === "percentual" ? f.base : null,
  atraso: f.tipo === "fixo" ? ("espera" as const) : f.atraso,
  observacao: f.observacao.trim() || null,
  desde: f.desde,
  ate: f.ate || null,
});

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** "10% sobre as vendas que a pessoa fecha, só no primeiro pagamento" */
export function resumoDaForma(f: Pick<FormaDeGanho, "tipo" | "valor" | "repete" | "base">): string {
  const todoMes = f.repete === "todo_mes";
  switch (f.tipo) {
    case "fixo":
      return `${reais(f.valor)} fixo, ${todoMes ? "todo mês" : "uma vez"}`;
    case "percentual":
      return `${f.valor.toLocaleString("pt-BR")}% sobre ${
        f.base === "empresa" ? "todas as vendas da empresa" : "as vendas que a pessoa fecha"
      }, ${todoMes ? "em todo pagamento" : "só no primeiro pagamento"}`;
    case "por_cliente":
      return `${reais(f.valor)} por cliente, ${todoMes ? "todo mês" : "só no primeiro pagamento"}`;
    case "por_implantacao":
      return `${reais(f.valor)} por implantação`;
  }
}

export interface ContratoDigitado {
  servico: string;
  valor_fechamento: string;
  fechamento_vence_em: string;
  mensalidade: string;
  primeira_mensalidade: string;
  abre_em: string;
  corta_em: string;
  observacao: string;
}
const dinheiro = (t: string) => (t.trim() ? lerReais(t) : 0);
/** `crm`: contrato de CRM vendido. Os valores dele ficam em Clientes e CRMs. */
export function faltaNoContrato(c: ContratoDigitado, crm: boolean): string | null {
  if (!c.servico.trim()) return "Escreva o serviço contratado.";
  if (!c.abre_em) return "Informe a data de abertura.";
  if (c.corta_em && c.corta_em < c.abre_em) return "O corte não pode ser antes da abertura.";
  if (crm) return null;
  const [entrada, mensal] = [dinheiro(c.valor_fechamento), dinheiro(c.mensalidade)];
  if (!(entrada >= 0) || !(mensal >= 0)) return "Confira os valores.";
  if (entrada + mensal === 0) return "Informe o valor do fechamento ou a mensalidade.";
  if (entrada > 0 && !c.fechamento_vence_em) return "Informe quando vence o fechamento.";
  if (mensal > 0 && !c.primeira_mensalidade) return "Informe a data da primeira mensalidade.";
  return null;
}
export const paraContrato = (c: ContratoDigitado, crm: boolean) => ({
  servico: c.servico.trim(),
  valor_fechamento: crm ? 0 : dinheiro(c.valor_fechamento),
  fechamento_vence_em: crm ? null : c.fechamento_vence_em || null,
  mensalidade: crm ? 0 : dinheiro(c.mensalidade),
  primeira_mensalidade: crm ? null : c.primeira_mensalidade || null,
  abre_em: c.abre_em,
  corta_em: c.corta_em || null,
  observacao: c.observacao.trim() || null,
});
