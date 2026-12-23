/** O servidor devolve no máximo 1000 linhas por pedido, mesmo com um limite maior. */
export const SERVER_PAGE_SIZE = 1000;
const PARALLEL_PAGES = 4;

type PageResult<T> = { data: T[] | null; error: unknown };

/**
 * Lê todas as linhas de uma consulta, página a página. A consulta tem de ter uma
 * ordem estável (com desempate por id) para não repetir nem saltar linhas.
 */
export async function fetchAllRows<T>(fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>): Promise<T[]> {
  const readPage = async (page: number) => {
    const from = page * SERVER_PAGE_SIZE;
    const { data, error } = await fetchPage(from, from + SERVER_PAGE_SIZE - 1);
    if (error) throw error;
    return data ?? [];
  };

  const rows = await readPage(0);
  let complete = rows.length < SERVER_PAGE_SIZE;
  for (let next = 1; !complete; next += PARALLEL_PAGES) {
    const pages = await Promise.all(Array.from({ length: PARALLEL_PAGES }, (_, index) => readPage(next + index)));
    for (const page of pages) rows.push(...page);
    complete = pages[pages.length - 1].length < SERVER_PAGE_SIZE;
  }
  return rows;
}
