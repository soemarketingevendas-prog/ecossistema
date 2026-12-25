import { dataSP, somarDias } from "@/lib/formato";

/** Meta do primeiro atendimento, em minutos. */
export const META_MINUTOS = 60;

export interface Lead {
  id: string;
  criado_em: string;
  responsavel: string | null;
  etapa: string;
  /** Primeira mudança de etapa. Sem ela, o lead ainda espera. */
  atendido_em: string | null;
}

export interface Venda {
  negocio_id: string;
  preco_total: number;
}

const minutos = (de: string, ate: Date) => (ate.getTime() - new Date(de).getTime()) / 60_000;
const porcento = (parte: number, todo: number) =>
  todo > 0 ? Math.round((parte / todo) * 100) : null;

function resumir(leads: Lead[], compraram: Set<string>, agora: Date) {
  const tempos = leads.flatMap((l) =>
    l.atendido_em ? [minutos(l.criado_em, new Date(l.atendido_em))] : [],
  );
  // Quem chegou há menos tempo que a meta e ainda espera não conta contra nem a favor.
  const estourados = leads.filter(
    (l) => !l.atendido_em && minutos(l.criado_em, agora) > META_MINUTOS,
  ).length;
  const vendas = leads.filter((l) => compraram.has(l.id)).length;
  return {
    leads: leads.length,
    compraram: vendas,
    conversao: porcento(vendas, leads.length),
    media: tempos.length > 0 ? tempos.reduce((t, m) => t + m, 0) / tempos.length : null,
    naMeta: porcento(tempos.filter((m) => m <= META_MINUTOS).length, tempos.length + estourados),
    esperando: leads.length - tempos.length,
  };
}

/**
 * Indicadores dos últimos `dias`, contando hoje. `vendas` são as pagas no período.
 * A conversão segue os leads que chegaram no período, então nunca passa de 100%.
 */
export function indicadores(leads: Lead[], vendas: Venda[], dias: number, agora: Date) {
  const compraram = new Set(vendas.map((v) => v.negocio_id));
  const passo = dias > 31 ? 7 : 1;
  const primeiro = somarDias(dataSP(agora), 1 - dias);
  const chegada = Array.from({ length: Math.ceil(dias / passo) }, (_, n) => {
    const de = somarDias(primeiro, n * passo);
    const ate = somarDias(de, passo - 1);
    const total = leads.filter((l) => {
      const dia = dataSP(new Date(l.criado_em));
      return dia >= de && dia <= ate;
    }).length;
    return { de, ate, total };
  });
  const donos = [...new Set(leads.map((l) => l.responsavel))];
  return {
    geral: resumir(leads, compraram, agora),
    vendas: vendas.length,
    recebido: vendas.reduce((t, v) => t + v.preco_total, 0),
    chegada,
    vendedores: donos
      .map((nome) => ({
        nome,
        ...resumir(
          leads.filter((l) => l.responsavel === nome),
          compraram,
          agora,
        ),
      }))
      .sort((a, b) => b.leads - a.leads),
  };
}

/** "38 min", "2 h 05 min", "3 dias" */
export function fmtDuracao(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
  return `${Math.round(m / 1440)} dias`;
}
