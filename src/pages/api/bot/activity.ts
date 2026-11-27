import type { APIRoute } from 'astro';
import { ConvexHttpClient } from 'convex/browser';
import { requireBotAdmin, json } from '@/features/bot-admin/lib/botApiAuth';
import { collectRecent } from '@/features/bot-admin/lib/activity';
import type { BotActivity, BotInterventionLog } from '@/features/bot-admin/types';

export const prerender = false;

const CONVEX_URL = import.meta.env.PUBLIC_CONVEX_URL as string;

export const GET: APIRoute = async (context) => {
  const auth = await requireBotAdmin(context);
  if (!auth.ok) return auth.response;

  const convex = new ConvexHttpClient(CONVEX_URL);
  (convex as any).setAdminAuth(import.meta.env.CONVEX_DEPLOY_KEY);

  try {
    const [recent, latest, stats] = await Promise.all([
      collectRecent<BotInterventionLog>(
        (cursor) =>
          convex.query('interventions:recent' as any, {
            decisions: ['responded', 'error'],
            paginationOpts: { numItems: 8, cursor },
          }) as Promise<any>,
        8,
        5,
      ),
      convex.query('interventions:recent' as any, {
        paginationOpts: { numItems: 1, cursor: null },
      }),
      convex.query('interventions:stats24h' as any, {}),
    ]);
    const result: BotActivity = {
      latestTs: latest.page[0]?.ts ?? null,
      recent,
      stats,
    };
    return json({ ok: true, result });
  } catch (err: any) {
    console.error('[api/bot/activity]', err?.message ?? err);
    return json({ error: err.message ?? String(err) }, 500);
  }
};
