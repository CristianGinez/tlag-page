import { useRef, useState } from 'react';
import type { ReactionRole } from '../types';
import { supabase } from '@/features/auth/lib/supabase';
import { useBotData } from '../lib/botApi';

async function postRoles(action: string, args: Record<string, unknown>) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/bot/reaction-roles', {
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

const EMPTY_FORM = { messageId: '', channelId: '', emoji: '', roleId: '', description: '' };

const FIELDS: { key: keyof typeof EMPTY_FORM; label: string; placeholder: string; mono?: boolean }[] = [
  { key: 'messageId', label: 'ID del mensaje', placeholder: '123456789012345678', mono: true },
  { key: 'channelId', label: 'ID del canal', placeholder: '123456789012345678', mono: true },
  { key: 'emoji', label: 'Emoji', placeholder: '🎮 o nombre custom' },
  { key: 'roleId', label: 'ID del rol', placeholder: '123456789012345678', mono: true },
  { key: 'description', label: 'Descripción (opcional)', placeholder: 'Rol para jugadores de FIFA' },
];

export default function ReactionRolesManager() {
  const { data: roles, setData: setRoles, loading, loadError, reload } =
    useBotData<ReactionRole[]>('reaction-roles', []);
  // Solo la carga inicial reemplaza todo por el error; un refresco fallido conserva la lista.
  const loadedOnce = useRef(false);
  if (!loading && !loadError) loadedOnce.current = true;

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  function setField(key: keyof typeof EMPTY_FORM, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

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
    if (!form.messageId || !form.channelId || !form.emoji || !form.roleId) {
      return setAddError('Completa el mensaje, el canal, el emoji y el rol.');
    }
    setAdding(true);
    setAddError(null);
    try {
      await postRoles('add', {
        messageId: form.messageId,
        channelId: form.channelId,
        emoji: form.emoji,
        roleId: form.roleId,
        description: form.description || undefined,
      });
      setForm(EMPTY_FORM);
      setShowAdd(false);
      await reload();
    } catch (err) {
      setAddError(errorText(err));
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(r: ReactionRole) {
    if (!confirm(`¿Quitar el rol con reacción ${r.emoji}?`)) return;
    setRowError(r._id, null);
    setRowSaving(r._id, true);
    try {
      await postRoles('remove', { reactionRoleId: r._id });
      setRoles((prev) => prev.filter((x) => x._id !== r._id));
    } catch (err) {
      setRowError(r._id, errorText(err));
    } finally {
      setRowSaving(r._id, false);
    }
  }

  if (loading) return <p className="adm-empty">Cargando…</p>;
  if (loadError && !loadedOnce.current) {
    return <p className="adm-error">No se pudieron cargar los datos: {loadError}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="adm-label">
          {roles.length === 1 ? '1 rol con reacción' : `${roles.length} roles con reacción`}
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
          {FIELDS.map((f) => (
            <div key={f.key} className={`flex flex-col gap-1 ${f.key === 'description' ? 'md:col-span-2' : ''}`}>
              <label className="adm-label" htmlFor={`rr-${f.key}`}>{f.label}</label>
              <input
                id={`rr-${f.key}`}
                type="text"
                value={form[f.key]}
                onChange={(e) => setField(f.key, e.target.value)}
                placeholder={f.placeholder}
                disabled={adding}
                className={`adm-input ${f.mono ? 'adm-mono' : ''}`}
              />
            </div>
          ))}
          <div className="flex items-center gap-3 md:col-span-2">
            <button type="submit" disabled={adding} className="adm-btn">
              {adding ? 'Procesando…' : 'Agregar rol con reacción'}
            </button>
            {addError && <p className="adm-error" role="alert">{addError}</p>}
          </div>
        </form>
      )}

      {roles.length === 0 ? (
        <p className="adm-empty">No hay roles con reacción configurados todavía.</p>
      ) : (
        <div className="adm-card py-0">
          {roles.map((r) => {
            const busy = saving.has(r._id);
            const rowError = rowErrors[r._id];
            return (
              <div key={r._id} className="border-b border-[#1a1a1e] last:border-b-0">
                <div className="adm-row border-b-0">
                  <span className="w-9 flex-none text-center text-2xl" aria-hidden="true">{r.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.description || 'Sin descripción'}</p>
                    <p className="adm-mono truncate">
                      mensaje …{r.messageId.slice(-6)} · canal …{r.channelId.slice(-6)} · rol …{r.roleId.slice(-6)}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="adm-btn-danger"
                    disabled={busy}
                    onClick={() => void handleDelete(r)}
                  >
                    Quitar
                  </button>
                </div>
                {rowError && <p className="adm-error pb-2" role="alert">{rowError}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
