import { describe, expect, it } from 'vitest';
import { buildAwardsResults, type DashboardStats } from './awardsResults';

const categories = [
  { id: 'clip', title: 'Mejor clip' },
  { id: 'meme', title: 'Mejor meme' },
  { id: 'vacia', title: 'Sin votos' },
];

// Datos con la forma que devuelve el RPC get_admin_stats (el orden lo decide el RPC).
const stats: DashboardStats = {
  total_votes: 10,
  unique_voters: 4,
  top_nominee: 'Ana',
  top_nominee_count: 5,
  category_breakdown: [
    { category_id: 'clip', c: 7 },
    { category_id: 'meme', c: 2 },
    { category_id: 'borrada', c: 1 },
  ],
  nominee_breakdown: [
    { category_id: 'clip', nominee_name: 'Ana', c: 5 },
    { category_id: 'meme', nominee_name: 'Beto', c: 2 },
    { category_id: 'clip', nominee_name: 'Caro', c: 2 },
    { category_id: 'borrada', nominee_name: 'Dani', c: 1 },
  ],
  recent_votes: [
    { nominee_name: 'Ana', category_id: 'clip', created_at: '2026-11-27T20:15:00Z' },
    { nominee_name: 'Dani', category_id: 'borrada', created_at: '2026-11-27T20:10:00Z' },
  ],
};

describe('buildAwardsResults', () => {
  it('KPIs: votos totales, votantes únicos y nominado más votado', () => {
    const r = buildAwardsResults(stats, categories);
    expect(r.totalVotes).toBe(10);
    expect(r.uniqueVoters).toBe(4);
    expect(r.topNominee).toBe('Ana');
    expect(r.topNomineeCount).toBe(5);
  });

  it('KPIs vacíos: ceros y "---" como en /admin', () => {
    const r = buildAwardsResults({}, categories);
    expect(r.totalVotes).toBe(0);
    expect(r.uniqueVoters).toBe(0);
    expect(r.topNominee).toBe('---');
    expect(r.topNomineeCount).toBe(0);
  });

  it('rendimiento por categoría: orden del RPC, % redondeado sobre el total, "ID: x" si no existe', () => {
    const r = buildAwardsResults(stats, categories);
    expect(r.categoryPerformance).toEqual([
      { categoryId: 'clip', name: 'Mejor clip', votes: 7, percent: 70 },
      { categoryId: 'meme', name: 'Mejor meme', votes: 2, percent: 20 },
      { categoryId: 'borrada', name: 'ID: borrada', votes: 1, percent: 10 },
    ]);
  });

  it('ranking global: orden del RPC, % con un decimal sobre el total, id crudo si no existe', () => {
    const r = buildAwardsResults(stats, categories);
    expect(r.ranking).toEqual([
      { position: 1, nominee: 'Ana', category: 'Mejor clip', votes: 5, percent: '50.0' },
      { position: 2, nominee: 'Beto', category: 'Mejor meme', votes: 2, percent: '20.0' },
      { position: 3, nominee: 'Caro', category: 'Mejor clip', votes: 2, percent: '20.0' },
      { position: 4, nominee: 'Dani', category: 'borrada', votes: 1, percent: '10.0' },
    ]);
  });

  it('resumen: la primera categoría del RPC y votos por votante con un decimal', () => {
    const r = buildAwardsResults(stats, categories);
    expect(r.summary).toEqual({ topCategory: 'Mejor clip', topCategoryPercent: 70, votesPerVoter: '2.5' });
  });

  it('resumen sin categorías: "---", 0 % y 0 votos por votante', () => {
    const r = buildAwardsResults({ category_breakdown: [] }, categories);
    expect(r.summary).toEqual({ topCategory: '---', topCategoryPercent: 0, votesPerVoter: '0' });
  });

  it('resumen ausente si el RPC no trae category_breakdown', () => {
    expect(buildAwardsResults({}, categories).summary).toBeNull();
  });

  it('sin votos no aparece NaN en ningún porcentaje', () => {
    const r = buildAwardsResults(
      {
        total_votes: 0,
        unique_voters: 0,
        category_breakdown: [{ category_id: 'clip', c: 0 }],
        nominee_breakdown: [{ category_id: 'clip', nominee_name: 'Ana', c: 0 }],
      },
      categories,
    );
    expect(r.categoryPerformance[0].percent).toBe(0);
    expect(r.ranking[0].percent).toBe('0');
    expect(r.summary?.topCategoryPercent).toBe(0);
    expect(r.standings[0].nominees[0]).toMatchObject({ percent: 0, leader: false });
  });

  it('feed reciente: nominado, categoría (título o id) y fecha', () => {
    const r = buildAwardsResults(stats, categories);
    expect(r.recent).toEqual([
      { nominee: 'Ana', categoryId: 'clip', category: 'Mejor clip', createdAt: '2026-11-27T20:15:00Z' },
      { nominee: 'Dani', categoryId: 'borrada', category: 'borrada', createdAt: '2026-11-27T20:10:00Z' },
    ]);
  });

  it('resultados por categoría: una por categoría del evento, total = suma de sus nominados, orden por votos', () => {
    const r = buildAwardsResults(stats, categories);
    expect(r.standings.map((s) => s.categoryId)).toEqual(['clip', 'meme', 'vacia']);

    const clip = r.standings[0];
    expect(clip.title).toBe('Mejor clip');
    expect(clip.totalVotes).toBe(7);
    expect(clip.nominees).toEqual([
      { position: 1, name: 'Ana', votes: 5, percent: (5 / 7) * 100, leader: true },
      { position: 2, name: 'Caro', votes: 2, percent: (2 / 7) * 100, leader: false },
    ]);

    expect(r.standings[2]).toEqual({ categoryId: 'vacia', title: 'Sin votos', totalVotes: 0, nominees: [] });
  });

  it('resultados por categoría: los empates conservan el orden del RPC', () => {
    const r = buildAwardsResults(
      {
        nominee_breakdown: [
          { category_id: 'meme', nominee_name: 'X', c: 1 },
          { category_id: 'meme', nominee_name: 'Y', c: 3 },
          { category_id: 'meme', nominee_name: 'Z', c: 1 },
        ],
      },
      categories,
    );
    expect(r.standings[1].nominees.map((n) => n.name)).toEqual(['Y', 'X', 'Z']);
  });

  it('agrupa aunque el RPC devuelva el id de categoría como número', () => {
    const r = buildAwardsResults(
      { nominee_breakdown: [{ category_id: 2 as unknown as string, nominee_name: 'Ana', c: 1 }] },
      [{ id: '2', title: 'Dos' }],
    );
    expect(r.standings[0].nominees).toHaveLength(1);
    expect(r.ranking[0].category).toBe('Dos');
  });

  it('listas nulas del RPC dan listas vacías', () => {
    const r = buildAwardsResults(
      { category_breakdown: null, nominee_breakdown: null, recent_votes: null },
      categories,
    );
    expect(r.categoryPerformance).toEqual([]);
    expect(r.ranking).toEqual([]);
    expect(r.recent).toEqual([]);
    expect(r.standings.every((s) => s.nominees.length === 0)).toBe(true);
  });
});
