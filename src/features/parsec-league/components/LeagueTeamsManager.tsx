import React, { useState } from 'react';
import type { LeagueTeam } from '../types';
import { supabase } from '@/features/auth/lib/supabase';

interface LeagueTeamsManagerProps {
  initialTeams: (LeagueTeam & { id: string })[];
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

const STAT_FIELDS = ['position', 'played', 'won', 'drawn', 'lost', 'points', 'gf', 'ga', 'gd'] as const;

export const LeagueTeamsManager: React.FC<LeagueTeamsManagerProps> = ({ initialTeams }) => {
  const [teams, setTeams] = useState(initialTeams);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 3000); };

  const saveTeam = async (team: typeof teams[0]) => {
    setSaving(true);
    const res = await adminFetch('update_team', {
      id: team.id,
      position: team.position,
      played: team.played,
      won: team.won,
      drawn: team.drawn,
      lost: team.lost,
      points: team.points,
      gf: team.gf,
      ga: team.ga,
      gd: team.gd,
      form: team.form ?? [],
    });
    setSaving(false);
    if (res.ok) flash('✓ Equipo guardado');
    else flash(`✗ ${res.error}`);
  };

  return (
    <div className="flex flex-col gap-2">
      {msg && (
        <p role="status" className={msg.startsWith('✓') ? 'adm-desc' : 'adm-error'}>
          {msg}
        </p>
      )}
      {saving && <p role="status" className="adm-desc">Guardando…</p>}

      <div className="adm-card overflow-x-auto p-0">
      <table className="w-full text-left border-collapse text-[13px]">
        <thead className="text-xs text-[#6e6e78] border-b border-[#1f1f23]">
          <tr>
            <th className="px-3.5 py-2.5 font-medium">Equipo</th>
            {STAT_FIELDS.map(f => <th key={f} className="px-2 py-2.5 text-center font-medium adm-mono">{f}</th>)}
            <th className="px-2 py-2.5 font-medium">Forma</th>
            <th className="px-2 py-2.5"></th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team, ti) => (
            <tr key={team.id} className="border-b border-[#1a1a1e] last:border-b-0">
              <td className="px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  {team.logo && <img src={team.logo} alt={team.name} className="w-6 h-6 rounded-full object-contain" />}
                  <span className="font-medium">{team.name}</span>
                </div>
              </td>
              {STAT_FIELDS.map(f => (
                <td key={f} className="px-1.5 py-2.5 text-center">
                  <input
                    type="number"
                    defaultValue={(team as any)[f]}
                    aria-label={`${f} de ${team.name}`}
                    className="adm-input adm-mono w-14 text-center"
                    onBlur={e => {
                      const v = Number(e.target.value);
                      setTeams(prev => prev.map((t, i) => i === ti ? { ...t, [f]: v } : t));
                    }}
                  />
                </td>
              ))}
              <td className="px-2 py-2.5">
                <input
                  type="text"
                  defaultValue={(team.form ?? []).join(',')}
                  placeholder="W,L,D"
                  aria-label={`Forma de ${team.name}`}
                  className="adm-input adm-mono w-24"
                  onBlur={e => {
                    const form = e.target.value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
                    setTeams(prev => prev.map((t, i) => i === ti ? { ...t, form } : t));
                  }}
                />
              </td>
              <td className="px-2 py-2.5">
                <button onClick={() => saveTeam(team)} className="adm-btn-ghost">
                  Guardar
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
};
