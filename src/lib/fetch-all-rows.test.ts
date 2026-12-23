import { describe, expect, it } from 'vitest';
import { fetchAllRows } from './fetch-all-rows';

const source = (total: number) => {
  const all = Array.from({ length: total }, (_, index) => index);
  return async (from: number, to: number) => ({ data: all.slice(from, to + 1), error: null });
};

describe('fetchAllRows', () => {
  it.each([0, 1, 999, 1000, 1001, 4332, 5000, 5001, 9001])('lê as %i linhas sem repetir nem saltar', async (total) => {
    const rows = await fetchAllRows(source(total));
    expect(rows).toEqual(Array.from({ length: total }, (_, index) => index));
  });

  it('propaga o erro de qualquer página', async () => {
    const page = source(3000);
    await expect(fetchAllRows(async (from, to) => (from === 2000 ? { data: null, error: new Error('falhou') } : page(from, to)))).rejects.toThrow('falhou');
  });
});
