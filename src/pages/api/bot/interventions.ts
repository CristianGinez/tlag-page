import type { APIRoute } from 'astro';
import { ConvexHttpClient } from 'convex/browser';
import { requireBotAdmin, json } from '@/features/bot-admin/lib/botApiAuth';
import { isDecision } from '@/features/bot-admin/lib/activity';

export const prerender = false;

const CONVEX_URL = import.meta.env.PUBLIC_CONVEX_URL as string;

export const GET: APIRoute = async (context) => {
  const auth = await requireBotAdmin(context);
  if (!auth.ok) return auth.response;

  const params = context.url.searchParams;
  const decision = params.get('decision');
  if (decision !== null && !isDecision(decision)) {
    return json({ error: 'Decisión inválida' }, 400);
  }
  const cursor = params.get('cursor');

  const convex = new ConvexHttpClient(CONVEX_URL);
  (convex as any).setAdminAuth(import.meta.env.CONVEX_DEPLOY_KEY);

  try {
    const result = await convex.query('interventions:recent' as any, {
      ...(decision ? { decisions: [decision] } : {}),
      paginationOpts: { numItems: 50, cursor: cursor || null },
    });
    return json({ ok: true, result });
  } catch (err: any) {
    console.error('[api/bot/interventions]', err?.message ?? err);
    return json({ error: err.message ?? String(err) }, 500);
  }
};
