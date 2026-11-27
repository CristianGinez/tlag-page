import { useRef, useState } from 'react';
import type { ChannelConfig, ConversationalMode } from '../types';
import { supabase } from '@/features/auth/lib/supabase';
import { useBotData } from '../lib/botApi';
import { optimisticToggle } from '@/shared/ui/admin/optimisticToggle';

const MODES: { value: ConversationalMode; label: string; desc: string }[] = [
  { value: 'off', label: 'Apagado', desc: 'No habla en este canal' },
  { value: 'passive', label: 'Pasivo', desc: 'Solo responde si lo mencionan' },
  { value: 'helpful', label: 'Útil', desc: 'Responde cuando puede aportar' },
  { value: 'chatty', label: 'Charlatán', desc: 'Responde con frecuencia' },
];

async function callApi(action: string, args: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/bot/channels', {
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

export default function ChannelsManager() {
  const { data: channels, setData: setChannels, loading, loadError } =
    useBotData<ChannelConfig[]>('channels', []);
  // Solo la carga inicial reemplaza todo por el error.
  const loadedOnce = useRef(false);
  if (!loading && !loadError) loadedOnce.current = true;

  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [cooldownDrafts, setCooldownDrafts] = useState<Record<string, string>>({});
  const [personalityDrafts, setPersonalityDrafts] = useState<Record<string, string>>({});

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

  function patch(channelId: string, change: Partial<ChannelConfig>) {
    setChannels((prev) => prev.map((c) => (c.channelId === channelId ? { ...c, ...change } : c)));
  }

  async function handleSetMode(ch: ChannelConfig, mode: ConversationalMode) {
    if (mode === ch.mode) return;
    setRowError(ch.channelId, null);
    setRowSaving(ch.channelId, true);
    const result = await optimisticToggle<ConversationalMode>(
      ch.mode,
      mode,
      async () => { await callApi('setMode', { channelId: ch.channelId, mode }); },
      (v) => patch(ch.channelId, { mode: v }),
    );
    if (!result.ok) setRowError(ch.channelId, result.error);
    setRowSaving(ch.channelId, false);
  }

  async function handleCooldownBlur(ch: ChannelConfig) {
    const raw = cooldownDrafts[ch.channelId];
    if (raw === undefined) return;
    const clear = () => setCooldownDrafts((prev) => {
      const next = { ...prev };
      delete next[ch.channelId];
      return next;
    });
    const value = Math.round(Number(raw));
    if (raw.trim() === '' || !Number.isFinite(value) || value < 0 || value > 120) {
      clear();
      setRowError(ch.channelId, 'El cooldown debe ser un número entre 0 y 120 minutos.');
      return;
    }
    if (value === ch.cooldownMin) { clear(); return; }
    setRowError(ch.channelId, null);
    setRowSaving(ch.channelId, true);
    try {
      await callApi('setCooldown', { channelId: ch.channelId, cooldownMin: value });
      patch(ch.channelId, { cooldownMin: value });
    } catch (err) {
      setRowError(ch.channelId, errorText(err));
    } finally {
      clear();
      setRowSaving(ch.channelId, false);
    }
  }

  async function handleSavePersonality(ch: ChannelConfig) {
    const personality = (personalityDrafts[ch.channelId] ?? ch.personality ?? '').trim();
    setRowError(ch.channelId, null);
    setRowSaving(ch.channelId, true);
    try {
      await callApi('setPersonality', { channelId: ch.channelId, personality: personality || null });
      patch(ch.channelId, { personality });
      setPersonalityDrafts((prev) => {
        const next = { ...prev };
        delete next[ch.channelId];
        return next;
      });
    } catch (err) {
      setRowError(ch.channelId, errorText(err));
    } finally {
      setRowSaving(ch.channelId, false);
    }
  }

  if (loading) return <p className="adm-empty">Cargando…</p>;
  if (loadError && !loadedOnce.current) {
    return <p className="adm-error">No se pudieron cargar los datos: {loadError}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {loadError && (
        <p className="adm-error" role="alert">No se pudo actualizar la lista: {loadError}</p>
      )}

      {channels.length === 0 ? (
        <p className="adm-empty">
          Todavía no hay canales. El bot los agrega solos cuando aprende de los canales de la lista permitida.
        </p>
      ) : (
        <div className="adm-card py-0">
          {channels.map((ch) => {
            const busy = saving.has(ch.channelId);
            const rowError = rowErrors[ch.channelId];
            const name = ch.channelName ? `#${ch.channelName}` : ch.channelId;
            const draft = personalityDrafts[ch.channelId] ?? ch.personality ?? '';
            const dirty = draft.trim() !== (ch.personality ?? '').trim();
            const modeDesc = MODES.find((m) => m.value === ch.mode)?.desc;
            return (
              <div key={ch._id} className="border-b border-[#1a1a1e] py-3 last:border-b-0">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="truncate font-semibold">{name}</p>
                    {modeDesc && <p className="text-xs text-[#6e6e78]">{modeDesc}</p>}
                  </div>

                  <div
                    role="radiogroup"
                    aria-label={`Modo en ${name}`}
                    className="inline-flex overflow-hidden rounded-lg border border-[#1f1f23]"
                  >
                    {MODES.map((m) => {
                      const on = ch.mode === m.value;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          disabled={busy}
                          onClick={() => void handleSetMode(ch, m.value)}
                          className={`border-r border-[#1f1f23] px-3 py-1.5 text-sm last:border-r-0 disabled:cursor-not-allowed disabled:opacity-60 ${
                            on ? 'bg-[#1f1f23] font-semibold text-[#ececef]' : 'bg-transparent text-[#a3a3ad] hover:text-[#ececef]'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex items-center gap-2 text-sm text-[#a3a3ad]">
                    <span>Cooldown</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      inputMode="numeric"
                      value={cooldownDrafts[ch.channelId] ?? String(ch.cooldownMin)}
                      onChange={(e) => setCooldownDrafts((prev) => ({ ...prev, [ch.channelId]: e.target.value }))}
                      onBlur={() => void handleCooldownBlur(ch)}
                      disabled={busy}
                      className="adm-input adm-num w-20"
                    />
                    <span>min</span>
                  </label>
                </div>

                {rowError && <p className="adm-error pt-2" role="alert">{rowError}</p>}

                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-[#a3a3ad] hover:text-[#ececef]">
                    Personalidad propia{ch.personality ? ' (activa)' : ''}
                  </summary>
                  <div className="mt-2 flex flex-col gap-2">
                    <label className="adm-label" htmlFor={`pers-${ch._id}`}>
                      Si lo dejas vacío usa la personalidad general
                    </label>
                    <textarea
                      id={`pers-${ch._id}`}
                      rows={3}
                      value={draft}
                      onChange={(e) => setPersonalityDrafts((prev) => ({ ...prev, [ch.channelId]: e.target.value }))}
                      placeholder="Ej: en este canal el bot es más técnico y habla de partidos."
                      disabled={busy}
                      className="adm-input resize-none"
                    />
                    <div>
                      <button
                        type="button"
                        className="adm-btn"
                        disabled={busy || !dirty}
                        onClick={() => void handleSavePersonality(ch)}
                      >
                        {busy ? 'Guardando…' : 'Guardar personalidad'}
                      </button>
                    </div>
                  </div>
                </details>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
