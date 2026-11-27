import { describe, it, expect } from 'vitest';
import { decisionLabel, relativeTime, liveDuration, isDecision, DECISIONS, collectRecent, normalizeActivity } from './activity';

const MIN = 60_000, H = 60 * MIN, D = 24 * H, NOW = 1_800_000_000_000;

describe('decisionLabel', () => {
  it('usa lenguaje simple', () => {
    expect(decisionLabel('responded')).toBe('respondió');
    expect(decisionLabel('skipped_filter')).toBe('decidió no hablar');
    expect(decisionLabel('skipped_classifier')).toBe('decidió no hablar');
    expect(decisionLabel('skipped_human_replied')).toBe('un humano respondió antes');
    expect(decisionLabel('error')).toBe('error');
  });
});

describe('isDecision', () => {
  it('acepta las cinco y nada más', () => {
    for (const d of DECISIONS) expect(isDecision(d)).toBe(true);
    expect(isDecision('borrar_todo')).toBe(false);
    expect(isDecision(undefined)).toBe(false);
  });
});

describe('relativeTime', () => {
  it.each([
    [NOW - 20_000, 'hace un momento'],
    [NOW - 3 * MIN, 'hace 3 min'],
    [NOW - 59 * MIN, 'hace 59 min'],
    [NOW - 2 * H, 'hace 2 h'],
    [NOW - 1 * D, 'hace 1 día'],
    [NOW - 2 * D - H, 'hace 2 días'],
    [NOW + 5 * MIN, 'hace un momento'], // reloj desfasado: nunca "en el futuro"
  ])('%i → %s', (ts, txt) => expect(relativeTime(ts, NOW)).toBe(txt));
});

describe('liveDuration', () => {
  it.each([
    [NOW - 15 * MIN, '15 min'],
    [NOW - 80 * MIN, '1 h 20 min'],
    [NOW - 2 * H, '2 h'],
    [NOW - 30_000, '1 min'],
  ])('%i → %s', (start, txt) => expect(liveDuration(start, NOW)).toBe(txt));
});

describe('collectRecent', () => {
  type P = { page: number[]; isDone: boolean; continueCursor: string };
  const pager = (pages: P[]) => {
    let i = 0;
    const calls: (string | null)[] = [];
    const fetchPage = async (cursor: string | null) => {
      calls.push(cursor);
      return pages[Math.min(i++, pages.length - 1)];
    };
    return { fetchPage, calls };
  };

  it('para al juntar las filas pedidas y recorta', async () => {
    const { fetchPage, calls } = pager([
      { page: [1, 2, 3, 4, 5], isDone: false, continueCursor: 'a' },
      { page: [6, 7, 8, 9, 10], isDone: false, continueCursor: 'b' },
      { page: [11], isDone: false, continueCursor: 'c' },
    ]);
    expect(await collectRecent(fetchPage, 8, 5)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(calls).toEqual([null, 'a']);
  });

  it('para en isDone', async () => {
    const { fetchPage, calls } = pager([
      { page: [1], isDone: false, continueCursor: 'a' },
      { page: [2], isDone: true, continueCursor: 'b' },
    ]);
    expect(await collectRecent(fetchPage, 8, 5)).toEqual([1, 2]);
    expect(calls).toHaveLength(2);
  });

  it('para en maxPages aunque no termine', async () => {
    const { fetchPage, calls } = pager([{ page: [], isDone: false, continueCursor: 'x' }]);
    expect(await collectRecent(fetchPage, 8, 3)).toEqual([]);
    expect(calls).toHaveLength(3);
  });

  it('una primera página vacía con isDone=false sigue pidiendo', async () => {
    const { fetchPage } = pager([
      { page: [], isDone: false, continueCursor: 'a' },
      { page: [7], isDone: true, continueCursor: 'b' },
    ]);
    expect(await collectRecent(fetchPage, 8, 5)).toEqual([7]);
  });
});

describe('normalizeActivity', () => {
  it('rellena con valores por defecto si Convex devuelve formas inesperadas', () => {
    const r = normalizeActivity(undefined, null, undefined);
    expect(r.latestTs).toBeNull();
    expect(r.recent).toEqual([]);
    expect(r.stats).toEqual({
      total: 0, responded: 0, skipped_filter: 0, skipped_classifier: 0,
      skipped_human_replied: 0, error: 0, responseRate: 0,
    });
  });

  it('conserva los datos válidos y descarta contadores que no son números', () => {
    const rows = [{ _id: 'a' }] as any;
    const r = normalizeActivity({ page: [{ ts: 123 }] }, rows, { total: 4, responded: 3, error: 'x' });
    expect(r.latestTs).toBe(123);
    expect(r.recent).toBe(rows);
    expect(r.stats.total).toBe(4);
    expect(r.stats.responded).toBe(3);
    expect(r.stats.error).toBe(0);
  });

  it('latestTs es null si la página viene vacía o el ts no es número', () => {
    expect(normalizeActivity({ page: [] }, [], {}).latestTs).toBeNull();
    expect(normalizeActivity({ page: [{ ts: 'x' }] }, [], {}).latestTs).toBeNull();
  });
});
