import { describe, it, expect } from 'vitest';
import { ADMIN_SECTIONS, sectionForPath } from './adminNav';

describe('ADMIN_SECTIONS', () => {
  it('tiene 13 secciones y las 7 primeras son del bot', () => {
    expect(ADMIN_SECTIONS).toHaveLength(13);
    expect(ADMIN_SECTIONS.slice(0, 7).every((s) => s.group === 'bot')).toBe(true);
    expect(ADMIN_SECTIONS.slice(7).every((s) => s.group === 'web')).toBe(true);
  });

  it('usa las etiquetas y los href del spec, en orden', () => {
    expect(ADMIN_SECTIONS.map((s) => [s.label, s.href])).toEqual([
      ['Inicio', '/admin'],
      ['Avisos de stream', '/admin/bot/streamers'],
      ['Dónde habla', '/admin/bot/canales'],
      ['Cómo habla', '/admin/bot/personalidad'],
      ['Roles con reacción', '/admin/bot/reaction-roles'],
      ['Miembros', '/admin/bot/miembros'],
      ['Registro', '/admin/bot/auditoria'],
      ['VIPs', '/admin/vips'],
      ['Logros', '/admin/logros'],
      ['Awards', '/admin/awards'],
      ['League', '/admin/league'],
      ['Juegos', '/admin/juegos'],
      ['Changelog', '/admin/changelog'],
    ]);
  });
});

describe('sectionForPath', () => {
  it('reconoce el inicio con y sin barra final, y /admin/bot', () => {
    expect(sectionForPath('/admin')?.id).toBe('inicio');
    expect(sectionForPath('/admin/')?.id).toBe('inicio');
    expect(sectionForPath('/admin/bot')?.id).toBe('inicio');
  });

  it('reconoce secciones con barra final', () => {
    expect(sectionForPath('/admin/bot/streamers/')?.id).toBe('streamers');
    expect(sectionForPath('/admin/vips')?.id).toBe('vips');
  });

  it('devuelve undefined fuera del menú', () => {
    expect(sectionForPath('/admin/nada')).toBeUndefined();
    expect(sectionForPath('/vips')).toBeUndefined();
  });
});
