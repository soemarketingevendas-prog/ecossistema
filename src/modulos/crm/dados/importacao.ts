import { juntarRepetidos } from "@/modules/crm-rota/adaptadores/planilha";
import type { LinhaParaImportar } from "@/modulos/crm/regras/planilha";

import { banco } from "./empresa";

export interface Destino {
  empresa: string;
  /** null: só contatos, sem abrir oportunidade. */
  funil: string | null;
  /** null: sem responsável, à vista de todo o time comercial. */
  responsavel: string | null;
}
export interface Resultado {
  novos: number;
  existem: number;
  /** Linhas da própria planilha juntadas por serem da mesma pessoa. */
  juntadas: number;
  erros: { linha: number; nome: string; motivo: string }[];
  /** Quando a gravação para no meio: o que entrou antes fica, e enviar a planilha de novo não repete ninguém. */
  parou: { message: string; code?: string } | null;
}

/** Um lote por vez cabe com folga no tempo que o banco dá a cada pedido. */
const LOTE = 500;

/** Com gravar=false só confere: nada muda no banco. */
export async function importarContatos(
  linhas: LinhaParaImportar[],
  { empresa, funil, responsavel }: Destino,
  gravar: boolean,
  avancou?: (feitas: number, total: number) => void,
): Promise<Resultado> {
  const unicas = juntarRepetidos(linhas);
  const r: Resultado = {
    novos: 0,
    existem: 0,
    juntadas: linhas.length - unicas.length,
    erros: [],
    parou: null,
  };
  for (let i = 0; i < unicas.length; i += LOTE) {
    const lote = unicas.slice(i, i + LOTE);
    const { data, error } = await banco.rpc("importar_contatos", {
      p_empresa: empresa,
      p_linhas: lote,
      p_funil: funil,
      p_responsavel: responsavel,
      p_gravar: gravar,
    });
    if (error) return { ...r, parou: error };
    (data as { situacao: "novo" | "existe" | "erro"; motivo?: string }[]).forEach((x, j) => {
      const l = lote[j]!;
      if (x.situacao === "novo") r.novos++;
      else if (x.situacao === "existe") r.existem++;
      else r.erros.push({ linha: l.linha, nome: l.nome, motivo: x.motivo ?? "Erro" });
    });
    avancou?.(Math.min(i + LOTE, unicas.length), unicas.length);
  }
  return r;
}
