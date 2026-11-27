import { supabase } from '@/features/auth/lib/supabase';
import type { DashboardStats } from './awardsResults';

/**
 * Estadísticas de votos (RPC `get_admin_stats`, con la sesión del usuario). Son privadas:
 * se piden solo en el cliente. Lanza un Error con el mensaje de Supabase si falla.
 */
export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data, error } = await supabase.rpc('get_admin_stats');
  if (error) throw new Error(error.message);
  return (data ?? {}) as DashboardStats;
}

/** Versión del panel viejo de `/admin`: devuelve null si falla. Se va con ese panel. */
export async function getDashboardStats() {
  const { data, error } = await supabase.rpc('get_admin_stats');
  if (error) {
    console.error('Error cargando stats:', error);
    return null;
  }
  return data;
}

const EDGE_RESET_URL = `${import.meta.env.PUBLIC_SUPABASE_URL}/functions/v1/admin-reset-votes`;

export type ResetVotesResult = { ok: true; archived: number } | { ok: false; error: string };

/**
 * Borra todos los votos. La Edge Function `admin-reset-votes` exige JWT de admin y
 * guarda una copia de los votos antes de borrarlos.
 */
export async function resetAllVotes(): Promise<ResetVotesResult> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { ok: false, error: 'Tu sesión expiró. Vuelve a iniciar sesión.' };

  try {
    const res = await fetch(EDGE_RESET_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? `Error ${res.status}` };
    return { ok: true, archived: Number(data.archived) || 0 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
