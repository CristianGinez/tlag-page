import type { APIRoute } from 'astro';
import { createServiceClient } from '@/features/auth/lib/supabase';
import { sendChangelogToDiscord } from '@/features/admin/lib/discord';
import { invalidateCache } from '@/shared/lib/cache';

export const prerender = false;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

// Las sesiones PKCE viven en localStorage, no en cookies: el token llega en Authorization.
async function requireAdmin(context: Parameters<APIRoute>[0]) {
  const authHeader = context.request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) return null;

  const serviceSupabase = createServiceClient();
  const { data: { user } } = await serviceSupabase.auth.getUser(authHeader.slice(7));
  if (!user) return null;

  const { data } = await serviceSupabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  return data ? user : null;
}

/** Guarda una entrada en site_changelog y la publica en Discord (si Discord falla, se deshace el guardado). */
export const POST: APIRoute = async (context) => {
  const user = await requireAdmin(context);
  if (!user) return json({ error: 'No autorizado' }, 401);

  let body: { version?: unknown; notes?: unknown; imageUrl?: unknown };
  try {
    body = await context.request.json();
  } catch {
    return json({ error: 'Cuerpo inválido' }, 400);
  }

  const version = typeof body.version === 'string' ? body.version.trim() : '';
  const notes = typeof body.notes === 'string' ? body.notes : '';
  const imageUrl = typeof body.imageUrl === 'string' && body.imageUrl.trim() ? body.imageUrl.trim() : undefined;
  const changes = notes.split('\n').map((l) => l.trim()).filter(Boolean);

  if (!version) return json({ error: 'Falta la versión' }, 400);
  if (changes.length === 0) return json({ error: 'Faltan las notas' }, 400);
  if (imageUrl && !/^https:\/\//i.test(imageUrl)) return json({ error: 'La imagen debe ser un enlace https' }, 400);

  // Primero se guarda y después se envía: si Discord falla se borra la fila y reintentar es seguro.
  const db = createServiceClient();
  const { data: row, error } = await db
    .from('site_changelog')
    .insert({
      version,
      title: `Actualización v${version}`,
      body: changes.join('\n'),
      type: 'update',
      image: imageUrl ?? null,
    })
    .select('id')
    .single();
  if (error || !row) {
    console.error('[api/admin/changelog] site_changelog', error?.message);
    return json({ error: 'No se pudo guardar en la web' }, 500);
  }

  const sent = await sendChangelogToDiscord(version, changes, imageUrl);
  if (!sent) {
    const { error: delError } = await db.from('site_changelog').delete().eq('id', row.id);
    if (delError) console.error('[api/admin/changelog] rollback', delError.message);
    return json({ error: 'No se pudo enviar a Discord' }, 502);
  }

  await invalidateCache('feed:changelog:5');
  return json({ ok: true });
};
