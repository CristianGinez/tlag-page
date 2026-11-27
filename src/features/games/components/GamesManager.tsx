import { useEffect, useState } from 'react';
import { supabase } from '@/features/auth/lib/supabase';
import type { Game } from '../types';
import { GamePlayer } from './GamePlayer';
import { formatTime } from '../lib/scores';

async function authHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }
    : { 'Content-Type': 'application/json' };
}

type Draft = Partial<Game> & { slug: string; title: string };

const EMPTY: Draft = {
  slug: '', title: '', tagline: '', description: '', cover_url: '', controls: '', tags: [],
  play_url: '', version: 1, orientation: 'any', status: 'draft', display_order: 99,
  save_prefix: '', save_exclude: [], boards: [],
};

const input = 'adm-input';
const lbl = 'adm-label block mb-1';

export function GamesManager() {
  const [games, setGames] = useState<Game[]>([]);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(true);
  const [scoresFor, setScoresFor] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch('/api/admin/games', { headers: await authHeaders() });
      const data = await res.json();
      if (!res.ok) { setError(data?.error ?? 'No se pudo cargar el catálogo'); return; }
      if (!Array.isArray(data?.games)) { setError('Respuesta inesperada del servidor'); return; }
      setGames(data.games);
      setError(null);
      setLoadFailed(false);
    } catch {
      setError('No se pudo cargar el catálogo');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function save() {
    if (!editing) return;
    setSaving(true); setError(null);
    const url = isNew ? '/api/admin/games' : `/api/admin/games?slug=${encodeURIComponent(editing.slug)}`;
    const res = await fetch(url, { method: isNew ? 'POST' : 'PATCH', headers: await authHeaders(), body: JSON.stringify(editing) });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) { setError(data.error ?? 'Error al guardar'); return; }
    setEditing(null);
    await load();
  }

  async function bumpVersion(game: Game) {
    const res = await fetch(`/api/admin/games?slug=${encodeURIComponent(game.slug)}`, {
      method: 'PATCH', headers: await authHeaders(), body: JSON.stringify({ version: game.version + 1 }),
    });
    if (res.ok) await load();
  }

  async function remove(game: Game) {
    if (!confirm(`¿Borrar "${game.title}" del catálogo? Se borrarán también las partidas guardadas de todos los jugadores. Los archivos en public/g/ no se tocan.`)) return;
    const res = await fetch(`/api/admin/games?slug=${encodeURIComponent(game.slug)}`, { method: 'DELETE', headers: await authHeaders() });
    if (res.ok) await load();
  }

  const set = (patch: Partial<Draft>) => setEditing((e) => (e ? { ...e, ...patch } : e));
  const list = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);

  return (
    <div className="space-y-6">
      {error && <p className="adm-error" role="alert">{error}</p>}

      <button
        onClick={() => { setEditing({ ...EMPTY }); setIsNew(true); }}
        className="adm-btn self-start"
      >
        Nuevo juego
      </button>

      <div className="adm-card">
        {loading && <p className="adm-empty">Cargando…</p>}
        {!loading && !loadFailed && games.length === 0 && <p className="adm-empty">Todavía no hay juegos en el catálogo.</p>}
        {games.map((g) => (
          <div key={g.slug} className="adm-row flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <p className="text-sm font-semibold">{g.title}</p>
              <p className="adm-mono">
                /{g.slug} · {g.status} · v{g.version} · {g.plays} partidas
              </p>
            </div>
            <GamePlayer game={g} preview label="Probar" />
            <button onClick={() => bumpVersion(g)} className="adm-btn-ghost">Subir versión</button>
            <button onClick={() => { setEditing({ ...g }); setIsNew(false); }} className="adm-btn-ghost">Editar</button>
            <button onClick={() => setScoresFor(scoresFor === g.slug ? null : g.slug)} className="adm-btn-ghost">Marcas</button>
            <button onClick={() => remove(g)} className="adm-btn-danger">Borrar</button>
          </div>
        ))}
      </div>

      {scoresFor && <RecentScores slug={scoresFor} />}

      {editing && (
        <div className="adm-card flex flex-col gap-4 p-4">
          <h2 className="text-base">{isNew ? 'Nuevo juego' : `Editar ${editing.slug}`}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div><label className={lbl}>Slug</label><input className={input} value={editing.slug} disabled={!isNew} onChange={(e) => set({ slug: e.target.value })} /></div>
            <div><label className={lbl}>Título</label><input className={input} value={editing.title} onChange={(e) => set({ title: e.target.value })} /></div>
            <div><label className={lbl}>Tagline</label><input className={input} value={editing.tagline ?? ''} onChange={(e) => set({ tagline: e.target.value })} /></div>
            <div><label className={lbl}>Portada (URL)</label><input className={input} value={editing.cover_url ?? ''} onChange={(e) => set({ cover_url: e.target.value })} /></div>
            <div className="md:col-span-2"><label className={lbl}>Descripción</label><textarea rows={4} className={input} value={editing.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></div>
            <div className="md:col-span-2"><label className={lbl}>Controles</label><textarea rows={2} className={input} value={editing.controls ?? ''} onChange={(e) => set({ controls: e.target.value })} /></div>
            <div><label className={lbl}>Tags (coma)</label><input className={input} value={(editing.tags ?? []).join(', ')} onChange={(e) => set({ tags: list(e.target.value) })} /></div>
            <div><label className={lbl}>URL del juego (vacío = /g/slug/)</label><input className={input} value={editing.play_url ?? ''} onChange={(e) => set({ play_url: e.target.value })} /></div>
            <div><label className={lbl}>Orientación</label>
              <select className={input} value={editing.orientation} onChange={(e) => set({ orientation: e.target.value as Game['orientation'] })}>
                <option value="any">Cualquiera</option><option value="landscape">Horizontal</option>
              </select>
            </div>
            <div><label className={lbl}>Estado</label>
              <select className={input} value={editing.status} onChange={(e) => set({ status: e.target.value as Game['status'] })}>
                <option value="draft">Borrador</option><option value="published">Publicado</option><option value="hidden">Oculto</option>
              </select>
            </div>
            <div><label className={lbl}>Orden</label><input type="number" className={input} value={editing.display_order ?? 99} onChange={(e) => set({ display_order: Number(e.target.value) })} /></div>
            <div><label className={lbl}>Versión</label><input type="number" min={1} className={input} value={editing.version ?? 1} onChange={(e) => set({ version: Number(e.target.value) })} /></div>
            <div><label className={lbl}>Prefijo de guardado</label><input className={input} value={editing.save_prefix ?? ''} onChange={(e) => set({ save_prefix: e.target.value })} /></div>
            <div><label className={lbl}>Claves sin sincronizar (coma)</label><input className={input} value={(editing.save_exclude ?? []).join(', ')} onChange={(e) => set({ save_exclude: list(e.target.value) })} /></div>
            <div className="md:col-span-2">
              <label className={lbl}>Marcadores (tiempo mínimo / máximo en segundos)</label>
              {(editing.boards ?? []).length === 0 && <p className="adm-desc">Este juego no tiene marcadores.</p>}
              {(editing.boards ?? []).map((b, i) => (
                <div key={b.id} className="flex items-center gap-2 mb-2">
                  <span className="w-24 text-sm">{b.label}</span>
                  <input type="number" min={1} className={input} value={b.min_s}
                    onChange={(e) => set({ boards: (editing.boards ?? []).map((x, j) => (j === i ? { ...x, min_s: Number(e.target.value) } : x)) })} />
                  <input type="number" min={1} className={input} value={b.max_s}
                    onChange={(e) => set({ boards: (editing.boards ?? []).map((x, j) => (j === i ? { ...x, max_s: Number(e.target.value) } : x)) })} />
                </div>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={save} disabled={saving} className="adm-btn">{saving ? 'Guardando…' : 'Guardar'}</button>
            <button onClick={() => setEditing(null)} className="adm-btn-ghost">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}

function RecentScores({ slug }: { slug: string }) {
  const [scores, setScores] = useState<{ id: number; name: string; board: string; time_ms: number; rank: string; created_at: string }[] | null>(null);

  async function load() {
    const res = await fetch(`/api/admin/games/scores?game=${encodeURIComponent(slug)}`, { headers: await authHeaders() });
    if (res.ok) setScores((await res.json()).scores);
  }
  useEffect(() => { load(); }, [slug]);

  async function remove(id: number) {
    if (!confirm('¿Borrar esta marca del marcador?')) return;
    const res = await fetch(`/api/admin/games/scores?id=${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (res.ok) load();
  }

  if (!scores) return <p className="adm-desc">Cargando marcas…</p>;
  if (!scores.length) return <p className="adm-empty">Sin marcas todavía.</p>;
  return (
    <div className="adm-card">
      <h3 className="text-sm mb-3">Marcas recientes · {slug}</h3>
      <ul>
        {scores.map((s) => (
          <li key={s.id} className="adm-row text-sm">
            <span className="flex-1 truncate">{s.name}</span>
            <span className="text-[#a3a3ad]">{s.board}</span>
            <span className="adm-mono text-[#ececef]">{formatTime(s.time_ms)}</span>
            <span className="w-4">{s.rank}</span>
            <span className="adm-mono">{new Date(s.created_at).toLocaleString('es')}</span>
            <button onClick={() => remove(s.id)} className="adm-btn-danger">Borrar</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
