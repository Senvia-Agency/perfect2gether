/** O servidor devolve no máximo 1000 linhas por pedido, mesmo com um limite maior. */
export const SERVER_PAGE_SIZE = 1000;

const UUID_TAIL = "ffffff-ffff-ffff-ffff-ffffffffffff";
/** Fim de cada faixa de ids (1f…, 3f…, …, ff…). Os ids são aleatórios, por isso as faixas ficam equilibradas. */
const RANGE_ENDS = ["1f", "3f", "5f", "7f", "9f", "bf", "df", "ff"].map((prefix) => prefix + UUID_TAIL);
const FIRST_ID = "00000000-0000-0000-0000-000000000000";

type PageResult<T> = { data: T[] | null; error: unknown };

/**
 * Lê todas as linhas de uma tabela com id uuid. Lê por faixas de id em paralelo, e não
 * por posição: a regra de acesso corre linha a linha, e por posição cada página voltava
 * a percorrer a tabela inteira. As linhas não vêm por data; quem mostra é que ordena.
 *
 * A consulta tem de devolver as linhas com `id > after` e `id <= end`, por ordem de id,
 * até SERVER_PAGE_SIZE.
 */
export async function fetchAllRows<T extends { id: string }>(
  fetchPage: (after: string, end: string) => PromiseLike<PageResult<T>>
): Promise<T[]> {
  const readRange = async (start: string, end: string) => {
    const rows: T[] = [];
    let after = start;
    for (;;) {
      const { data, error } = await fetchPage(after, end);
      if (error) throw error;
      const page = data ?? [];
      rows.push(...page);
      if (page.length < SERVER_PAGE_SIZE) return rows;
      after = page[page.length - 1].id;
    }
  };

  const ranges = await Promise.all(RANGE_ENDS.map((end, index) => readRange(index === 0 ? FIRST_ID : RANGE_ENDS[index - 1], end)));
  return ranges.flat();
}
