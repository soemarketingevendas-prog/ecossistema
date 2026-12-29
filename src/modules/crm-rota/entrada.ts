import type { Acesso } from "@/lib/acesso";
import { type EmpresaDaEntrada, NOME_MODULO, paraQuemEntrou } from "@/modulos/base/regras/entrada";
import { destinoDoLink } from "@/modulos/base/regras/navegacao";

export type Passo =
  /** Com empresa, a tela de login usa só a marca dela, sem citar a ROTA. */
  | { passo: "login"; empresa: string | null }
  | { passo: "escolher"; empresas: (EmpresaDaEntrada & { previa: string[] })[] }
  | { passo: "abrir"; empresa: string }
  | { passo: "sem_acesso" };

/** Outra entrada (domínio próprio, por exemplo) é outra função deste tipo. As telas atuais não usam isto ainda. */
export type FluxoDeEntrada = (acesso: Acesso | null, link: string | null) => Passo;

/** O caminho de hoje: link de uma empresa, login, escolha com a prévia dos módulos. */
export const entradaPorEmpresa: FluxoDeEntrada = (acesso, link) => {
  if (!acesso) return { passo: "login", empresa: link };
  if (link) {
    const empresa = destinoDoLink(link, acesso);
    return empresa ? { passo: "abrir", empresa } : { passo: "sem_acesso" };
  }
  const empresas = paraQuemEntrou(acesso);
  const [unica] = empresas;
  if (!unica) return { passo: "sem_acesso" };
  if (empresas.length === 1 && !acesso.rota) return { passo: "abrir", empresa: unica.id };
  return {
    passo: "escolher",
    empresas: empresas.map((e) => ({ ...e, previa: e.modulos.map((m) => NOME_MODULO[m] ?? m) })),
  };
};
