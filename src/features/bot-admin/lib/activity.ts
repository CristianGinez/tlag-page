import type { BotActivity, Decision } from '../types';

export const DECISIONS: readonly Decision[] = [
  'responded',
  'skipped_filter',
  'skipped_classifier',
  'skipped_human_replied',
  'error',
];

export function isDecision(x: unknown): x is Decision {
  return typeof x === 'string' && (DECISIONS as readonly string[]).includes(x);
}

const LABELS: Record<Decision, string> = {
  responded: 'respondió',
  skipped_filter: 'decidió no hablar',
  skipped_classifier: 'decidió no hablar',
  skipped_human_replied: 'un humano respondió antes',
  error: 'error',
};

export function decisionLabel(d: Decision): string {
  return LABELS[d];
}

const MIN = 60_000;
const H = 60 * MIN;
const D = 24 * H;

export function relativeTime(ts: number, now: number): string {
  const diff = now - ts;
  if (diff < MIN) return 'hace un momento';
  if (diff < H) return `hace ${Math.floor(diff / MIN)} min`;
  if (diff < D) return `hace ${Math.floor(diff / H)} h`;
  const days = Math.floor(diff / D);
  return days === 1 ? 'hace 1 día' : `hace ${days} días`;
}

export function liveDuration(startedAt: number, now: number): string {
  const total = Math.max(1, Math.floor((now - startedAt) / MIN));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Junta filas página a página (la consulta filtra después de leer una ventana, así que puede devolver páginas cortas). */
export async function collectRecent<T>(
  fetchPage: (cursor: string | null) => Promise<{ page: T[]; isDone: boolean; continueCursor: string }>,
  want: number,
  maxPages: number,
): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < maxPages; i++) {
    const res = await fetchPage(cursor);
    rows.push(...res.page);
    if (rows.length >= want || res.isDone) break;
    cursor = res.continueCursor;
  }
  return rows.slice(0, want);
}

const STAT_KEYS = [
  'total', 'responded', 'skipped_filter', 'skipped_classifier',
  'skipped_human_replied', 'error', 'responseRate',
] as const;

/** Arma la respuesta de /api/bot/activity con forma fija aunque Convex devuelva algo inesperado. */
export function normalizeActivity(latest: unknown, recent: unknown, stats: unknown): BotActivity {
  const page = (latest as { page?: unknown } | null | undefined)?.page;
  const ts = Array.isArray(page) ? (page[0] as { ts?: unknown } | undefined)?.ts : undefined;
  const src = (stats && typeof stats === 'object' ? stats : {}) as Record<string, unknown>;
  const out = {} as Record<(typeof STAT_KEYS)[number], number>;
  for (const k of STAT_KEYS) out[k] = typeof src[k] === 'number' ? (src[k] as number) : 0;
  return {
    latestTs: typeof ts === 'number' ? ts : null,
    recent: Array.isArray(recent) ? (recent as BotActivity['recent']) : [],
    stats: out,
  };
}
