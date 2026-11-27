import { describe, it, expect, vi } from 'vitest';

// El cliente real llama a createClient() al importarse y necesita las env de Supabase.
// En los tests siempre se inyecta un cliente falso.
vi.mock('@/features/auth/lib/supabase', () => ({ supabase: {} }));

import { isAdminUser, type SupabaseLike } from './adminGuard';

type Result = { data?: unknown; error?: { message: string } | null };

function fakeClient(result: Result) {
  const calls: { table: string; column: string; value: string }[] = [];
  const client: SupabaseLike = {
    from(table) {
      return {
        select() {
          return {
            eq(column, value) {
              calls.push({ table, column, value });
              return {
                maybeSingle: async () => ({ data: result.data ?? null, error: result.error ?? null }),
              };
            },
          };
        },
      };
    },
  };
  return { client, calls };
}

describe('isAdminUser', () => {
  it('con el claim is_admin true devuelve true sin consultar', async () => {
    const { client, calls } = fakeClient({ data: null });
    expect(await isAdminUser({ id: 'u', app_metadata: { is_admin: true } }, client)).toBe(true);
    expect(calls).toHaveLength(0);
  });

  it('sin usuario devuelve false', async () => {
    const { client, calls } = fakeClient({ data: { user_id: 'u' } });
    expect(await isAdminUser(null, client)).toBe(false);
    expect(await isAdminUser(undefined, client)).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it('si hay fila en admin_users devuelve true', async () => {
    const { client, calls } = fakeClient({ data: { user_id: 'u' } });
    expect(await isAdminUser({ id: 'u' }, client)).toBe(true);
    expect(calls).toEqual([{ table: 'admin_users', column: 'user_id', value: 'u' }]);
  });

  it('si no hay fila devuelve false', async () => {
    const { client } = fakeClient({ data: null });
    expect(await isAdminUser({ id: 'u', app_metadata: { is_admin: 'true' } }, client)).toBe(false);
  });

  it('si el cliente lanza devuelve false', async () => {
    const client: SupabaseLike = { from() { throw new Error('sin red'); } };
    expect(await isAdminUser({ id: 'u' }, client)).toBe(false);
  });

  it('si la consulta da error devuelve false', async () => {
    const { client } = fakeClient({ error: { message: 'x' } });
    expect(await isAdminUser({ id: 'u' }, client)).toBe(false);
  });
});
