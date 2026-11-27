import { describe, it, expect } from 'vitest';
import { decisionLabel, relativeTime, liveDuration, isDecision, DECISIONS } from './activity';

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
