import { useState } from 'react';
import type { LeagueTeam, Round } from '../types';
import { Tabs } from '@/shared/ui/admin/Tabs';
import { LeagueFixtureManager } from './LeagueFixtureManager';
import { LeagueTeamsManager } from './LeagueTeamsManager';

type LeagueTab = 'fixture' | 'equipos';

const TABS = [
  { id: 'fixture', label: 'Fixture', controls: 'league-fixture' },
  { id: 'equipos', label: 'Equipos', controls: 'league-equipos' },
] as const;

interface LeagueAdminProps {
  initialFixture: Round[];
  initialTeams: (LeagueTeam & { id: string })[];
}

/**
 * Sección League del admin: fixture y tabla de equipos.
 * Los dos paneles quedan montados para que los cambios sin guardar sobrevivan al cambio de pestaña.
 */
export function LeagueAdmin({ initialFixture, initialTeams }: LeagueAdminProps) {
  const [tab, setTab] = useState<LeagueTab>('fixture');

  return (
    <div className="flex flex-col gap-4">
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Vista de League" />

      <div id="league-fixture" className="flex flex-col gap-3" hidden={tab !== 'fixture'}>
        <p className="adm-desc">Resultados y estado de cada partido. Cada partido se guarda por separado.</p>
        <LeagueFixtureManager initialFixture={initialFixture} />
      </div>

      <div id="league-equipos" className="flex flex-col gap-3" hidden={tab !== 'equipos'}>
        <p className="adm-desc">Tabla de posiciones. Cada equipo se guarda por separado.</p>
        <LeagueTeamsManager initialTeams={initialTeams} />
      </div>
    </div>
  );
}
