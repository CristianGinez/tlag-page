import type { Platform } from '../types';

/** Nombre visible de cada plataforma. */
export const PLATFORM_LABEL: Record<Platform, string> = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' };

/** Clase de `admin.css` con el color de la plataforma (solo para el texto con su nombre). */
export const PLATFORM_CLASS: Record<Platform, string> = { twitch: 'adm-tw', youtube: 'adm-yt', kick: 'adm-kk' };
