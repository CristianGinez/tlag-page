# Feature: bot-admin

Secciones del panel admin para ver y configurar el bot de Discord del TeamLag desde la web, sin SSH ni `convex run`.

## Conexión con el bot

El bot vive en otro repo (`tlag-discord-bot`), corre en Oracle Cloud y usa **Convex** como backend (deployment `fastidious-alpaca-497`; es de tipo Development aunque lo usa producción, así que las funciones se publican con `npx convex dev --once` desde el repo del bot).

- **Las funciones de Convex son internas** (`internalQuery`/`internalMutation`/`internalAction`), salvo `streamAnnouncer:listActive` (la usa la web pública en `news`) y los webhooks. Solo se pueden llamar con la **deploy key**.
- La deploy key (`CONVEX_DEPLOY_KEY`) está en las variables de entorno de Vercel, en el bot (Oracle) y en el MCP del bot. Nunca llega al bundle del cliente.
- La web llega a Convex solo desde los endpoints `/api/bot/*`: cada uno corre `requireBotAdmin()` (`lib/botApiAuth.ts`: Bearer de Supabase + `admin_users`) y luego crea un `ConvexHttpClient` con `setAdminAuth(CONVEX_DEPLOY_KEY)`.

```
PUBLIC_CONVEX_URL=https://<deployment>.convex.cloud
CONVEX_DEPLOY_KEY=<deploy key del deployment; solo servidor>
```

## Regla: nada privado en SSR

El chequeo de admin se hace en el cliente (la sesión de Supabase está en localStorage), así que **todo lo que una página `/admin*` lee en el frontmatter queda en el HTML para cualquiera**. Los datos privados se piden solo en el cliente, después de montar, vía `/api/*` con `Authorization: Bearer <access_token>`:

- `lib/botApi.ts` → `botGet<T>(path)` y `useBotData<T>(path, initial)` (devuelve `{ data, setData, loading, loadError, reload }`; `reload` no lanza y conserva los datos si falla).
- En el frontmatter solo van datos que ya son públicos en la web (categorías de Awards, VIPs, liga, catálogo de logros).

## El shell del admin

Todas las páginas `/admin*` usan `AdminShell` (`src/features/admin/components/AdminShell.astro`), con props `{ title, active, description? }` y un slot opcional `aside` a la derecha del título. El shell hace el único chequeo de admin (`src/features/admin/lib/adminGuard.ts`, en `astro:page-load`; redirige a `/` si no es admin), el menú lateral (`transition:persist`), la barra con ☰ para el celular, el h1 y el `<main>`. Las páginas no agregan Navbar, Footer, spinner, "← Volver" ni chequeo propio.

Las secciones del menú están en `ADMIN_SECTIONS` (`src/features/admin/lib/adminNav.ts`). Los estilos compartidos (`.adm-card`, `.adm-row`, `.adm-btn`, …) están en `src/shared/ui/admin/admin.css`, junto a `Toggle` y `optimisticToggle`.

## Rutas

| Ruta | Componente | Descripción |
|------|-----------|-------------|
| `/admin` | `BotHome.tsx` | Inicio: última actividad, números, en vivo, lo último que hizo y el resumen de 24 h |
| `/admin/bot` | — | Redirige (301) a `/admin` |
| `/admin/bot/streamers` | `StreamersManager.tsx` | Avisos de stream (Twitch/YouTube/Kick) |
| `/admin/bot/canales` | `ChannelsManager.tsx` | Dónde habla: modo y cooldown por canal |
| `/admin/bot/personalidad` | `PersonalityView.tsx` | Cómo habla: personalidad aprendida y reaprender |
| `/admin/bot/reaction-roles` | `ReactionRolesManager.tsx` | Roles con reacción |
| `/admin/bot/miembros` | `MembersTable.tsx` | Miembros (solo lectura) |
| `/admin/bot/auditoria` | `ActivityLog.tsx` | Registro de decisiones, con filtro y "Cargar más" |

Endpoints: `/api/bot/streamers|channels|personality|reaction-roles` (GET; POST con `{ action, ...args }`) y, solo GET, `/api/bot/members`, `/api/bot/activity`, `/api/bot/interventions?decision=&cursor=` y `/api/bot/live`.

## Agregar una sección

1. Identificar las funciones de Convex que necesita. Si son nuevas, crearlas como internas en el repo del bot y publicarlas.
2. Agregar el endpoint `src/pages/api/bot/<nombre>.ts` copiando el patrón de `streamers.ts`: `requireBotAdmin()` primero, luego `ConvexHttpClient` + `setAdminAuth(CONVEX_DEPLOY_KEY)`; GET para leer y POST con `{ action, ...args }` para escribir. Responder con `json({ ok: true, result })`.
3. Crear el componente React en `src/features/bot-admin/components/`, que pida los datos con `useBotData`/`botGet` y use las clases `.adm-*`.
4. Crear la página `src/pages/admin/bot/<nombre>.astro`: solo `<AdminShell title="…" active="<id>"><Componente client:load /></AdminShell>`, sin leer nada privado en el frontmatter.
5. Agregar el id a `AdminSectionId` y la entrada a `ADMIN_SECTIONS` en `src/features/admin/lib/adminNav.ts` (orden: las del bot primero, luego las de la web), y actualizar la lista esperada en `adminNav.test.ts`.
