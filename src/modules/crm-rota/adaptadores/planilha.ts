import type { Contact } from "../contratos";

export type ContatoDaPlanilha = Pick<
  Contact,
  "nome" | "telefone" | "email" | "cidade" | "bairro" | "origem"
>;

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
export function juntarRepetidos(linhas: ContatoDaPlanilha[]): ContatoDaPlanilha[] {
  const saida: ContatoDaPlanilha[] = [];
  for (const l of linhas) {
    const fone = chaveTelefone(l.telefone);
    const email = chaveEmail(l.email);
    const igual =
      (fone && saida.find((s) => chaveTelefone(s.telefone) === fone)) ||
      (email &&
        saida.find((s) => chaveEmail(s.email) === email && (!fone || !chaveTelefone(s.telefone))));
    // shortcut: compara com cada linha já lida; bom até uns 5 mil contatos. Acima disso, indexar por chave.
    if (!igual) saida.push({ ...l });
    else
      for (const k of ["nome", "telefone", "email", "cidade", "bairro", "origem"] as const)
        if (!igual[k]?.trim() && l[k]) igual[k] = l[k];
  }
  return saida;
}
