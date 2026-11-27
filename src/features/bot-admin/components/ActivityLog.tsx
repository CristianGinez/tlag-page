import { useCallback, useEffect, useRef, useState } from 'react';
import type { BotInterventionLog, Decision } from '../types';
import { botGet } from '../lib/botApi';
import { DECISIONS, decisionLabel } from '../lib/activity';

type Page = { page: BotInterventionLog[]; isDone: boolean; continueCursor: string };

// Las dos "decidió no hablar" solo se distinguen en el filtro.
const FILTER_SUFFIX: Partial<Record<Decision, string>> = {
  skipped_filter: ' (filtro)',
  skipped_classifier: ' (clasificador)',
};

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

const timeFmt = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const fullFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'full', timeStyle: 'medium' });

function buildPath(decision: string, cursor: string | null) {
  const params = new URLSearchParams();
  if (decision) params.set('decision', decision);
  if (cursor) params.set('cursor', cursor);
  const qs = params.toString();
  return qs ? `interventions?${qs}` : 'interventions';
}

export default function ActivityLog() {
  const [decision, setDecision] = useState('');
  const [rows, setRows] = useState<BotInterventionLog[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedOnce, setLoadedOnce] = useState(false);
  // Identifica la petición vigente: las respuestas de un filtro anterior se ignoran.
  const requestId = useRef(0);

  const fetchPage = useCallback(async (filter: string, from: string | null, append: boolean) => {
    const id = ++requestId.current;
    if (append) setLoadingMore(true); else setLoading(true);
    setError(null);
    try {
      const res = await botGet<Page>(buildPath(filter, from));
      if (id !== requestId.current) return;
      setRows((prev) => {
        if (!append) return res.page;
        const seen = new Set(prev.map((r) => r._id));
        return [...prev, ...res.page.filter((r) => !seen.has(r._id))];
      });
      setCursor(res.continueCursor);
      setIsDone(res.isDone);
      setLoadedOnce(true);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(errorText(err));
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    setRows([]);
    setCursor(null);
    setIsDone(false);
    void fetchPage(decision, null, false);
  }, [decision, fetchPage]);

  if (loading && !loadedOnce) return <p className="adm-empty">Cargando…</p>;
  if (error && !loadedOnce) {
    return <p className="adm-error">No se pudieron cargar los datos: {error}</p>;
  }

  const filter = (
    <div className="flex items-center gap-2">
      <label className="adm-label" htmlFor="activity-filter">Decisión</label>
      <select
        id="activity-filter"
        className="adm-input w-auto"
        value={decision}
        onChange={(e) => setDecision(e.target.value)}
      >
        <option value="">Todas</option>
        {DECISIONS.map((d) => (
          <option key={d} value={d}>{decisionLabel(d)}{FILTER_SUFFIX[d] ?? ''}</option>
        ))}
      </select>
    </div>
  );

  const loadMore = !isDone && (
    <div>
      <button
        type="button"
        className="adm-btn-ghost"
        disabled={loading || loadingMore || cursor === null}
        onClick={() => void fetchPage(decision, cursor, true)}
      >
        {loadingMore ? 'Cargando…' : 'Cargar más'}
      </button>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {filter}

      {error && <p className="adm-error" role="alert">No se pudo cargar: {error}</p>}

      {loading ? (
        <p className="adm-empty">Cargando…</p>
      ) : rows.length === 0 ? (
        isDone ? (
          <p className="adm-empty">Todavía no hay actividad</p>
        ) : (
          <p className="adm-empty">
            No hay coincidencias entre lo más reciente. Carga más para seguir buscando.
          </p>
        )
      ) : (
        <div className="adm-card py-0">
          {rows.map((r) => (
            <div key={r._id} className="adm-row items-baseline flex-wrap">
              <span className="adm-mono flex-none" title={fullFmt.format(r.ts)}>
                {timeFmt.format(r.ts)}
              </span>
              <span className="flex-none font-semibold">#{r.channelName ?? r.channelId}</span>
              <span className="flex-none">{decisionLabel(r.decision)}</span>
              {r.confidence != null && (
                <span className="adm-mono flex-none">{Math.round(r.confidence * 100)}%</span>
              )}
              {r.reason && (
                <span className="adm-desc min-w-0 flex-1 basis-full md:basis-0">{r.reason}</span>
              )}
            </div>
          ))}
        </div>
      )}

      {loadMore}
    </div>
  );
}
