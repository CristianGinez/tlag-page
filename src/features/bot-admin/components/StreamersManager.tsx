import { useEffect, useRef, useState } from 'react';
import type { TrackedStreamer, Platform, LiveStream } from '../types';
import { supabase } from '@/features/auth/lib/supabase';
import { useBotData, botGet } from '../lib/botApi';
import { Toggle } from '@/shared/ui/admin/Toggle';
import { optimisticToggle } from '@/shared/ui/admin/optimisticToggle';

const PLATFORM_LABEL: Record<Platform, string> = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' };
const PLATFORM_CLASS: Record<Platform, string> = { twitch: 'adm-tw', youtube: 'adm-yt', kick: 'adm-kk' };

interface EditState {
  streamerId: string;
  platform: Platform;
  displayName: string;
  accentColor: string;
  platformLogin: string;
}

async function postStreamers(action: string, args: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/bot/streamers', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    },
    body: JSON.stringify({ action, ...args }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Error');
  return data.result;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

function Avatar({ s }: { s: TrackedStreamer }) {
  const [failed, setFailed] = useState(false);
  const src = s.profileImageUrl || (s.platform === 'kick' ? undefined : `https://unavatar.io/${s.platform}/${s.platformLogin}`);
  const initial = (s.displayName || s.platformLogin || '?').charAt(0);
  return (
    <span
      className="relative flex h-9 w-9 flex-none items-center justify-center overflow-hidden rounded-full text-sm font-semibold"
      style={{ background: '#1f1f23', color: '#a3a3ad' }}
    >
      {initial}
      {src && !failed && (
        <img
          src={src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export default function StreamersManager() {
  const { data: streamers, setData: setStreamers, loading: listLoading, loadError, reload } =
    useBotData<TrackedStreamer[]>('streamers', []);
  const [live, setLive] = useState<LiveStream[]>([]);
  // Solo la carga inicial reemplaza todo el manager por el error; un refresco fallido conserva la lista.
  const loadedOnce = useRef(false);
  if (!listLoading && !loadError) loadedOnce.current = true;

  const [showAdd, setShowAdd] = useState(false);
  const [platform, setPlatform] = useState<Platform>('twitch');
  const [login, setLogin] = useState('');
  const [channelId, setChannelId] = useState('');
  const [youtubeLogin, setYoutubeLogin] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [accentColor, setAccentColor] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [editState, setEditState] = useState<EditState | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  // "En vivo" es opcional: si falla, simplemente no se muestra.
  useEffect(() => {
    let cancelled = false;
    botGet<LiveStream[]>('live')
      .then((l) => { if (!cancelled) setLive(l); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const isLive = (s: TrackedStreamer) => {
    const name = (s.displayName || s.platformLogin).toLowerCase();
    return live.some((l) => l.platform === s.platform && l.displayName.toLowerCase() === name);
  };

  function setRowSaving(id: string, on: boolean) {
    setSaving((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  function setRowError(id: string, msg: string | null) {
    setRowErrors((prev) => {
      const next = { ...prev };
      if (msg) next[id] = msg; else delete next[id];
      return next;
    });
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (platform === 'twitch' && !login) return setAddError('Falta el login de Twitch');
    if (platform === 'kick' && !login) return setAddError('Falta el usuario de Kick');
    if (platform === 'youtube' && !youtubeLogin) return setAddError('Falta el handle de YouTube');
    if (platform === 'youtube' && !channelId) return setAddError('Falta el Channel ID (UC...) de YouTube');

    const action = platform === 'twitch' ? 'addTwitch' : platform === 'kick' ? 'addKick' : 'addYoutube';
    const args: Record<string, string | undefined> = {
      displayName: displayName || undefined,
      accentColor: accentColor || undefined,
    };
    if (platform !== 'youtube') {
      args.login = login;
    } else {
      args.login = youtubeLogin;
      args.channelId = channelId;
    }

    setAdding(true);
    setAddError(null);
    try {
      await postStreamers(action, args);
      setLogin('');
      setChannelId('');
      setYoutubeLogin('');
      setDisplayName('');
      setAccentColor('');
      setShowAdd(false);
      await reload();
    } catch (err) {
      setAddError(errorText(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleToggle(s: TrackedStreamer, next: boolean) {
    setRowError(s._id, null);
    setRowSaving(s._id, true);
    const result = await optimisticToggle(
      s.enabled,
      next,
      async () => { await postStreamers('setEnabled', { streamerId: s._id, enabled: next }); },
      (v) => setStreamers((prev) => prev.map((x) => (x._id === s._id ? { ...x, enabled: v } : x))),
    );
    if (!result.ok) setRowError(s._id, result.error);
    setRowSaving(s._id, false);
  }

  async function handleDelete(s: TrackedStreamer) {
    if (!confirm('¿Borrar este streamer? Esto desuscribe el webhook.')) return;
    setRowError(s._id, null);
    setRowSaving(s._id, true);
    try {
      await postStreamers('remove', { streamerId: s._id });
      setStreamers((prev) => prev.filter((x) => x._id !== s._id));
    } catch (err) {
      setRowError(s._id, errorText(err));
    } finally {
      setRowSaving(s._id, false);
    }
  }

  function openEdit(s: TrackedStreamer) {
    setEditState({
      streamerId: s._id,
      platform: s.platform,
      displayName: s.displayName || '',
      accentColor: s.accentColor || '',
      platformLogin: s.platformLogin || '',
    });
    setEditError(null);
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editState) return;
    const id = editState.streamerId;
    setRowSaving(id, true);
    setEditError(null);
    try {
      await postStreamers('update', {
        streamerId: id,
        displayName: editState.displayName || undefined,
        accentColor: editState.accentColor || undefined,
        platformLogin: editState.platformLogin || undefined,
      });
      setStreamers((prev) => prev.map((s) =>
        s._id === id
          ? {
              ...s,
              displayName: editState.displayName || undefined,
              accentColor: editState.accentColor || undefined,
              platformLogin: editState.platformLogin || s.platformLogin,
            }
          : s,
      ));
      setEditState(null);
    } catch (err) {
      setEditError(errorText(err));
    } finally {
      setRowSaving(id, false);
    }
  }

  if (listLoading) return <p className="adm-empty">Cargando…</p>;
  if (loadError && !loadedOnce.current) {
    return <p className="adm-error">No se pudieron cargar los datos: {loadError}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="adm-label">
          {streamers.length === 1 ? '1 streamer' : `${streamers.length} streamers`}
        </p>
        <button
          type="button"
          className="adm-btn"
          aria-expanded={showAdd}
          onClick={() => { setShowAdd((v) => !v); setAddError(null); }}
        >
          {showAdd ? 'Cerrar' : '+ Agregar'}
        </button>
      </div>

      {loadError && (
        <p className="adm-error" role="alert">No se pudo actualizar la lista: {loadError}</p>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="adm-card grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label className="adm-label" htmlFor="st-platform">Plataforma</label>
            <select
              id="st-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform)}
              className="adm-input"
            >
              <option value="twitch">Twitch</option>
              <option value="youtube">YouTube</option>
              <option value="kick">Kick</option>
            </select>
          </div>

          {platform !== 'youtube' ? (
            <div className="flex flex-col gap-1">
              <label className="adm-label" htmlFor="st-login">
                {platform === 'kick' ? 'Usuario (kick.com/…)' : 'Login (usuario)'}
              </label>
              <input
                id="st-login"
                type="text"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="lagartovich"
                className="adm-input"
              />
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <label className="adm-label" htmlFor="st-yt-login">Handle (usuario)</label>
                <input
                  id="st-yt-login"
                  type="text"
                  value={youtubeLogin}
                  onChange={(e) => setYoutubeLogin(e.target.value)}
                  placeholder="LAGartovich"
                  className="adm-input"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="adm-label" htmlFor="st-yt-id">Channel ID (UC...)</label>
                <input
                  id="st-yt-id"
                  type="text"
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                  placeholder="UCabc123..."
                  className="adm-input"
                />
              </div>
            </>
          )}

          <div className="flex flex-col gap-1">
            <label className="adm-label" htmlFor="st-name">Nombre a mostrar (opcional)</label>
            <input
              id="st-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="LAG"
              className="adm-input"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="adm-label" htmlFor="st-color">Color hex (opcional)</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={accentColor || '#dc2626'}
                onChange={(e) => setAccentColor(e.target.value)}
                className="h-8 w-8 flex-none cursor-pointer rounded border border-[#1f1f23] bg-transparent p-0.5"
                title="Seleccionar color"
                aria-label="Seleccionar color"
              />
              <input
                id="st-color"
                type="text"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value)}
                placeholder="#dc2626"
                className="adm-input adm-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 md:col-span-2">
            <button type="submit" disabled={adding} className="adm-btn">
              {adding ? 'Procesando…' : 'Agregar streamer'}
            </button>
            {addError && <p className="adm-error" role="alert">{addError}</p>}
          </div>
        </form>
      )}

      <div className="adm-card py-0">
        {streamers.length === 0 && (
          <p className="adm-empty">No hay streamers configurados todavía.</p>
        )}

        {streamers.map((s) => {
          const busy = saving.has(s._id);
          const editing = editState?.streamerId === s._id;
          const rowError = rowErrors[s._id];
          return (
            <div key={s._id} className="border-b border-[#1a1a1e] last:border-b-0">
              <div className="adm-row border-b-0">
                <Avatar s={s} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.displayName || s.platformLogin}</p>
                  <p className="text-xs">
                    <span className={PLATFORM_CLASS[s.platform]}>{PLATFORM_LABEL[s.platform]}</span>
                    <span className="text-[#6e6e78]"> · @{s.platformLogin}</span>
                    {isLive(s) && <span style={{ color: '#fca5a5' }}> · en vivo</span>}
                  </p>
                </div>
                <Toggle
                  checked={s.enabled}
                  onChange={(v) => void handleToggle(s, v)}
                  label={`Avisar cuando ${s.displayName || s.platformLogin} empiece un directo`}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="adm-btn-ghost"
                  disabled={busy}
                  onClick={() => (editing ? setEditState(null) : openEdit(s))}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="adm-btn-danger"
                  disabled={busy}
                  onClick={() => void handleDelete(s)}
                >
                  Quitar
                </button>
              </div>

              {rowError && <p className="adm-error pb-2" role="alert">{rowError}</p>}

              {editing && editState && (
                <form onSubmit={handleEditSave} className="grid grid-cols-1 gap-3 pb-3 md:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <label className="adm-label" htmlFor={`ed-login-${s._id}`}>
                      {editState.platform === 'twitch'
                        ? 'Login (usuario Twitch)'
                        : editState.platform === 'kick'
                          ? 'Usuario (kick.com/…)'
                          : 'Channel ID (UC...)'}
                    </label>
                    <input
                      id={`ed-login-${s._id}`}
                      type="text"
                      value={editState.platformLogin}
                      onChange={(e) => setEditState((prev) => (prev ? { ...prev, platformLogin: e.target.value } : null))}
                      placeholder={s.platformLogin}
                      className="adm-input adm-mono"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="adm-label" htmlFor={`ed-name-${s._id}`}>Nombre a mostrar</label>
                    <input
                      id={`ed-name-${s._id}`}
                      type="text"
                      value={editState.displayName}
                      onChange={(e) => setEditState((prev) => (prev ? { ...prev, displayName: e.target.value } : null))}
                      placeholder={s.platformLogin}
                      className="adm-input"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="adm-label" htmlFor={`ed-color-${s._id}`}>Color hex</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editState.accentColor || '#dc2626'}
                        onChange={(e) => setEditState((prev) => (prev ? { ...prev, accentColor: e.target.value } : null))}
                        className="h-8 w-8 flex-none cursor-pointer rounded border border-[#1f1f23] bg-transparent p-0.5"
                        aria-label="Seleccionar color"
                      />
                      <input
                        id={`ed-color-${s._id}`}
                        type="text"
                        value={editState.accentColor}
                        onChange={(e) => setEditState((prev) => (prev ? { ...prev, accentColor: e.target.value } : null))}
                        placeholder="#dc2626"
                        className="adm-input adm-mono"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3 md:col-span-3">
                    <button type="submit" className="adm-btn" disabled={busy}>
                      {busy ? 'Guardando…' : 'Confirmar cambios'}
                    </button>
                    <button type="button" className="adm-btn-ghost" disabled={busy} onClick={() => setEditState(null)}>
                      Cancelar
                    </button>
                    {editError && <p className="adm-error" role="alert">{editError}</p>}
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
