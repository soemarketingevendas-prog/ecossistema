import type { Acesso, LinhaAcesso } from "@/lib/acesso";
import { VIA } from "@/lib/rotulos";
import { MARCAS } from "@/marcas";

import { porOrdemDoGrupo } from "./capa";

/** Nomes usados nos documentos do projeto e o id que o banco usa. */
const APELIDOS: Record<string, string> = {
  viadireta: VIA,
  soesales: "soe-sales",
  "soe-marketing": "soe",
  ufo: "studio-ufo",
  "viagem-ads": "viagemads",
  elevalto: "elevauto",
};

export function idDe(nome: string): string {
  const id = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return APELIDOS[id] ?? id;
}

const NOMES: Record<string, string> = {
  [VIA]: "Via Direta",
  soe: "SOE",
  "soe-sales": "SOE Sales",
  "studio-ufo": "Studio UFO",
  viagemads: "ViagemAds",
  elevauto: "ElevAuto",
  elevare: "Elevare",
};

export const NOME_MODULO: Record<string, string> = {
  crm: "CRM",
  conversas: "Conversas",
  agenda: "Agenda",
  followup: "Follow-up",
  anuncios: "Anúncios",
  aulas: "Aulas",
};

export interface EmpresaDaEntrada {
  id: string;
  nome: string;
  modulos: string[];
  /** Só para empresa criada pela tela, que ainda não tem cores em temas.css. */
  cor?: string;
}

/** Antes de entrar, o banco não responde: aparece só o que toda empresa tem de base. */
export const paraVisitante = (): EmpresaDaEntrada[] =>
  Object.keys(MARCAS).map((id) => ({
    id,
    nome: NOMES[id] ?? id,
    modulos: id === VIA ? ["crm", "aulas"] : ["crm"],
  }));

/** Depois de entrar: só as empresas e os módulos que o banco liberou para a pessoa. */
export function paraQuemEntrou(acesso: Acesso, linhas: LinhaAcesso[]): EmpresaDaEntrada[] {
  const cor = (id: string) =>
    (linhas.find((l) => l.empresa_id === id)?.marca as { cor_destaque?: string } | null)
      ?.cor_destaque;
  return [...acesso.empresas]
    .sort((a, b) => b.tipo.localeCompare(a.tipo) || porOrdemDoGrupo(a, b))
    .map(({ id, nome, tipo, modulos }) => {
      const c = tipo === "propria" && !MARCAS[id] ? cor(id) : undefined;
      return { id, nome, modulos, ...(c ? { cor: c } : {}) };
    });
}
