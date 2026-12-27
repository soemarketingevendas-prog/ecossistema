import { ROTULO_PERFIL } from "@/lib/rotulos";

export interface ParteDaVenda {
  id: string;
  nome: string;
  sugerido: string | null;
  prazo_dias: number;
  ativo: boolean;
}
export interface PessoaQueCuida {
  email: string;
  perfil: string;
}
type Escolhas = Record<string, { marcada: boolean; quem: string }>;

/** O que já foi escolhido vem marcado. O resto vem desmarcado, com a pessoa sugerida se ela ainda puder cuidar. */
export function escolhaInicial(
  partes: ParteDaVenda[],
  pessoas: PessoaQueCuida[],
  atuais: { parte: string; responsavel: string }[],
): Escolhas {
  return Object.fromEntries(
    partes.map((p) => {
      const atual = atuais.find((a) => a.parte === p.id);
      const sugerido = pessoas.some((x) => x.email === p.sugerido) ? p.sugerido : null;
      return [p.id, { marcada: !!atual, quem: atual?.responsavel ?? sugerido ?? "" }];
    }),
  );
}

/** O que falta para salvar, ou null. */
export function faltaNaVenda(partes: ParteDaVenda[], escolha: Escolhas): string | null {
  const marcadas = partes.filter((p) => escolha[p.id]?.marcada);
  if (marcadas.length === 0) return "Marque o que foi vendido.";
  const sem = marcadas.find((p) => !escolha[p.id]!.quem);
  return sem ? `Escolha quem cuida de: ${sem.nome}.` : null;
}

export const paraGravar = (escolha: Escolhas) =>
  Object.entries(escolha)
    .filter(([, e]) => e.marcada)
    .map(([parte, e]) => ({ parte, responsavel: e.quem }));

/** "Direção", e não "Diretor do grupo": quem vende numa empresa só não sabe que há um grupo. */
export const nomeDeQuemCuida = ({ email, perfil }: PessoaQueCuida) =>
  `${email} (${perfil === "super" ? "Direção" : (ROTULO_PERFIL[perfil] ?? perfil)})`;
