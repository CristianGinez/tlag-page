import { useMemo, useRef, useState } from 'react';
import type { BotMember } from '../types';
import { useBotData } from '../lib/botApi';
import { relativeTime } from '../lib/activity';

function Avatar({ m }: { m: BotMember }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className="relative flex h-8 w-8 flex-none items-center justify-center overflow-hidden rounded-full text-xs font-semibold"
      style={{ background: '#1f1f23', color: '#a3a3ad' }}
    >
      {m.username[0]?.toUpperCase()}
      {m.avatar && !failed && (
        <img
          src={`https://cdn.discordapp.com/avatars/${m.discordUserId}/${m.avatar}.webp?size=32`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export default function MembersTable() {
  const { data: members, loading, loadError } = useBotData<BotMember[]>('members', []);
  const loadedOnce = useRef(false);
  if (!loading && !loadError) loadedOnce.current = true;

  const [search, setSearch] = useState('');
  const [onlyOptOut, setOnlyOptOut] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'username'>('recent');

  const filtered = useMemo(() => {
    let list = [...members];
    if (onlyOptOut) list = list.filter((m) => m.optedOut);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((m) =>
        m.username.toLowerCase().includes(q) || m.displayName?.toLowerCase().includes(q),
      );
    }
    if (sortBy === 'recent') list.sort((a, b) => (b.joinedAt ?? 0) - (a.joinedAt ?? 0));
    else list.sort((a, b) => a.username.localeCompare(b.username));
    return list;
  }, [members, search, onlyOptOut, sortBy]);

  if (loading) return <p className="adm-empty">Cargando…</p>;
  if (loadError && !loadedOnce.current) {
    return <p className="adm-error">No se pudieron cargar los datos: {loadError}</p>;
  }

  const now = Date.now();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre o usuario"
          aria-label="Buscar miembros"
          className="adm-input min-w-[200px] flex-1"
        />
        <label className="flex cursor-pointer items-center gap-2 text-sm text-[#a3a3ad]">
          <input
            type="checkbox"
            checked={onlyOptOut}
            onChange={(e) => setOnlyOptOut(e.target.checked)}
            className="accent-[#dc2626]"
          />
          Solo los que pidieron olvido
        </label>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'recent' | 'username')}
          aria-label="Ordenar miembros"
          className="adm-input w-auto"
        >
          <option value="recent">Más recientes</option>
          <option value="username">Usuario A-Z</option>
        </select>
      </div>

      {loadError && (
        <p className="adm-error" role="alert">No se pudo actualizar la lista: {loadError}</p>
      )}

      <p className="adm-label">{filtered.length === 1 ? '1 miembro' : `${filtered.length} miembros`}</p>

      {filtered.length === 0 ? (
        <p className="adm-empty">Sin resultados.</p>
      ) : (
        <div className="adm-card py-0">
          {filtered.map((m) => (
            <div key={m._id} className="adm-row">
              <Avatar m={m} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.displayName || m.username}</p>
                <p className="adm-mono truncate">
                  @{m.username} · {m.discordUserId}
                  {m.joinedAt ? ` · se unió ${relativeTime(m.joinedAt, now)}` : ''}
                </p>
              </div>
              {m.optedOut && <span className="flex-none text-xs text-[#fca5a5]">Pidió olvido</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
