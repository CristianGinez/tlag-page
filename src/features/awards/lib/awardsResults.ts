/**
 * Cálculos del panel de resultados de Awards, a partir del RPC `get_admin_stats`.
 * Reproduce lo que mostraba el panel viejo de `/admin`: mismas fórmulas, mismo orden
 * (el que devuelve el RPC) y mismos textos de reemplazo cuando falta algo.
 * Sin dependencias de Supabase, para poder probarlo en vitest.
 */

interface CategoryCount {
  category_id: string;
  c: number;
}

interface NomineeCount {
  category_id: string;
  nominee_name: string;
  c: number;
}

interface RecentVote {
  nominee_name: string;
  category_id: string;
  created_at: string;
}

/** Respuesta de `get_admin_stats`. El RPC no está en el repo: todo se trata como opcional. */
export interface DashboardStats {
  total_votes?: number | null;
  unique_voters?: number | null;
  top_nominee?: string | null;
  top_nominee_count?: number | null;
  category_breakdown?: CategoryCount[] | null;
  nominee_breakdown?: NomineeCount[] | null;
  recent_votes?: RecentVote[] | null;
}

export interface CategoryRef {
  id: string;
  title: string;
}

export interface AwardsResultsView {
  totalVotes: number;
  uniqueVoters: number;
  topNominee: string;
  topNomineeCount: number;
  /** Votos de cada categoría sobre el total (% redondeado). */
  categoryPerformance: { categoryId: string; name: string; votes: number; percent: number }[];
  /** Todos los nominados, sobre el total de votos (% con un decimal). */
  ranking: { position: number; nominee: string; category: string; votes: number; percent: string }[];
  /** Null si el RPC no trajo `category_breakdown`. */
  summary: { topCategory: string; topCategoryPercent: number; votesPerVoter: string } | null;
  recent: { nominee: string; categoryId: string; category: string; createdAt: string }[];
  /** Una entrada por categoría del evento; % de cada nominado sobre el total de su categoría. */
  standings: {
    categoryId: string;
    title: string;
    totalVotes: number;
    nominees: { position: number; name: string; votes: number; percent: number; leader: boolean }[];
  }[];
}

export function buildAwardsResults(stats: DashboardStats, categories: CategoryRef[]): AwardsResultsView {
  const totalVotes = stats.total_votes || 0;
  const uniqueVoters = stats.unique_voters || 0;
  const titleOf = (id: string) => categories.find((c) => String(c.id) === String(id))?.title;

  const categoryBreakdown = stats.category_breakdown ?? [];
  const nomineeBreakdown = stats.nominee_breakdown ?? [];

  const categoryPerformance = categoryBreakdown.map((item) => ({
    categoryId: String(item.category_id),
    name: titleOf(item.category_id) ?? `ID: ${item.category_id}`,
    votes: item.c,
    percent: totalVotes > 0 ? Math.round((item.c / totalVotes) * 100) : 0,
  }));

  const ranking = nomineeBreakdown.map((item, index) => ({
    position: index + 1,
    nominee: item.nominee_name,
    category: titleOf(item.category_id) ?? String(item.category_id),
    votes: item.c,
    percent: totalVotes > 0 ? ((item.c / totalVotes) * 100).toFixed(1) : '0',
  }));

  let summary: AwardsResultsView['summary'] = null;
  if (stats.category_breakdown) {
    const top = categoryBreakdown[0];
    summary = {
      topCategory: top ? (titleOf(top.category_id) ?? String(top.category_id)) : '---',
      topCategoryPercent: top && totalVotes > 0 ? Math.round((top.c / totalVotes) * 100) : 0,
      votesPerVoter: uniqueVoters > 0 ? (totalVotes / uniqueVoters).toFixed(1) : '0',
    };
  }

  const recent = (stats.recent_votes ?? []).map((v) => ({
    nominee: v.nominee_name,
    categoryId: String(v.category_id),
    category: titleOf(v.category_id) ?? String(v.category_id),
    createdAt: v.created_at,
  }));

  const standings = categories.map((cat) => {
    // sort es estable: los empates quedan en el orden del RPC.
    const own = nomineeBreakdown
      .filter((n) => String(n.category_id) === String(cat.id))
      .sort((a, b) => b.c - a.c);
    const catTotal = own.reduce((sum, n) => sum + n.c, 0);
    return {
      categoryId: String(cat.id),
      title: cat.title,
      totalVotes: catTotal,
      nominees: own.map((n, idx) => ({
        position: idx + 1,
        name: n.nominee_name,
        votes: n.c,
        percent: catTotal > 0 ? (n.c / catTotal) * 100 : 0,
        leader: idx === 0 && n.c > 0,
      })),
    };
  });

  return {
    totalVotes,
    uniqueVoters,
    topNominee: stats.top_nominee || '---',
    topNomineeCount: stats.top_nominee_count || 0,
    categoryPerformance,
    ranking,
    summary,
    recent,
    standings,
  };
}
