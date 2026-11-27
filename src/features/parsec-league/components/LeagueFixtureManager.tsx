import React, { useState } from 'react';
import type { Round } from '../types';
import { supabase } from '@/features/auth/lib/supabase';

interface LeagueFixtureManagerProps {
  initialFixture: Round[];
}

async function adminFetch(action: string, payload: Record<string, any>) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch('/api/admin/league', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session?.access_token ?? ''}`,
    },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

export const LeagueFixtureManager: React.FC<LeagueFixtureManagerProps> = ({ initialFixture }) => {
  const [fixture, setFixture] = useState<Round[]>(initialFixture);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const updateMatch = async (matchId: string, fields: Record<string, any>) => {
    setSaving(true);
    const res = await adminFetch('update_match', { id: matchId, ...fields });
    setSaving(false);
    if (res.ok) flash('✓ Partido actualizado');
    else flash(`✗ ${res.error}`);
  };

  return (
    <div className="flex flex-col gap-4">
      {msg && (
        <p role="status" className={msg.startsWith('✓') ? 'adm-desc' : 'adm-error'}>
          {msg}
        </p>
      )}
      {saving && <p role="status" className="adm-desc">Guardando…</p>}

      {fixture.length === 0 && <p className="adm-empty">Todavía no hay jornadas cargadas.</p>}

      {fixture.map((round, ri) => (
        <div key={ri} className="adm-card p-0 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#1f1f23]">
            <h3 className="text-sm">{round.name}</h3>
          </div>
          <div>
            {round.matches.map((match: any) => (
              <div key={match.id} className="px-3.5 py-3 grid grid-cols-1 md:grid-cols-5 gap-3 items-center border-b border-[#1a1a1e] last:border-b-0">
                <span className="text-sm font-medium md:text-right">{match.homeTeam}</span>

                <div className="flex items-center justify-center gap-2">
                  <input
                    type="number"
                    min="0"
                    defaultValue={match.homeScore ?? ''}
                    placeholder="–"
                    aria-label={`Goles de ${match.homeTeam}`}
                    className="adm-input adm-mono w-14 text-center"
                    onBlur={e => {
                      const v = e.target.value === '' ? null : Number(e.target.value);
                      setFixture(prev => prev.map((r, i) => i === ri ? {
                        ...r,
                        matches: r.matches.map((m: any) => m.id === match.id ? { ...m, homeScore: v } : m)
                      } : r));
                    }}
                  />
                  <span className="text-[#6e6e78]">–</span>
                  <input
                    type="number"
                    min="0"
                    defaultValue={match.awayScore ?? ''}
                    placeholder="–"
                    aria-label={`Goles de ${match.awayTeam}`}
                    className="adm-input adm-mono w-14 text-center"
                    onBlur={e => {
                      const v = e.target.value === '' ? null : Number(e.target.value);
                      setFixture(prev => prev.map((r, i) => i === ri ? {
                        ...r,
                        matches: r.matches.map((m: any) => m.id === match.id ? { ...m, awayScore: v } : m)
                      } : r));
                    }}
                  />
                </div>

                <span className="text-sm font-medium">{match.awayTeam}</span>

                <select
                  defaultValue={match.status}
                  aria-label={`Estado de ${match.homeTeam} contra ${match.awayTeam}`}
                  className="adm-input"
                  onChange={e => {
                    setFixture(prev => prev.map((r, i) => i === ri ? {
                      ...r,
                      matches: r.matches.map((m: any) => m.id === match.id ? { ...m, status: e.target.value } : m)
                    } : r));
                  }}
                >
                  <option value="scheduled">Programado</option>
                  <option value="played">Finalizado</option>
                  <option value="live">En vivo</option>
                </select>

                <button
                  onClick={() => {
                    const current = fixture[ri].matches.find((m: any) => m.id === match.id) as any;
                    updateMatch(match.id, {
                      home_score: current.homeScore,
                      away_score: current.awayScore,
                      status: current.status,
                      match_date: current.status === 'played' ? 'Finalizado' : current.date,
                    });
                  }}
                  className="adm-btn-ghost"
                >
                  Guardar
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
