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

/** Onde o lead novo entra. Espelha abrir_negocio() do banco. */
export function entrada(etapas: Etapa[]): Etapa | undefined {
  return etapas.find((e) => e.tipo === "aberta" && !e.automatica);
}

/** Por que o arrasto não vale, ou null quando vale. */
export function impedimento(
  atual: Etapa,
  destino: Etapa,
  etapas: Etapa[],
  podeMudar: boolean,
): string | null {
  if (!podeMudar) return "Assuma o atendimento antes de mudar a etapa.";
  if (destinos(atual, etapas).some((e) => e.id === destino.id)) return null;
  if (destino.automatica) {
    return `"${destino.nome}" muda sozinha pela venda, pelo pagamento ou pela aula.`;
  }
  if (atual.automatica && atual.tipo === "aberta") {
    return "Há um pagamento em aberto. Para voltar atrás, desfaça a venda em Vendas.";
  }
  return atual.tipo === "ganho"
    ? "Depois de pago, o aluno só avança."
    : `Só chega em "${destino.nome}" quem já comprou.`;
}

/**
 * O banco usa as automáticas na venda e devolve para "proposta" quem teve a venda
 * desfeita. Também exige uma etapa aberta, uma de ganho e uma de perdido.
 */
export function podeApagar(etapa: Etapa, etapas: Etapa[]): boolean {
  return (
    !etapa.automatica &&
    etapa.chave !== "proposta" &&
    etapas.some((e) => e.id !== etapa.id && e.tipo === etapa.tipo && !e.automatica)
  );
}
