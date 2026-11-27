import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/features/auth/lib/supabase';

interface LinkRow {
  id: string;
  name: string;
  avatar: string | null;
  color: string | null;
  user_id: string | null;
}

async function authHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

async function fetchVips(): Promise<LinkRow[]> {
  const res = await fetch('/api/admin/vips', { headers: await authHeaders() });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  if (!Array.isArray(data)) throw new Error('Respuesta inesperada del servidor');
  return data as LinkRow[];
}

async function sendLink(method: 'POST' | 'DELETE', body: Record<string, string>) {
  const res = await fetch('/api/admin/vip-link', {
    method,
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Error');
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

export default function VipAccountLinks() {
  const [vips, setVips] = useState<LinkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Solo la carga inicial reemplaza todo por el error; un refresco fallido conserva la lista.
  const loadedOnce = useRef(false);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  async function reload() {
    try {
      setVips(await fetchVips());
      setLoadError(null);
      loadedOnce.current = true;
    } catch (err) {
      setLoadError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void reload(); }, []);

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

  async function handleLink(e: React.FormEvent, vip: LinkRow) {
    e.preventDefault();
    setRowError(vip.id, null);
    setRowSaving(vip.id, true);
    try {
      await sendLink('POST', { vip_id: vip.id, email: emails[vip.id] ?? '' });
      setEmails((prev) => ({ ...prev, [vip.id]: '' }));
      await reload();
    } catch (err) {
      setRowError(vip.id, errorText(err));
    } finally {
      setRowSaving(vip.id, false);
    }
  }

  async function handleUnlink(vip: LinkRow) {
    if (!confirm(`¿Desvincular la cuenta de ${vip.name}?`)) return;
    setRowError(vip.id, null);
    setRowSaving(vip.id, true);
    try {
      await sendLink('DELETE', { vip_id: vip.id });
      await reload();
    } catch (err) {
      setRowError(vip.id, errorText(err));
    } finally {
      setRowSaving(vip.id, false);
    }
  }

  if (loading) return <p className="adm-empty">Cargando…</p>;
  if (loadError && !loadedOnce.current) {
    return <p className="adm-error">No se pudieron cargar los VIPs: {loadError}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {loadError && (
        <p className="adm-error" role="alert">No se pudo actualizar la lista: {loadError}</p>
      )}
      {vips.length === 0 ? (
        <p className="adm-empty">Todavía no hay VIPs.</p>
      ) : (
        <div className="adm-card py-0">
          {vips.map((v) => {
            const busy = saving.has(v.id);
            const rowError = rowErrors[v.id];
            return (
              <div key={v.id} className="border-b border-[#1a1a1e] last:border-b-0">
                <div className="adm-row flex-wrap border-b-0">
                  {v.avatar ? (
                    <img src={v.avatar} alt="" className="h-8 w-8 shrink-0 rounded-full border border-[#1f1f23] object-cover" />
                  ) : (
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#1f1f23] bg-[#0a0a0b] text-xs font-semibold"
                      style={{ color: v.color ?? undefined }}
                    >
                      {v.name.charAt(0)}
                    </div>
                  )}
                  <span className="min-w-0 flex-1 truncate font-semibold">{v.name}</span>
                  {v.user_id ? (
                    <>
                      <span className="adm-label">Vinculado</span>
                      <button
                        type="button"
                        className="adm-btn-danger"
                        disabled={busy}
                        onClick={() => void handleUnlink(v)}
                      >
                        Desvincular
                      </button>
                    </>
                  ) : (
                    <form onSubmit={(e) => void handleLink(e, v)} className="flex gap-2">
                      <input
                        type="email"
                        required
                        aria-label={`Correo de Google de ${v.name}`}
                        placeholder="correo@gmail.com"
                        value={emails[v.id] ?? ''}
                        onChange={(e) => setEmails((prev) => ({ ...prev, [v.id]: e.target.value }))}
                        disabled={busy}
                        className="adm-input w-52"
                      />
                      <button type="submit" className="adm-btn-ghost" disabled={busy}>
                        {busy ? 'Vinculando…' : 'Vincular'}
                      </button>
                    </form>
                  )}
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
