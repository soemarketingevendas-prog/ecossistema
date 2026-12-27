import logoElevare from "@/assets/marcas/elevare.png";
import logoElevauto from "@/assets/marcas/elevauto.png";
import logoSoeSales from "@/assets/marcas/soe-sales.webp";
import logoSoe from "@/assets/marcas/soe.webp";
import logoUfo from "@/assets/marcas/studio-ufo.webp";
import logoVia from "@/assets/marcas/via-direta.webp";
import logoViagem from "@/assets/marcas/viagemads.webp";
import { VIA } from "@/lib/rotulos";

export interface Marca {
  nome: string;
  logo: string;
  /** Logo toda branca e sem fundo: vai direto na barra e pode ser pintada com a cor da marca. */
  branca?: true;
}

/** Logo de cada empresa, na ordem em que aparecem. As cores ficam em temas.css. */
export const MARCAS: Record<string, Marca> = {
  [VIA]: { nome: "Via Direta", logo: logoVia, branca: true },
  soe: { nome: "SOE", logo: logoSoe },
  "soe-sales": { nome: "SOE Sales", logo: logoSoeSales },
  "studio-ufo": { nome: "Studio UFO", logo: logoUfo },
  viagemads: { nome: "ViagemAds", logo: logoViagem },
  elevauto: { nome: "ElevAuto", logo: logoElevauto },
  elevare: { nome: "Elevare", logo: logoElevare },
};

/** Nome público da empresa, para telas de antes do login. Vazio para a que não é das originais. */
export const nomeDaMarca = (id: string) =>
  Object.hasOwn(MARCAS, id) ? (MARCAS[id]?.nome ?? "") : "";

/** VITE_TEMA_UNICO=1 volta ao visual da 0.1.0, com todas as empresas nas cores da Via Direta. */
export function temaDe(empresa: string): string {
  return import.meta.env["VITE_TEMA_UNICO"] === "1" ? VIA : empresa;
}
