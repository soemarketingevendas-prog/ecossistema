import type { Contact } from "../contratos";

export type ContatoDaPlanilha = Pick<
  Contact,
  "nome" | "telefone" | "email" | "cidade" | "bairro" | "origem" | "observacao"
> & {
  /** O nome da etapa do funil, como está escrito na planilha. */
  etapa: string | null;
};
const COMPLETA = [
  "nome",
  "telefone",
  "email",
  "cidade",
  "bairro",
  "origem",
  "observacao",
  "etapa",
] as const;

/** Espelho de public.chave_telefone(): o mesmo celular com ou sem +55 e nono dígito vira a mesma chave. */
export function chaveTelefone(t: string | null): string | null {
  const n = (t ?? "").replace(/\D/g, "");
  if (!n) return null;
  const d = [10, 11].includes(n.length) && !t?.trim().startsWith("+") ? `55${n}` : n;
  return /^55\d{2}[6-9]\d{7}$/.test(d) ? `${d.slice(0, 4)}9${d.slice(4)}` : d;
}

const chaveEmail = (e: string | null) => e?.trim().toLowerCase() || null;

/**
 * Junta as linhas repetidas antes de importar. Vale a primeira linha; as seguintes só preenchem o que falta.
 * Mesmo e-mail com telefones diferentes continua separado, como no banco: pode ser a mesma família ou empresa.
 */
export function juntarRepetidos<L extends ContatoDaPlanilha>(linhas: L[]): L[] {
  const saida: L[] = [];
  const porFone = new Map<string, L>();
  const porEmail = new Map<string, L[]>();
  for (const l of linhas) {
    const fone = chaveTelefone(l.telefone);
    const email = chaveEmail(l.email);
    const igual =
      (fone && porFone.get(fone)) ||
      (email && porEmail.get(email)?.find((s) => !fone || !chaveTelefone(s.telefone)));
    const fica = igual || { ...l };
    if (!igual) saida.push(fica);
    else for (const k of COMPLETA) if (!igual[k]?.trim() && l[k]) igual[k] = l[k];
    // O que a linha repetida completou também passa a valer para achar as próximas.
    const foneFinal = chaveTelefone(fica.telefone);
    const emailFinal = chaveEmail(fica.email);
    if (foneFinal && !porFone.has(foneFinal)) porFone.set(foneFinal, fica);
    if (emailFinal) {
      const lista = porEmail.get(emailFinal) ?? [];
      if (!lista.includes(fica)) porEmail.set(emailFinal, [...lista, fica]);
    }
  }
  return saida;
}
