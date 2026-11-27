import { describe, it, expect } from 'vitest';
import { streamerCounts, talkingChannels, ignoredCount } from './home';

describe('streamerCounts', () => {
  it('cuenta activos sobre el total', () => {
    expect(streamerCounts([{ enabled: true }, { enabled: false }, { enabled: true }])).toEqual({ active: 2, total: 3 });
  });
  it('lista vacía', () => {
    expect(streamerCounts([])).toEqual({ active: 0, total: 0 });
  });
});

describe('talkingChannels', () => {
  it('cuenta todo lo que no es off', () => {
    expect(
      talkingChannels([{ mode: 'off' }, { mode: 'passive' }, { mode: 'helpful' }, { mode: 'chatty' }, { mode: 'off' }]),
    ).toBe(3);
  });
});

describe('ignoredCount', () => {
  const base = {
    total: 0, responded: 0, skipped_filter: 0, skipped_classifier: 0, skipped_human_replied: 0, error: 0, responseRate: 0,
  };
  it('suma las tres formas de no hablar y nada más', () => {
    expect(
      ignoredCount({ ...base, responded: 14, skipped_filter: 200, skipped_classifier: 25, skipped_human_replied: 5, error: 3 }),
    ).toBe(230);
  });
  it('tolera campos ausentes', () => {
    expect(ignoredCount({ ...base, skipped_filter: undefined as unknown as number, skipped_classifier: 2 })).toBe(2);
  });
});
