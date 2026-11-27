import { ConvexHttpClient } from 'convex/browser';

const CONVEX_URL = import.meta.env.PUBLIC_CONVEX_URL as string;
const CONVEX_DEPLOY_KEY = import.meta.env.CONVEX_DEPLOY_KEY as string | undefined;

if (!CONVEX_URL) {
  console.warn('[bot-admin] PUBLIC_CONVEX_URL no configurado — Convex desactivado');
}

/**
 * Cliente HTTP de Convex para SSR (solo servidor: usa la deploy key).
 * Las funciones del bot son internas y Convex solo deja llamarlas con la clave.
 * null si PUBLIC_CONVEX_URL no está configurado.
 */
export const convex = CONVEX_URL ? new ConvexHttpClient(CONVEX_URL) : null;

if (convex && CONVEX_DEPLOY_KEY) {
  // setAdminAuth existe en runtime pero no está en los tipos públicos.
  (convex as unknown as { setAdminAuth(key: string): void }).setAdminAuth(CONVEX_DEPLOY_KEY);
}
