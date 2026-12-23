import { describe, expect, it } from 'vitest';
import { SERVER_PAGE_SIZE, fetchAllRows } from './fetch-all-rows';

const source = (ids: string[]) => {
  const sorted = [...ids].sort();
  return async (after: string, end: string) => ({
    data: sorted.filter((id) => id > after && id <= end).slice(0, SERVER_PAGE_SIZE).map((id) => ({ id })),
    error: null,
  });
};
const read = async (ids: string[]) => (await fetchAllRows(source(ids))).map((row) => row.id);
const tail = (index: number) => `-0000-4000-8000-${String(index).padStart(12, '0')}`;

describe('fetchAllRows', () => {
  it.each([0, 1, 1000, 4332, 9001])('lê %i linhas espalhadas sem repetir nem saltar', async (total) => {
    const ids = Array.from({ length: total }, () => crypto.randomUUID());
    expect(await read(ids)).toEqual([...ids].sort());
  });

  it.each([999, 1000, 1001, 2000, 2001])('lê %i linhas todas na mesma faixa', async (total) => {
    const ids = Array.from({ length: total }, (_, index) => `50000000${tail(index)}`);
    expect(await read(ids)).toEqual(ids);
  });

  it('inclui os ids nos limites das faixas', async () => {
    const ids = ['1fffffff-ffff-ffff-ffff-ffffffffffff', '20000000-0000-0000-0000-000000000000', 'ffffffff-ffff-ffff-ffff-ffffffffffff'];
    expect(await read(ids)).toEqual(ids);
  });

  it('propaga o erro de qualquer faixa', async () => {
    const page = source([]);
    await expect(
      fetchAllRows(async (after, end) => (end.startsWith('9f') ? { data: null, error: new Error('falhou') } : page(after, end)))
    ).rejects.toThrow('falhou');
  });
});
