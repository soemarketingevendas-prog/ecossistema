/** Filtros que a busca do banco não faz: ela só põe o bairro na frente. */
export function filtrarBusca<T extends { no_bairro: boolean; proximo_livre?: string | null }>(
  lista: T[],
  soBairro: boolean,
  /** 0 é qualquer prazo. */
  dias: number,
  agora: Date = new Date(),
): T[] {
  const limite = agora.getTime() + dias * 86_400_000;
  return lista.filter(
    (i) =>
      (!soBairro || i.no_bairro) &&
      (dias === 0 || (i.proximo_livre != null && new Date(i.proximo_livre).getTime() <= limite)),
  );
}
