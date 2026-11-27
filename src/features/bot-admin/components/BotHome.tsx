import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { BotActivity, ChannelConfig, LiveStream, ServerPersonality, TrackedStreamer } from '../types';
import { useBotData } from '../lib/botApi';
import { decisionLabel, liveDuration, relativeTime } from '../lib/activity';
import { ignoredCount, streamerCounts, talkingChannels } from '../lib/home';
import { PLATFORM_CLASS, PLATFORM_LABEL } from '../lib/platform';

/** "En vivo" y la actividad se vuelven a pedir cada minuto; el reloj de los "hace X" también. */
const REFRESH_MS = 60_000;

/** Elemento junto al título (slot `aside` del shell en `admin.astro`) donde va la última actividad. */
const HEAD_ASIDE_ID = 'bot-last-activity';

const timeFmt = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const dayTimeFmt = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
});
const fullFmt = new Intl.DateTimeFormat('es-AR', { dateStyle: 'full', timeStyle: 'medium' });

/** Hora de una fila; si no es de hoy, con el día delante para no confundir. */
function rowTime(ts: number, now: number) {
  return new Date(ts).toDateString() === new Date(now).toDateString()
    ? timeFmt.format(ts)
    : dayTimeFmt.format(ts);
}

function Kpi({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="adm-card">
      <div className="adm-label">{label}</div>
      {children}
    </div>
  );
}

function KpiState({ loading, error }: { loading: boolean; error: string | null }) {
  if (error) return <p className="adm-error mt-1">No se pudo cargar: {error}</p>;
  return <p className="adm-desc mt-1">{loading ? 'Cargando…' : '—'}</p>;
}

/** Aviso cuando falla un refresco y se siguen mostrando los datos anteriores. */
function StaleNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="adm-error" role="alert">No se pudo actualizar: {error}. Se muestran los últimos datos.</p>;
}

function Avatar({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        width={28}
        height={28}
        loading="lazy"
        className="size-7 flex-none rounded-full object-cover bg-[var(--adm-border-strong)]"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="size-7 flex-none rounded-full bg-[var(--adm-border-strong)] text-[12px] font-semibold text-[color:var(--adm-text-2)] flex items-center justify-center"
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export default function BotHome() {
  const streamers = useBotData<TrackedStreamer[] | null>('streamers', null);
  const channels = useBotData<ChannelConfig[] | null>('channels', null);
  const personality = useBotData<ServerPersonality | null>('personality', null);
  const live = useBotData<LiveStream[] | null>('live', null);
  const activity = useBotData<BotActivity | null>('activity', null);

  const [now, setNow] = useState(() => Date.now());
  const [headAside, setHeadAside] = useState<HTMLElement | null>(null);

  const reloadLive = live.reload;
  const reloadActivity = activity.reload;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      void reloadLive();
      void reloadActivity();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reloadLive, reloadActivity]);

  useEffect(() => {
    setHeadAside(document.getElementById(HEAD_ASIDE_ID));
  }, []);

  // ── Última actividad (junto al título) ──
  const act = activity.data && typeof activity.data === 'object' ? activity.data : null;
  const liveList = Array.isArray(live.data) ? live.data : null;
  const recentList = act && Array.isArray(act.recent) ? act.recent : [];
  const lastActivity = act && (
    <span className="adm-label" title={act.latestTs ? fullFmt.format(act.latestTs) : undefined}>
      {act.latestTs ? `Última actividad ${relativeTime(act.latestTs, now)}` : 'Sin actividad registrada'}
    </span>
  );

  // ── Números ──
  const counts = Array.isArray(streamers.data) ? streamerCounts(streamers.data) : null;
  const talking = Array.isArray(channels.data) ? talkingChannels(channels.data) : null;
  const learnedAt = personality.data?.lastLearnedAt;

  return (
    <div className="flex flex-col gap-6">
      {headAside && lastActivity && createPortal(lastActivity, headAside)}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <Kpi label="Streamers">
          {counts ? (
            <div className="adm-num">
              {counts.active}
              <span className="text-[13px] font-normal text-[color:var(--adm-muted)]">/{counts.total}</span>
            </div>
          ) : (
            <KpiState loading={streamers.loading} error={streamers.loadError} />
          )}
        </Kpi>
        <Kpi label="Canales donde habla">
          {talking !== null ? (
            <div className="adm-num">{talking}</div>
          ) : (
            <KpiState loading={channels.loading} error={channels.loadError} />
          )}
        </Kpi>
        <Kpi label="Aprendió">
          {personality.loadError ? (
            <KpiState loading={false} error={personality.loadError} />
          ) : personality.loading ? (
            <KpiState loading error={null} />
          ) : (
            <div
              className="mt-1.5 text-[15px] font-semibold"
              title={learnedAt ? fullFmt.format(learnedAt) : undefined}
            >
              {learnedAt ? relativeTime(learnedAt, now) : 'Nunca'}
            </div>
          )}
        </Kpi>
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="home-live">
        <div className="flex items-center gap-2">
          <h2 id="home-live">En vivo ahora</h2>
          {liveList && liveList.length > 0 && (
            <span className="adm-live" aria-label={`${liveList.length} en vivo`}>{liveList.length}</span>
          )}
        </div>
        {liveList === null ? (
          live.loadError ? (
            <p className="adm-error">No se pudo cargar quién está en vivo: {live.loadError}</p>
          ) : (
            <p className="adm-empty">Cargando…</p>
          )
        ) : (
          <>
            <StaleNote error={live.loadError} />
            {liveList.length === 0 ? (
              <p className="adm-empty">Nadie en vivo ahora</p>
            ) : (
              <div className="adm-card py-0">
                {liveList.map((s) => (
                  <a
                    key={`${s.platform}:${s.streamUrl}`}
                    href={s.streamUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={s.title}
                    className="adm-row text-inherit no-underline hover:text-white"
                  >
                    <Avatar src={s.streamerAvatarUrl} name={s.displayName} />
                    <span className="min-w-0 truncate font-semibold">{s.displayName}</span>
                    <span className={`flex-none text-[12px] ${PLATFORM_CLASS[s.platform]}`}>
                      {PLATFORM_LABEL[s.platform]}
                    </span>
                    <span className="adm-desc ml-auto flex-none text-[12px]">{liveDuration(s.startedAt, now)}</span>
                  </a>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="home-recent">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="home-recent">Lo último que hizo</h2>
          <a href="/admin/bot/auditoria" className="adm-label no-underline hover:text-white">Ver registro →</a>
        </div>
        {act === null ? (
          activity.loadError ? (
            <p className="adm-error">No se pudo cargar la actividad: {activity.loadError}</p>
          ) : (
            <p className="adm-empty">Cargando…</p>
          )
        ) : (
          <>
            <StaleNote error={activity.loadError} />
            {recentList.length === 0 ? (
              <p className="adm-empty">Todavía no hay actividad</p>
            ) : (
              <div className="adm-card py-0">
                {recentList.map((r) => (
                  <div key={r._id} className="adm-row items-baseline">
                    <span className="adm-mono flex-none" title={fullFmt.format(r.ts)}>{rowTime(r.ts, now)}</span>
                    <span className="min-w-0 truncate font-semibold">#{r.channelName ?? r.channelId}</span>
                    <span className={r.decision === 'error' ? 'adm-error flex-none' : 'flex-none text-[color:var(--adm-text-2)]'}>
                      {decisionLabel(r.decision)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="adm-desc">
              Hoy: {act.stats?.responded || 0} respuestas · {act.stats ? ignoredCount(act.stats) : 0} mensajes ignorados
            </p>
          </>
        )}
      </section>
    </div>
  );
}
