import type { Acesso, Empresa } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";

import { porOrdemDoGrupo } from "./capa";

/** O grupo não é uma empresa: é a visão de todas. */
export const GRUPO = "ecossistema";

const DO_GRUPO = [
  "/inicio",
  "/geral",
  "/atividades",
  "/compromissos",
  "/acessos",
  "/registros",
  "/meus-clientes",
  "/meus-ganhos",
  "/financeiro",
];

/** De que empresa é a tela. Só o endereço decide: nenhum item de menu troca de empresa por conta própria. */
export function empresaDoCaminho(path: string): string {
  if (path.startsWith("/marca/")) return decodeURIComponent(path.split("/")[2] ?? "");
  if (DO_GRUPO.some((p) => path === p || path.startsWith(`${p}/`))) return GRUPO;
  return VIA;
}

const propria = (empresa: string, a: Acesso) =>
  a.empresas.some((e) => e.id === empresa && e.tipo === "propria");

/** No cliente final, só o administrador dele libera: a equipe do grupo usa o painel Clientes e CRMs. */
export const veAcessosDa = (empresa: string, a: Acesso) => a.libera(empresa);
export const veRegistrosDa = (empresa: string, a: Acesso) =>
  propria(empresa, a) && a.ve(empresa, "admin", "gestor_crm");
export const veAcessosDoGrupo = (a: Acesso) =>
  a.empresas.some((e) => e.tipo === "propria" && a.libera(e.id));
export const veRegistrosDoGrupo = (a: Acesso) => a.empresas.some((e) => veRegistrosDa(e.id, a));

/** Para onde vai quem não enxerga a ROTA: a primeira empresa dele. */
export function casaDe({ empresas }: Acesso): string {
  const { grupo, clientes } = opcoesDeTroca("", empresas);
  return (grupo[0] ?? clientes[0])?.id ?? "";
}

/** O link de uma empresa abre ela ou o CRM que ela vendeu para a pessoa. Vazio: a pessoa não é de lá. */
export function destinoDoLink(empresa: string, { empresas }: Acesso): string {
  return (
    (
      empresas.find((e) => e.id === empresa) ??
      empresas.find((e) => e.tipo === "cliente" && e.marca === empresa)
    )?.id ?? ""
  );
}

/** O CRM do cliente usa as cores da empresa que vendeu. */
export function coresDe(empresa: string, empresas: Empresa[]): string {
  const e = empresas.find((x) => x.id === empresa);
  return (e?.tipo === "cliente" && e.marca) || empresa;
}

/** O seletor: empresas do grupo sempre; clientes só de dentro da empresa dona deles. */
export function opcoesDeTroca(
  atual: string,
  empresas: Empresa[],
): { grupo: Empresa[]; clientes: Empresa[] } {
  const grupo = empresas.filter((e) => e.tipo === "propria").sort(porOrdemDoGrupo);
  const dona = empresas.find((e) => e.id === atual)?.marca;
  const clientes = empresas
    .filter(
      (e) =>
        e.tipo === "cliente" &&
        // Quem não tem a empresa dona na lista (equipe do cliente, CS só daquele cliente)
        // não teria outro caminho até ele.
        ((dona != null && e.marca === dona) || !grupo.some((g) => g.marca === e.marca)),
    )
    .sort((a, b) => a.nome.localeCompare(b.nome));
  return { grupo, clientes };
}
