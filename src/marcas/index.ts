import logoElevare from "@/assets/marcas/elevare.png";
import logoElevauto from "@/assets/marcas/elevauto.png";
import logoSoeSales from "@/assets/marcas/soe-sales.webp";
import logoSoe from "@/assets/marcas/soe.webp";
import logoUfo from "@/assets/marcas/studio-ufo.webp";
import logoVia from "@/assets/marcas/via-direta.webp";
import logoViagem from "@/assets/marcas/viagemads.webp";
import { VIA } from "@/lib/rotulos";

export interface Marca {
  logo: string;
  /** Logo toda branca e sem fundo: vai direto na barra e pode ser pintada com a cor da marca. */
  branca?: true;
}

/** Logo de cada empresa, na ordem em que aparecem. As cores ficam em temas.css. */
export const MARCAS: Record<string, Marca> = {
  [VIA]: { logo: logoVia, branca: true },
  soe: { logo: logoSoe },
  "soe-sales": { logo: logoSoeSales },
  "studio-ufo": { logo: logoUfo },
  viagemads: { logo: logoViagem },
  elevauto: { logo: logoElevauto },
  elevare: { logo: logoElevare },
};

/** VITE_TEMA_UNICO=1 volta ao visual da 0.1.0, com todas as empresas nas cores da Via Direta. */
export function temaDe(empresa: string): string {
  return import.meta.env["VITE_TEMA_UNICO"] === "1" ? VIA : empresa;
}
