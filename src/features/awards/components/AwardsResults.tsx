import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Category } from '../types';
import { fetchDashboardStats, resetAllVotes } from '../lib/adminStats';
import { buildAwardsResults, type DashboardStats } from '../lib/awardsResults';

const REFRESH_MS = 15_000;

interface AwardsResultsProps {
  categories: Category[];
  /** Si es false (pestaña oculta) no se pide nada ni corre el refresco. */
  active?: boolean;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));
const clock = (d: Date) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const votes = (n: number) => (n === 1 ? '1 voto' : `${n} votos`);

/** Barra de proporción. Es solo apoyo visual: el número siempre está escrito al lado. */
function Bar({ percent, strong = false }: { percent: number; strong?: boolean }) {
  return (
    <div className="h-1 w-full overflow-hidden rounded-full bg-[#1f1f23]" aria-hidden="true">
      <div
        className={`h-full rounded-full ${strong ? 'bg-[#ececef]' : 'bg-[#6e6e78]'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export default function AwardsResults({ categories, active = true }: AwardsResultsProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetMsg, setResetMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Solo se aplica la respuesta del último pedido (y nada después de desmontar).
  const lastRequest = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const load = useCallback(async () => {
    const id = ++lastRequest.current;
    try {
      const next = await fetchDashboardStats();
      if (!alive.current || id !== lastRequest.current) return;
      setStats(next);
      setLoadError(null);
      setUpdatedAt(new Date());
    } catch (err) {
      if (!alive.current || id !== lastRequest.current) return;
      setLoadError(errorText(err));
    }
  }, []);

  // Pide al mostrarse y luego cada 15 s. Al ocultar la pestaña o salir de la página se limpia.
  useEffect(() => {
    if (!active) return;
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [active, load]);

  const view = useMemo(() => (stats ? buildAwardsResults(stats, categories) : null), [stats, categories]);

  async function handleReset() {
    const answer = window.prompt(
      'Se van a borrar todos los votos de Awards. Antes de borrar se guarda una copia.\n\nEscribe BORRAR para confirmar:',
    );
    if (answer === null) return;
    if (answer.trim() !== 'BORRAR') {
      setResetMsg({ ok: false, text: 'No se borró nada: para confirmar hay que escribir BORRAR.' });
      return;
    }
    setResetting(true);
    setResetMsg(null);
    const result = await resetAllVotes();
    if (!alive.current) return;
    setResetting(false);
    if (result.ok) {
      setResetMsg({ ok: true, text: `Votos borrados. Se guardó una copia de ${votes(result.archived)}.` });
      void load();
    } else {
      setResetMsg({ ok: false, text: `No se pudieron borrar los votos: ${result.error}` });
    }
  }

  if (!view) {
    if (loadError) return <p className="adm-error" role="alert">No se pudieron cargar los votos: {loadError}</p>;
    return <p className="adm-empty">Cargando…</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="adm-desc">
          Se actualiza cada 15 segundos
          {updatedAt && <> · última vez a las <span className="adm-mono">{clock(updatedAt)}</span></>}
        </p>
        {loadError && (
          <p className="adm-error" role="alert">No se pudo actualizar: {loadError}. Se muestran los últimos datos.</p>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="adm-card">
          <p className="adm-label">Votos totales</p>
          <p className="adm-num">{view.totalVotes}</p>
        </div>
        <div className="adm-card">
          <p className="adm-label">Votantes únicos</p>
          <p className="adm-num">{view.uniqueVoters}</p>
        </div>
        <div className="adm-card min-w-0">
          <p className="adm-label">Nominado más votado</p>
          <p className="mt-1 truncate text-[15px] font-semibold" title={view.topNominee}>{view.topNominee}</p>
          <p className="adm-mono">{votes(view.topNomineeCount)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <section className="adm-card">
            <h2 className="mb-3">Votos por categoría</h2>
            {view.categoryPerformance.length === 0 ? (
              <p className="adm-empty">Todavía no hay votos.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {view.categoryPerformance.map((c) => (
                  <li key={c.categoryId} className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="truncate text-[#ececef]">{c.name}</span>
                      <span className="flex-none tabular-nums">
                        {c.votes} <span className="text-[#6e6e78]">· {c.percent}%</span>
                      </span>
                    </div>
                    <Bar percent={c.percent} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="adm-card px-0 pb-0">
            <h2 className="mb-2 px-[14px]">Ranking global</h2>
            {view.ranking.length === 0 ? (
              <p className="adm-empty px-[14px]">Todavía no hay votos.</p>
            ) : (
              <div className="max-h-[450px] overflow-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 bg-[#111113] text-xs text-[#6e6e78]">
                    <tr>
                      <th scope="col" className="w-10 px-[14px] py-2 font-medium">#</th>
                      <th scope="col" className="py-2 pr-3 font-medium">Nominado</th>
                      <th scope="col" className="py-2 pr-3 font-medium">Categoría</th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">Votos</th>
                      <th scope="col" className="py-2 pr-[14px] text-right font-medium">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.ranking.map((r) => (
                      <tr key={r.position} className="border-t border-[#1a1a1e]">
                        <td className="adm-mono px-[14px] py-2 text-[#6e6e78]">{r.position}</td>
                        <td className="py-2 pr-3 font-medium text-[#ececef]">{r.nominee}</td>
                        <td className="py-2 pr-3 text-[#a3a3ad]">{r.category}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{r.votes}</td>
                        <td className="py-2 pr-[14px] text-right tabular-nums text-[#6e6e78]">{r.percent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="adm-card">
            <h2 className="mb-2">Resumen</h2>
            {view.summary ? (
              <dl className="flex flex-col gap-3 text-[13px]">
                <div>
                  <dt className="adm-label">Categoría con más votos</dt>
                  <dd className="font-semibold">
                    {view.summary.topCategory}{' '}
                    <span className="font-normal text-[#a3a3ad]">({view.summary.topCategoryPercent}%)</span>
                  </dd>
                </div>
                <div>
                  <dt className="adm-label">Votos por votante</dt>
                  <dd className="font-semibold tabular-nums">{view.summary.votesPerVoter}</dd>
                </div>
              </dl>
            ) : (
              <p className="adm-empty">Sin datos todavía.</p>
            )}
          </section>

          <section className="adm-card">
            <h2 className="mb-1">Últimos votos</h2>
            {view.recent.length === 0 ? (
              <p className="adm-empty">Todavía no hay votos.</p>
            ) : (
              <ul className="max-h-[350px] overflow-y-auto">
                {view.recent.map((v, i) => (
                  <li key={`${v.createdAt}-${i}`} className="adm-row items-baseline py-2 text-[13px]">
                    <span className="adm-mono flex-none text-[#6e6e78]">{clock(new Date(v.createdAt))}</span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="text-[#ececef]">{v.nominee}</span>
                      <span className="text-[#6e6e78]"> en {v.category}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="adm-card flex flex-col items-start gap-2">
            <h2>Borrar votos</h2>
            <p className="adm-desc">
              Borra todos los votos del evento. Antes de borrar se guarda una copia. Pide escribir BORRAR para confirmar.
            </p>
            <button type="button" className="adm-btn-danger" disabled={resetting} onClick={() => void handleReset()}>
              {resetting ? 'Borrando…' : 'Borrar todos los votos'}
            </button>
            {resetMsg && (
              <p className={resetMsg.ok ? 'adm-desc' : 'adm-error'} role={resetMsg.ok ? 'status' : 'alert'}>
                {resetMsg.text}
              </p>
            )}
          </section>
        </div>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-[15px]">Resultados por categoría</h2>
        {view.standings.length === 0 ? (
          <p className="adm-empty">No hay categorías en el evento.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {view.standings.map((s) => (
              <article key={s.categoryId} className="adm-card flex min-w-0 flex-col gap-3">
                <header className="flex items-baseline justify-between gap-3 border-b border-[#1a1a1e] pb-2">
                  <h3 className="truncate text-[13px]" title={s.title}>{s.title}</h3>
                  <span className="adm-mono flex-none">{votes(s.totalVotes)}</span>
                </header>
                {s.nominees.length === 0 ? (
                  <p className="py-2 text-[13px] text-[#6e6e78]">Sin votos todavía.</p>
                ) : (
                  <ol className="flex max-h-[300px] flex-col gap-3 overflow-y-auto">
                    {s.nominees.map((n) => (
                      <li key={`${n.position}-${n.name}`} className="flex flex-col gap-1.5">
                        <div className="flex items-baseline gap-2 text-[13px]">
                          <span className="adm-mono w-5 flex-none text-[#6e6e78]">{n.position}</span>
                          <span
                            className={`min-w-0 flex-1 truncate ${n.leader ? 'font-semibold text-[#ececef]' : 'text-[#a3a3ad]'}`}
                            title={n.name}
                          >
                            {n.name}
                          </span>
                          {n.leader && <span className="flex-none text-xs text-[#a3a3ad]">va primero</span>}
                          <span className={`flex-none tabular-nums ${n.leader ? 'font-semibold' : 'text-[#a3a3ad]'}`}>
                            {n.votes}
                          </span>
                        </div>
                        <Bar percent={n.percent} strong={n.leader} />
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
