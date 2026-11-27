import type { APIRoute } from 'astro';
import { ConvexHttpClient } from 'convex/browser';
import { requireBotAdmin, json } from '@/features/bot-admin/lib/botApiAuth';

export const prerender = false;

const CONVEX_URL = import.meta.env.PUBLIC_CONVEX_URL as string;

export const GET: APIRoute = async (context) => {
  const auth = await requireBotAdmin(context);
  if (!auth.ok) return auth.response;

  const convex = new ConvexHttpClient(CONVEX_URL);
  (convex as any).setAdminAuth(import.meta.env.CONVEX_DEPLOY_KEY);

  try {
    const result = await convex.query('streamAnnouncer:listActive' as any, {});
    return json({ ok: true, result });
  } catch (err: any) {
    console.error('[api/bot/live]', err?.message ?? err);
    return json({ error: err.message ?? String(err) }, 500);
  }
};
