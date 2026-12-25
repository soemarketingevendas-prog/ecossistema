const PAGINA = 1000;

/** O banco entrega no máximo 1000 linhas por vez. Indicador com linha faltando engana. */
export async function lerTudo<T>(
  pagina: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: Error | null }>,
): Promise<T[]> {
  const tudo: T[] = [];
  for (;;) {
    const { data, error } = await pagina(tudo.length, tudo.length + PAGINA - 1);
    if (error) throw error;
    tudo.push(...(data ?? []));
    if (!data || data.length < PAGINA) return tudo;
  }
}
