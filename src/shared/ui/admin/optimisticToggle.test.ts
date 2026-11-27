import { describe, it, expect } from 'vitest';
import { optimisticToggle } from './optimisticToggle';

describe('optimisticToggle', () => {
  it('si guarda bien aplica solo el valor nuevo', async () => {
    const applied: boolean[] = [];
    const result = await optimisticToggle(false, true, async () => {}, (v) => applied.push(v));
    expect(applied).toEqual([true]);
    expect(result).toEqual({ ok: true });
  });

  it('si falla vuelve al valor anterior y devuelve el error', async () => {
    const applied: boolean[] = [];
    const result = await optimisticToggle(
      false,
      true,
      async () => { throw new Error('sin red'); },
      (v) => applied.push(v),
    );
    expect(applied).toEqual([true, false]);
    expect(result).toEqual({ ok: false, error: 'sin red' });
  });
});
