export type AdminSectionId =
  | 'inicio'
  | 'streamers'
  | 'canales'
  | 'personalidad'
  | 'reaction-roles'
  | 'miembros'
  | 'auditoria'
  | 'vips'
  | 'logros'
  | 'awards'
  | 'league'
  | 'juegos'
  | 'changelog';

export interface AdminSection {
  id: AdminSectionId;
  label: string;
  href: string;
  group: 'bot' | 'web';
}

export const ADMIN_SECTIONS: readonly AdminSection[] = [
  { id: 'inicio',         label: 'Inicio',             href: '/admin',                    group: 'bot' },
  { id: 'streamers',      label: 'Avisos de stream',   href: '/admin/bot/streamers',      group: 'bot' },
  { id: 'canales',        label: 'Dónde habla',        href: '/admin/bot/canales',        group: 'bot' },
  { id: 'personalidad',   label: 'Cómo habla',         href: '/admin/bot/personalidad',   group: 'bot' },
  { id: 'reaction-roles', label: 'Roles con reacción', href: '/admin/bot/reaction-roles', group: 'bot' },
  { id: 'miembros',       label: 'Miembros',           href: '/admin/bot/miembros',       group: 'bot' },
  { id: 'auditoria',      label: 'Registro',           href: '/admin/bot/auditoria',      group: 'bot' },
  { id: 'vips',           label: 'VIPs',               href: '/admin/vips',               group: 'web' },
  { id: 'logros',         label: 'Logros',             href: '/admin/logros',             group: 'web' },
  { id: 'awards',         label: 'Awards',             href: '/admin/awards',             group: 'web' },
  { id: 'league',         label: 'League',             href: '/admin/league',             group: 'web' },
  { id: 'juegos',         label: 'Juegos',             href: '/admin/juegos',             group: 'web' },
  { id: 'changelog',      label: 'Changelog',          href: '/admin/changelog',          group: 'web' },
];

/** Sección del menú para una ruta. Ignora la `/` final; `/admin/bot` cuenta como el inicio. */
export function sectionForPath(pathname: string): AdminSection | undefined {
  let path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/admin/bot') path = '/admin';
  return ADMIN_SECTIONS.find((s) => s.href === path);
}
