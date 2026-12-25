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
  selo: string;
  texto: string;
}

/** Logo e textos de cada empresa, na ordem em que aparecem. As cores ficam em temas.css. */
export const MARCAS: Record<string, Marca> = {
  [VIA]: {
    logo: logoVia,
    branca: true,
    selo: "Fase 1 · prioridade",
    texto: "Venda de aulas de direção e gestão de instrutores e autoescolas",
  },
  soe: {
    logo: logoSoe,
    selo: "A mais completa",
    texto: "Gestão e marketing para autoescolas: CRM, clientes, ciclos e tráfego",
  },
  "soe-sales": {
    logo: logoSoeSales,
    selo: "Qualquer nicho",
    texto: "Tecnologia e CRM de vendas",
  },
  "studio-ufo": {
    logo: logoUfo,
    selo: "Social media",
    texto: "Calendário de publicações dos clientes e painel de tráfego",
  },
  viagemads: {
    logo: logoViagem,
    selo: "Agências de viagem",
    texto: "CRM, gestão de clientes e painel de tráfego",
  },
};

/** VITE_TEMA_UNICO=1 volta ao visual da 0.1.0, com todas as empresas nas cores da Via Direta. */
export function temaDe(empresa: string): string {
  return import.meta.env["VITE_TEMA_UNICO"] === "1" ? VIA : empresa;
}
