import type { Acesso, Empresa } from "@/lib/acesso";

/** Uma marca que vende o CRM, com a empresa do grupo e os clientes dela que a pessoa enxerga. */
export interface Revenda {
  marca: string;
  /** Ausente para quem só entra na empresa cliente. */
  propria?: Empresa;
  clientes: Empresa[];
}

/**
 * ROTA → revenda → empresa cliente, sem lista fixa: marca ou empresa nova no banco já aparece.
 * Módulo ligado ou não: acesso.temModulo(empresa, modulo_id), que lê empresa_modulos.
 */
export function registroDe({ empresas }: Pick<Acesso, "empresas">): Revenda[] {
  const porMarca = new Map<string, Revenda>();
  for (const e of empresas) {
    const marca = e.marca ?? e.id;
    const r = porMarca.get(marca) ?? { marca, clientes: [] };
    if (e.tipo === "propria") r.propria = e;
    else r.clientes.push(e);
    porMarca.set(marca, r);
  }
  return [...porMarca.values()];
}
