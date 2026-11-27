import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/features/auth/lib/supabase';

/**
 * GET a `/api/bot/<path>` con el token de la sesión.
 *
 * Los datos del bot NO se leen en SSR: las páginas de admin comprueban el
 * acceso en el cliente, así que todo lo que se renderiza en el servidor
 * queda en el HTML para cualquiera. Las APIs exigen Bearer + admin.
 */
export async function botGet<T>(path: string): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`/api/bot/${path}`, {
    headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(body.error ?? `Error ${res.status}`);
  return body.result as T;
}

/** Carga datos del bot al montar el componente; `reload` vuelve a pedirlos. */
export function useBotData<T>(path: string, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await botGet<T>(path));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, loading, loadError, reload };
}
