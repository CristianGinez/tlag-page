import { useState } from 'react';
import type { Category } from '../types';
import { Tabs } from '@/shared/ui/admin/Tabs';
import AwardsResults from './AwardsResults';
import { AwardsManager } from './AwardsManager';

type AwardsTab = 'resultados' | 'editor';

const TABS = [
  { id: 'resultados', label: 'Resultados', controls: 'awards-resultados' },
  { id: 'editor', label: 'Editor', controls: 'awards-editor' },
] as const;

/**
 * Sección Awards del admin: resultados de la votación y editor de categorías.
 * Los dos paneles quedan montados (el editor guarda cambios sin enviar en su estado);
 * los resultados solo se refrescan mientras su pestaña está visible.
 */
export default function AwardsAdmin({ categories }: { categories: Category[] }) {
  const [tab, setTab] = useState<AwardsTab>('resultados');

  return (
    <div className="flex flex-col gap-4">
      <Tabs tabs={TABS} value={tab} onChange={setTab} label="Vista de Awards" />

      <div id="awards-resultados" hidden={tab !== 'resultados'}>
        <AwardsResults categories={categories} active={tab === 'resultados'} />
      </div>

      <div id="awards-editor" className="flex flex-col gap-3" hidden={tab !== 'editor'}>
        <p className="adm-desc">
          Edita categorías y nominados. Los cambios se guardan en Supabase y el caché se actualiza solo.
        </p>
        <AwardsManager initialCategories={categories} />
      </div>
    </div>
  );
}
