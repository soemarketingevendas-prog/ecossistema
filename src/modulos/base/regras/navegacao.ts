import type { Acesso, Empresa } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";

import { porOrdemDoGrupo } from "./capa";

/** O grupo não é uma empresa: é a visão de todas. */
export const GRUPO = "ecossistema";

const DO_GRUPO = ["/inicio", "/geral", "/acessos", "/registros"];

/** De que empresa é a tela. Só o endereço decide: nenhum item de menu troca de empresa por conta própria. */
export function empresaDoCaminho(path: string): string {
  if (path.startsWith("/marca/")) return decodeURIComponent(path.split("/")[2] ?? "");
  if (DO_GRUPO.some((p) => path === p || path.startsWith(`${p}/`))) return GRUPO;
  return VIA;
}

const propria = (empresa: string, a: Acesso) =>
  a.empresas.some((e) => e.id === empresa && e.tipo === "propria");

/** Empresas de cliente final têm administrador próprio: Acessos e Registros são só das do grupo. */
export const veAcessosDa = (empresa: string, a: Acesso) => propria(empresa, a) && a.dirige(empresa);
export const veRegistrosDa = (empresa: string, a: Acesso) =>
  propria(empresa, a) && a.ve(empresa, "admin", "gestor_crm");
export const veAcessosDoGrupo = (a: Acesso) => a.empresas.some((e) => veAcessosDa(e.id, a));
export const veRegistrosDoGrupo = (a: Acesso) => a.empresas.some((e) => veRegistrosDa(e.id, a));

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
        // Equipe de cliente não tem empresa do grupo: vê as próprias unidades.
        (grupo.length === 0 || (dona != null && e.marca === dona)),
    )
    .sort((a, b) => a.nome.localeCompare(b.nome));
  return { grupo, clientes };
}
