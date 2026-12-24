export interface Etapa {
  id: string;
  chave: string | null;
  nome: string;
  ordem: number;
  tipo: string;
  automatica: boolean;
}

/**
 * Etapas que a pessoa pode escolher na tela. As automáticas mudam só pela venda,
 * pelo pagamento ou pela aula. Espelha a regra tg_negocio_tela() do banco.
 */
export function destinos(atual: Etapa, etapas: Etapa[]): Etapa[] {
  const escolhiveis = etapas.filter((e) => !e.automatica && e.id !== atual.id);
  if (atual.tipo === "ganho") return escolhiveis.filter((e) => e.tipo === "ganho");
  // Com cobrança em aberto, o caminho é desfazer a venda.
  if (atual.automatica) return [];
  return escolhiveis.filter((e) => e.tipo !== "ganho");
}
