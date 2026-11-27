import { supabase } from '@/features/auth/lib/supabase';

/** Lo mínimo del cliente de Supabase que usa el chequeo (permite inyectar uno falso en los tests). */
export interface SupabaseLike {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<{ data: unknown; error: unknown }>;
      };
    };
  };
}

// La firma de índice deja pasar el `User` de Supabase (su `UserAppMetadata` no declara `is_admin`).
type MaybeAdmin = { id: string; app_metadata?: { is_admin?: unknown; [key: string]: unknown } } | null | undefined;

/**
 * El claim `app_metadata.is_admin` es solo un atajo; la fuente de verdad es `admin_users`.
 * Cualquier error cuenta como "no admin".
 */
export async function isAdminUser(
  user: MaybeAdmin,
  client: SupabaseLike = supabase as unknown as SupabaseLike,
): Promise<boolean> {
  if (!user) return false;
  if (user.app_metadata?.is_admin === true) return true;
  try {
    const { data, error } = await client
      .from('admin_users')
      .select('user_id')
      .eq('user_id', user.id)
      .maybeSingle();
    return !error && data != null;
  } catch {
    return false;
  }
}
