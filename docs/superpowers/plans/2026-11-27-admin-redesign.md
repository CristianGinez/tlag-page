# Rediseño del panel admin — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Skills por tipo de tarea:** las tareas de lógica (1, 2, 3) usan `superpowers:test-driven-development`. Las tareas de UI (3 a 12) cargan `frontend-design:frontend-design` antes de escribir markup y siguen la sección "Estilo" del spec al pie de la letra. El mockup aprobado está en `.superpowers/brainstorm/7952-1795752926/content/estilo-mezcla.html`: ábrelo en el navegador como referencia visual.

**Goal:** Reunir las 13 secciones del panel admin en un solo shell con menú lateral, un único chequeo de admin y un estilo tranquilo, y abrir el panel directamente en el inicio del bot.

**Architecture:** Un `AdminShell.astro` reemplaza a `BotAdminLayout` y a los envoltorios de cada página. Lleva su propio menú (sin el Navbar ni el Footer públicos), un único chequeo de admin en `astro:page-load` y las clases de estilo compartidas. Cada página solo importa el shell y el componente de su feature. Los datos privados se piden siempre en el cliente, a `/api/*` con Bearer; nunca en SSR.

**Tech Stack:** Astro 5 SSR + `<ClientRouter />`, React 19 islands, Tailwind v4, Supabase (auth con PKCE en localStorage), Convex (repo `tlag-discord-bot`, deployment `fastidious-alpaca-497`), vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-admin-redesign-design.md`

## Global Constraints

- Todo el texto de la interfaz va en español y en tono normal. **Sin MAYÚSCULAS**, salvo el logo `TEAMLAG` y el título h1 de cada página.
- Tipografía: **Inter** para todo. **Orbitron solo** en el logo y en el h1 de cada página (18–20 px). Los números de los KPIs van en Inter semibold. Las horas y los logs usan `ui-monospace, SFMono-Regular, Menlo, monospace`. No se carga JetBrains Mono.
- Colores exactos:
  - fondo `#0d0d0e`, menú `#0a0a0b`, tarjetas `#111113`, bordes `#1f1f23`
  - texto `#ececef`, secundario `#a3a3ad`, apagado `#6e6e78`
  - acento único `#dc2626`
- El rojo se usa solo en el botón principal, los interruptores encendidos, "en vivo" y la sección activa (franja de 2 px `inset 2px 0 0 #dc2626` + degradado `rgba(220,38,38,.16)→0`).
- Colores de plataforma, solo en el texto de la plataforma: Twitch `#a78bfa`, Kick `#4ade80`, YouTube `#f87171`.
- Radio de 8 px y bordes de 1 px. **Prohibido:** `blur`, sombras de color, `animate-pulse`, gradientes por módulo, emojis en títulos y en el menú.
- Las acciones destructivas usan un botón gris con texto rojo y piden confirmación.
- **Ningún dato privado se lee en SSR en páginas `/admin*`.** Solo se permiten datos ya públicos en la web: categorías de Awards, VIPs, liga y catálogo de logros.
- Se conservan las URLs existentes. `/admin/bot` redirige a `/admin`.
- Cada feature importa solo de `@/shared/*` y del cliente de Supabase (`@/features/auth/lib/supabase`). Las páginas orquestan.
- Verificación de cada tarea:
  - `pnpm test` en verde;
  - `pnpm astro check` **sin errores nuevos** (la línea base es **61 errores**, todos previos); comparar el conteo;
  - `pnpm build` termina con `Complete!`.

## Review Focus

1. **Visitante sin sesión o no admin en cualquier `/admin*`:** debe ser redirigido a `/`, y el HTML que devuelve el servidor no debe traer datos privados. Lo cubren el test de `isAdminUser` (tarea 3) y la comprobación con `curl` (tarea 13).
2. **Navegar entre secciones con View Transitions:** el menú no parpadea (`transition:persist`), la sección activa cambia, los scripts se reinician en `astro:page-load` sin duplicar listeners y los `setInterval` se limpian en `astro:before-swap`. Se comprueba a mano en la tarea 13, y la limpieza del intervalo se prueba en la tarea 8.
3. **Celular a 375 px:** ☰ abre el menú. Se cierra al elegir una sección, con `Escape` y tocando fuera, y el contenido nunca queda debajo del menú. Se comprueba a mano en la tarea 13.
4. **Datos vacíos o que fallan:** si la API devuelve 500 o Convex no responde, cada sección muestra un mensaje de error legible; nunca queda en blanco. Si nadie está en vivo: "Nadie en vivo ahora". Si no hay actividad: "Todavía no hay actividad". Lo cubren los tests de `activity.ts` (tarea 2) y la tarea 12.
5. **Un interruptor que no logra guardar:** vuelve a su estado anterior y muestra el error en la fila. Lo cubre el test de `optimisticToggle` (tarea 3) y se usa en las tareas 4 y 5.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `tlag-discord-bot/convex/interventions.ts` | + `recent` (internalQuery paginada, con `channelName`) |
| `src/features/bot-admin/lib/activity.ts` (+ `.test.ts`) | Funciones puras: `decisionLabel`, `relativeTime`, `liveDuration`, `isDecision` |
| `src/pages/api/bot/activity.ts`, `src/pages/api/bot/interventions.ts`, `src/pages/api/bot/live.ts` | Endpoints nuevos (Bearer + deploy key) |
| `src/features/admin/lib/adminNav.ts` (+ `.test.ts`) | Lista de las 13 secciones y `sectionForPath` |
| `src/features/admin/lib/adminGuard.ts` (+ `.test.ts`) | `isAdminUser` (atajo del claim + `admin_users`) |
| `src/features/admin/components/AdminShell.astro` | Shell: `<head>` vía `Layout`, menú, barra móvil, chequeo de admin, `<slot/>` |
| `src/shared/ui/admin/admin.css` | Clases de estilo compartidas (`.adm-*`) |
| `src/shared/ui/admin/Toggle.tsx`, `src/shared/ui/admin/optimisticToggle.ts` (+ `.test.ts`) | Interruptor accesible y la lógica de guardado optimista |
| `src/features/bot-admin/components/*` | Reestilo + pantallas nuevas `BotHome.tsx` y `ActivityLog.tsx` |
| `src/features/awards/components/AwardsResults.tsx` | Resultados de votos (sale de `admin.astro`) |
| `src/features/community/components/VipAccountLinks.tsx` | Vinculación VIP ↔ Google (sale de `admin.astro`) |
| `src/features/achievements/components/GrantBadge.tsx` | Otorgar logros (sale de `admin.astro`) |
| `src/features/admin/components/ChangelogForm.tsx` | Publicar changelog (sale de `admin.astro`) |
| `src/pages/admin.astro` | Pasa a ser el inicio del bot |
| `src/pages/admin/bot/index.astro` | Redirige a `/admin` |
| `src/pages/admin/{logros,changelog}.astro` | Páginas nuevas |
| Se borra | `src/features/bot-admin/components/BotAdminLayout.astro` |

---

### Task 1: `interventions:recent` en Convex (repo del bot)

**Files:**
- Modify: `C:\Users\paolo\Desktop\cosas\tlag page\tlag-discord-bot\convex\interventions.ts`
- Verify script (no se commitea): `<scratchpad>/check-recent.cjs`

**Interfaces:**
- Produces: la `internalQuery` `interventions:recent` con args `{ decisions?: Decision[], paginationOpts: PaginationOptions }`. Devuelve `{ page: Array<{ _id, channelId, channelName: string | null, decision, reason?, confidence?, ts }>, isDone: boolean, continueCursor: string }`, ordenado por `ts` de forma descendente. `Decision` = `"responded" | "skipped_filter" | "skipped_classifier" | "skipped_human_replied" | "error"`.

- [ ] **Step 1:** Implementar `recent` en `convex/interventions.ts`, reutilizando el `decisionValidator` existente y `paginationOptsValidator` de `convex/server`.
  - Consulta `botInterventionsLog` con el índice `by_ts` en orden `desc`.
  - Si `decisions` viene con datos, filtra con `.filter(q => q.or(...decisions.map(d => q.eq(q.field("decision"), d))))` y después `.paginate(paginationOpts)`.
  - Resuelve `channelName` por fila: primero `channels.by_channel_id` → `name`; si no existe, `null`. Usa un `Map` para no repetir lecturas del mismo canal.
- [ ] **Step 2:** Publicarla con `npx convex dev --once` desde el repo del bot. Esperado: `Convex functions ready!`. **No usar `convex deploy`**, porque el deployment es de tipo Development.
- [ ] **Step 3:** Verificar con un script en el scratchpad. Usa `ConvexHttpClient` + `setAdminAuth(process.env.CONVEX_DEPLOY_KEY)` y carga `dotenv` desde el repo del bot con `require` y la ruta absoluta.
  - Llamar a `interventions:recent` con `{ paginationOpts: { numItems: 5, cursor: null } }`. Esperado: un objeto con `page` (como mucho 5 filas, con `ts` descendente) e `isDone` booleano.
  - Llamarla con `decisions: ["responded","error"]`. Esperado: todas las filas tienen una de esas dos decisiones.
  - Llamarla **sin** clave. Esperado: `Could not find public function`.
- [ ] **Step 4:** Commit en el repo del bot, **solo** de `convex/interventions.ts`:

```bash
git add convex/interventions.ts
git commit -m "feat(convex): interventions:recent paginada con nombre de canal"
```

---

### Task 2: Lógica de actividad y endpoints `/api/bot/activity`, `/api/bot/interventions` y `/api/bot/live`

**Files:**
- Create: `src/features/bot-admin/lib/activity.ts`, `src/features/bot-admin/lib/activity.test.ts`
- Create: `src/pages/api/bot/activity.ts`, `src/pages/api/bot/interventions.ts`, `src/pages/api/bot/live.ts`
- Modify: `src/features/bot-admin/types.ts`: agregar `Decision`, cambiar `BotInterventionLog` a `{ _id: string; channelId: string; channelName: string | null; decision: Decision; reason?: string; confidence?: number; ts: number }`, y agregar `LiveStream` y `BotActivity`.

**Interfaces:**
- Consumes: `interventions:recent` y `interventions:stats24h` (tarea 1), `streamAnnouncer:listActive`, y `requireBotAdmin`/`json` de `@/features/bot-admin/lib/botApiAuth`.
- Produces:
  - `DECISIONS: readonly Decision[]` (en el orden del validador)
  - `isDecision(x: unknown): x is Decision`
  - `decisionLabel(d: Decision): string`
  - `relativeTime(ts: number, now: number): string`
  - `liveDuration(startedAt: number, now: number): string`
  - `type LiveStream = { platform: 'twitch'|'youtube'|'kick'; title: string; category: string|null; streamerAvatarUrl: string|null; streamUrl: string; startedAt: number; displayName: string; accentColor: string|null }`
  - `type BotActivity = { latestTs: number|null; recent: BotInterventionLog[]; stats: { total: number; responded: number; skipped_filter: number; skipped_classifier: number; skipped_human_replied: number; error: number; responseRate: number } }`
  - `GET /api/bot/activity` → `{ ok: true, result: BotActivity }`. `recent` tiene como mucho 8 filas, solo `responded` y `error`. `latestTs` es el `ts` de la fila más reciente de cualquier tipo, o `null`.
  - `GET /api/bot/interventions?decision=<Decision>&cursor=<string>` → `{ ok: true, result: { page: BotInterventionLog[], isDone, continueCursor } }` con `numItems: 50`. Sin `decision` trae todas. Con un `decision` inválido responde `400 { error: 'Decisión inválida' }`.
  - `GET /api/bot/live` → `{ ok: true, result: LiveStream[] }`.

- [ ] **Step 1: Tests que fallan** en `activity.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { decisionLabel, relativeTime, liveDuration, isDecision, DECISIONS } from './activity';

const MIN = 60_000, H = 60 * MIN, D = 24 * H, NOW = 1_800_000_000_000;

describe('decisionLabel', () => {
  it('usa lenguaje simple', () => {
    expect(decisionLabel('responded')).toBe('respondió');
    expect(decisionLabel('skipped_filter')).toBe('decidió no hablar');
    expect(decisionLabel('skipped_classifier')).toBe('decidió no hablar');
    expect(decisionLabel('skipped_human_replied')).toBe('un humano respondió antes');
    expect(decisionLabel('error')).toBe('error');
  });
});

describe('isDecision', () => {
  it('acepta las cinco y nada más', () => {
    for (const d of DECISIONS) expect(isDecision(d)).toBe(true);
    expect(isDecision('borrar_todo')).toBe(false);
    expect(isDecision(undefined)).toBe(false);
  });
});

describe('relativeTime', () => {
  it.each([
    [NOW - 20_000, 'hace un momento'],
    [NOW - 3 * MIN, 'hace 3 min'],
    [NOW - 59 * MIN, 'hace 59 min'],
    [NOW - 2 * H, 'hace 2 h'],
    [NOW - 1 * D, 'hace 1 día'],
    [NOW - 2 * D - H, 'hace 2 días'],
    [NOW + 5 * MIN, 'hace un momento'], // reloj desfasado: nunca "en el futuro"
  ])('%i → %s', (ts, txt) => expect(relativeTime(ts, NOW)).toBe(txt));
});

describe('liveDuration', () => {
  it.each([
    [NOW - 15 * MIN, '15 min'],
    [NOW - 80 * MIN, '1 h 20 min'],
    [NOW - 2 * H, '2 h'],
    [NOW - 30_000, '1 min'],
  ])('%i → %s', (start, txt) => expect(liveDuration(start, NOW)).toBe(txt));
});
```

- [ ] **Step 2:** `pnpm test src/features/bot-admin/lib/activity.test.ts`. Esperado: FALLA (el módulo no existe).
- [ ] **Step 3:** Implementar `activity.ts` con las firmas de arriba. Es código puro, sin imports de Astro ni de Supabase.
- [ ] **Step 4:** `pnpm test`. Esperado: todo en verde.
- [ ] **Step 5:** Implementar los tres endpoints copiando el patrón de `src/pages/api/bot/streamers.ts`: `requireBotAdmin` → `ConvexHttpClient` + `setAdminAuth(import.meta.env.CONVEX_DEPLOY_KEY)` → `json(...)`. Ante un error: `console.error('[api/bot/<x>]', ...)` y 500.
  - `activity` hace tres llamadas en paralelo: `recent` con `{decisions:['responded','error'], paginationOpts:{numItems:8,cursor:null}}`, `recent` con `{paginationOpts:{numItems:1,cursor:null}}` y `stats24h`.
  - `interventions` valida `decision` con `isDecision`.
- [ ] **Step 6:** Ejecutar `pnpm build` (esperado: `Complete!`) y `pnpm astro check`, y comparar el conteo con 61.
- [ ] **Step 7:** Commit.

```bash
git add src/features/bot-admin/lib/activity.ts src/features/bot-admin/lib/activity.test.ts src/features/bot-admin/types.ts src/pages/api/bot/activity.ts src/pages/api/bot/interventions.ts src/pages/api/bot/live.ts
git commit -m "feat(bot-admin): endpoints de actividad, registro y en vivo"
```

---

### Task 3: Shell del admin, navegación, chequeo de admin y piezas de UI compartidas

**Files:**
- Create: `src/features/admin/lib/adminNav.ts` + `.test.ts`
- Create: `src/features/admin/lib/adminGuard.ts` + `.test.ts`
- Create: `src/features/admin/components/AdminShell.astro`
- Create: `src/shared/ui/admin/admin.css`, `src/shared/ui/admin/Toggle.tsx`, `src/shared/ui/admin/optimisticToggle.ts` + `.test.ts`

**Interfaces:**
- Produces:
  - `type AdminSectionId = 'inicio'|'streamers'|'canales'|'personalidad'|'reaction-roles'|'miembros'|'auditoria'|'vips'|'logros'|'awards'|'league'|'juegos'|'changelog'`
  - `interface AdminSection { id: AdminSectionId; label: string; href: string; group: 'bot' | 'web' }`
  - `ADMIN_SECTIONS: readonly AdminSection[]`, con las etiquetas, el orden y los href exactos del spec (sección "Menú lateral"):
    - Inicio `/admin`
    - Avisos de stream `/admin/bot/streamers`
    - Dónde habla `/admin/bot/canales`
    - Cómo habla `/admin/bot/personalidad`
    - Roles con reacción `/admin/bot/reaction-roles`
    - Miembros `/admin/bot/miembros`
    - Registro `/admin/bot/auditoria`
    - VIPs `/admin/vips`
    - Logros `/admin/logros`
    - Awards `/admin/awards`
    - League `/admin/league`
    - Juegos `/admin/juegos`
    - Changelog `/admin/changelog`
  - `sectionForPath(pathname: string): AdminSection | undefined`: ignora la `/` final, y `/admin/bot` equivale a `inicio`.
  - `isAdminUser(user: { id: string; app_metadata?: { is_admin?: unknown } } | null | undefined, client?: SupabaseLike): Promise<boolean>`. Si el claim `is_admin === true`, devuelve `true` sin consultar. Si no, consulta `admin_users` por `user_id`; si hay fila, `true`; si hay error o no hay fila, `false`; sin usuario, `false`. `SupabaseLike` es el subconjunto mínimo de `from().select().eq().maybeSingle()`, para poder inyectar un cliente falso en los tests. Por defecto usa `supabase` de `@/features/auth/lib/supabase`.
  - `optimisticToggle<T>(current: T, next: T, save: () => Promise<void>, apply: (v: T) => void): Promise<{ ok: true } | { ok: false; error: string }>`. Aplica `next`, guarda y, si falla, vuelve a aplicar `current` y devuelve el error.
  - `<Toggle checked={boolean} onChange={(v: boolean) => void} label={string} disabled?={boolean} />`: un `button` con `role="switch"` y `aria-checked`, de 30×17 px. Encendido es `#dc2626` y apagado `#34343a`.
  - `AdminShell.astro` con props `{ title: string; active: AdminSectionId; description?: string }`. El h1 usa la clase `adm-title`. Renderiza `<slot />` dentro de `<main>` y, cuando confirma que el usuario es admin, dispara en `document` el evento `admin:ready`.
  - Clases en `admin.css`: `.adm-root`, `.adm-title`, `.adm-desc`, `.adm-card`, `.adm-label`, `.adm-num`, `.adm-btn`, `.adm-btn-ghost`, `.adm-btn-danger`, `.adm-input`, `.adm-row`, `.adm-mono`, `.adm-live`, `.adm-empty`, `.adm-error`, y `.adm-tw` / `.adm-kk` / `.adm-yt` para los colores de plataforma.

- [ ] **Step 1: Tests que fallan.**
  - `adminNav.test.ts`:
    - hay 13 secciones; las 7 primeras tienen `group: 'bot'`;
    - las etiquetas y los href son los de la lista de arriba (comparar con `toEqual` contra un arreglo literal);
    - `sectionForPath('/admin')?.id === 'inicio'`, `('/admin/')` → `inicio`, `('/admin/bot')` → `inicio`, `('/admin/bot/streamers/')` → `streamers`, `('/admin/vips')` → `vips`, `('/admin/nada')` → `undefined`, `('/vips')` → `undefined`.
  - `adminGuard.test.ts`, con un cliente falso que cuenta las llamadas:
    - claim `true` → `true` y 0 consultas;
    - usuario `null` → `false`;
    - la consulta devuelve `{data:{user_id:'u'}}` → `true`;
    - devuelve `{data:null}` → `false`;
    - devuelve `{error:{message:'x'}}` → `false`.
  - `optimisticToggle.test.ts`:
    - si `save` se resuelve: `apply` recibe `[next]` y el resultado es `{ok:true}`;
    - si `save` lanza `new Error('sin red')`: `apply` recibe `[next, current]` y el resultado es `{ok:false, error:'sin red'}`.
- [ ] **Step 2:** `pnpm test`. Esperado: FALLAN los tres archivos nuevos.
- [ ] **Step 3:** Implementar `adminNav.ts`, `adminGuard.ts` y `optimisticToggle.ts`.
- [ ] **Step 4:** `pnpm test`. Esperado: todo en verde.
- [ ] **Step 5:** Implementar `admin.css` con los valores de "Global Constraints". El archivo se importa en `AdminShell.astro`. Implementar también `Toggle.tsx`.
- [ ] **Step 6:** Implementar `AdminShell.astro`. Envuelve `Layout` (con `title={\`${title} — Admin TeamLag\`}`), **sin** `Navbar` ni `Footer`.
  - **Estado inicial:** una sola pantalla "Verificando acceso…" (texto, sin spinner animado). El contenido queda `hidden` hasta confirmar.
  - **Script `astro:page-load`:**
    - `supabase.auth.getSession()`;
    - si no hay usuario o `isAdminUser` da `false` → `window.location.href = '/'`;
    - si es admin: muestra el contenido, pone el correo en el pie del menú y dispara `document.dispatchEvent(new Event('admin:ready'))`.
  - **Menú (`<aside transition:persist="admin-nav">`):**
    - generado desde `ADMIN_SECTIONS`, agrupado "Bot" / "Web";
    - la sección activa lleva `aria-current="page"`; se recalcula en `astro:page-load` con `sectionForPath(location.pathname)`, porque el aside persiste entre páginas;
    - al pie: "← Ver la web" (`/`), el correo y "Cerrar sesión", que llama a `supabase.auth.signOut()` y luego va a `/`.
  - **Debajo de `md`:**
    - el menú se oculta y aparece una barra superior con ☰ y el título;
    - ☰ abre el menú como panel con `aria-expanded`;
    - el panel se cierra al navegar (`astro:after-swap`), con `Escape` y al tocar el fondo.
- [ ] **Step 7:** Comprobar el shell montándolo provisionalmente en una página de prueba no versionada. Abrir `/admin/_shell-test` con `pnpm dev`, revisar a 1280 px y a 375 px, y **borrar esa página** antes del commit.
- [ ] **Step 8:** `pnpm test`, `pnpm build` y `pnpm astro check` (≤ 61 errores).
- [ ] **Step 9:** Commit.

```bash
git add src/features/admin src/shared/ui/admin
git commit -m "feat(admin): shell con menú lateral, chequeo de admin único y estilos compartidos"
```

---

### Task 4: Avisos de stream

**Files:**
- Modify: `src/pages/admin/bot/streamers.astro`, `src/features/bot-admin/components/StreamersManager.tsx`

**Interfaces:**
- Consumes: `AdminShell` (`active="streamers"`, `title="Avisos de stream"`), `Toggle`, `optimisticToggle`, `.adm-*` y `useBotData`/`botGet` (`src/features/bot-admin/lib/botApi.ts`, que ya existen).

- [ ] **Step 1:** La página usa `<AdminShell title="Avisos de stream" active="streamers" description="Cuando alguien de la lista empieza un directo, el bot avisa en Discord.">` en lugar de `BotAdminLayout`.
- [ ] **Step 2:** Reestilar `StreamersManager`:
  - **Lista** primero: avatar, nombre, plataforma con su color y "· en vivo" si corresponde. El `Toggle` de `enabled` guarda al instante con `optimisticToggle` y muestra el error en la fila si falla.
  - **Acciones** "Editar" y "Quitar" en gris a la derecha; "Quitar" pide confirmación.
  - **Formulario "Agregar"** dentro de un panel que abre el botón `+ Agregar` del encabezado.
  - Se conservan **todas** las acciones actuales de la API: `addTwitch`, `addYoutube`, `addKick`, `remove`, `update` y `setEnabled`.
- [ ] **Step 3:** Revisar a mano en `pnpm dev`, logueado como admin: agregar, editar y quitar funcionan; un toggle con la red cortada (DevTools → Offline) vuelve atrás y muestra el error.
- [ ] **Step 4:** `pnpm test`, `pnpm build` y `pnpm astro check` (≤ 61).
- [ ] **Step 5:** Commit: `feat(admin): avisos de stream en el shell nuevo`.

---

### Task 5: Dónde habla y Cómo habla

**Files:**
- Modify: `src/pages/admin/bot/canales.astro`, `src/pages/admin/bot/personalidad.astro`, `src/features/bot-admin/components/ChannelsManager.tsx`, `src/features/bot-admin/components/PersonalityView.tsx`

**Interfaces:**
- Consumes: lo mismo que la tarea 4. `ConversationalMode` de `types.ts`.

- [ ] **Step 1:** Montar las dos páginas en `AdminShell`:
  - `canales`: título "Dónde habla", `active="canales"`, descripción "En qué canales puede hablar el bot solo y cada cuánto.";
  - `personalidad`: título "Cómo habla", `active="personalidad"`, descripción "Lo que el bot aprendió de cómo habla el server.".
- [ ] **Step 2:** `ChannelsManager`: una fila por canal con `#nombre`, el modo como control segmentado (Apagado / Pasivo / Útil / Charlatán ↔ `off|passive|helpful|chatty`), el cooldown en minutos y la personalidad del canal en un desplegable "Personalidad propia". Los cambios de modo guardan al instante y vuelven atrás si fallan, con el mismo patrón que `optimisticToggle`.
- [ ] **Step 3:** `PersonalityView`:
  - "Aprendió hace X" usa `relativeTime` y deja la fecha exacta en el `title`;
  - léxico como lista simple;
  - notas de estilo y mensajes de ejemplo en tarjetas `.adm-card`;
  - "Reaprender ahora" como `.adm-btn-ghost`, con confirmación y el texto "Esto tarda entre 30 y 60 segundos.".
- [ ] **Step 4:** Revisión manual, `pnpm test`, `pnpm build` y `pnpm astro check` (≤ 61).
- [ ] **Step 5:** Commit: `feat(admin): dónde habla y cómo habla en el shell nuevo`.

---

### Task 6: Roles con reacción y Miembros

**Files:**
- Modify: `src/pages/admin/bot/reaction-roles.astro`, `src/pages/admin/bot/miembros.astro`, `src/features/bot-admin/components/ReactionRolesManager.tsx`, `src/features/bot-admin/components/MembersTable.tsx`

- [ ] **Step 1:** Montar las dos páginas en `AdminShell`:
  - `reaction-roles`: título "Roles con reacción";
  - `miembros`: título "Miembros". La descripción conserva el texto actual sobre `/olvidame`.
- [ ] **Step 2:** `ReactionRolesManager`:
  - lista: emoji, rol, descripción y "Quitar" con confirmación;
  - el formulario de alta va dentro de un panel que abre `+ Agregar`;
  - después de agregar, la lista se refresca con `reload()` de `useBotData`, en vez del fetch manual que hay ahora.
- [ ] **Step 3:** `MembersTable`: búsqueda, el filtro "solo los que pidieron olvido" y el orden se mantienen. Las filas siguen el patrón `.adm-row`; si `joinedAt` existe, la fecha de ingreso va con `relativeTime`.
- [ ] **Step 4:** Revisión manual, `pnpm test`, `pnpm build` y `pnpm astro check` (≤ 61).
- [ ] **Step 5:** Commit: `feat(admin): roles con reacción y miembros en el shell nuevo`.

---

### Task 7: Registro

**Files:**
- Create: `src/features/bot-admin/components/ActivityLog.tsx`
- Modify: `src/pages/admin/bot/auditoria.astro` (reemplazar todo: ya no importa `convexClient`)

**Interfaces:**
- Consumes: `GET /api/bot/interventions` (tarea 2), `botGet`, `decisionLabel`, `relativeTime`, `DECISIONS`, `BotInterventionLog`.

- [ ] **Step 1:** `ActivityLog.tsx`:
  - **Filtro** "Todas" + una opción por decisión, con `decisionLabel`. Las dos "decidió no hablar" se distinguen con el sufijo "(filtro)" o "(clasificador)" **solo en el filtro**.
  - **Fila:** hora en `.adm-mono` (`HH:mm`, con la fecha completa en el `title`), `#canal` (`channelName ?? channelId`), la decisión, `reason` en gris si existe y la confianza en `%` si existe.
  - **"Cargar más"** usa `continueCursor` y desaparece cuando `isDone`.
  - **Estado vacío:** "Todavía no hay actividad".
  - **Error:** el mensaje de la API.
- [ ] **Step 2:** `auditoria.astro` usa `<AdminShell title="Registro" active="auditoria" description="Cada vez que el bot pensó si hablar o no, y qué decidió.">` + `<ActivityLog client:load />`.
- [ ] **Step 3:** Revisión manual: filtrar por "respondió" muestra solo esas filas y "Cargar más" agrega filas sin repetir. Luego `pnpm build` y `pnpm astro check`: el error previo `'convex' is possibly 'null'` de `auditoria.astro` debe desaparecer (≤ 60).
- [ ] **Step 4:** Commit: `feat(admin): registro del bot con filtro y paginación`.

---

### Task 8: Awards (editor + resultados)

**Files:**
- Create: `src/features/awards/components/AwardsResults.tsx`
- Modify: `src/pages/admin/awards.astro`, `src/features/awards/components/AwardsManager.tsx` (solo estilo)
- Read (fuente que se migra): `src/pages/admin.astro`, bloques `#awards-section` y la función `loadStats` del script (líneas ~199–310 y ~436–680)

**Interfaces:**
- Consumes: `getDashboardStats()` y `resetAllVotes()` de `src/features/admin/lib/admin.ts`. Se mueven a `src/features/awards/lib/adminStats.ts`, se actualiza el import, y se borra `admin.ts` si queda vacío.
- Produces: `<AwardsResults categories={Category[]} />` (las categorías se reciben como prop desde SSR, porque son públicas).

- [ ] **Step 1:** `AwardsResults.tsx` reproduce lo que hoy muestra `/admin`:
  - KPIs: votos totales, votantes únicos y nominado más votado;
  - rendimiento por categoría, ranking global, resumen y feed reciente;
  - resultados por categoría;
  - refresco cada 15 s con `setInterval` dentro de `useEffect`, con limpieza en el `return` del efecto.

  Estilo `.adm-*`, sin "Resumen Ejecutivo" en verde ni emojis.
- [ ] **Step 2:** El botón de reset es `.adm-btn-danger` con el texto "Borrar todos los votos". Pide escribir `BORRAR` en un `prompt` de confirmación y avisa que se guarda una copia antes de borrar (la Edge Function `admin-reset-votes` ya la guarda). Se quitan "💥 Destruyendo..." y textos similares.
- [ ] **Step 3:** `awards.astro` usa `<AdminShell title="Awards" active="awards">` con dos pestañas internas, **Resultados** (por defecto) y **Editor** (el `AwardsManager` actual), como botones con `aria-pressed`. Se quitan su chequeo de admin propio, el `loading-overlay` y "← Volver al panel".
- [ ] **Step 4:** Revisión manual: los números coinciden con los que muestra hoy `/admin`, y al cambiar de sección el intervalo se detiene (no hay llamadas a `get_admin_stats` en la pestaña Red después de salir).
- [ ] **Step 5:** `pnpm test`, `pnpm build` y `pnpm astro check` (≤ conteo anterior).
- [ ] **Step 6:** Commit: `feat(admin): awards con resultados y editor en el shell nuevo`.

---

### Task 9: VIPs (perfiles + vinculación de cuentas)

**Files:**
- Create: `src/features/community/components/VipAccountLinks.tsx`
- Modify: `src/pages/admin/vips.astro`, `src/features/community/components/VipsManager.tsx` (estilo)
- Read (fuente): `src/pages/admin.astro`, bloque `#vip-link-section` y las funciones `getAuthHeaders` y `loadVipLinkTable` y los handlers de vínculo (líneas ~183–198 y ~683–750)

**Interfaces:**
- Consumes: `GET /api/admin/vips` y `POST|DELETE /api/admin/vip-link`, que ya existen, con Bearer.

- [ ] **Step 1:** `VipAccountLinks.tsx` reproduce la tabla actual de vinculación (VIP ↔ correo de Google, vincular y desvincular) con estilo `.adm-*`. Desvincular pide confirmación.
- [ ] **Step 2:** `vips.astro` usa `<AdminShell title="VIPs" active="vips">`: primero una sección "Perfiles" (`VipsManager`) y después "Cuentas vinculadas" (`VipAccountLinks`). Se quita su chequeo propio.
- [ ] **Step 3:** Revisión manual, `pnpm build` y `pnpm astro check`.
- [ ] **Step 4:** Commit: `feat(admin): VIPs con vinculación de cuentas en el shell nuevo`.

---

### Task 10: Logros y Changelog (páginas nuevas)

**Files:**
- Create: `src/features/achievements/components/GrantBadge.tsx`, `src/pages/admin/logros.astro`
- Create: `src/features/admin/components/ChangelogForm.tsx`, `src/pages/admin/changelog.astro`
- Read (fuente): `src/pages/admin.astro`, bloques `#badge-admin` y `#changelog-form` y sus scripts

**Interfaces:**
- Consumes:
  - `POST /api/admin/grant-badge`, que ya existe, con Bearer;
  - `POST /api/admin/changelog` con body `{ version, notes, imageUrl }`; responde `{ ok: true }` o `{ error }` (commit `ff3e44b`);
  - `getBadgeCatalog()` en SSR, porque es público.

- [ ] **Step 1:** `GrantBadge.tsx`:
  - recibe `catalog` como prop y muestra el catálogo como lista simple;
  - formulario con correo + logro (`select`) + "Otorgar";
  - el resultado aparece en la línea debajo, en verde o rojo según el estado.
- [ ] **Step 2:** `ChangelogForm.tsx` reproduce el formulario actual (versión, imagen opcional y notas, una por línea), envía con Bearer y muestra el estado.
  - El botón principal es `.adm-btn` (rojo), ya no azul Discord, con el texto "Publicar en Discord".
  - Debajo del formulario va una vista previa simple: el título `Actualización v{version}` y las notas como lista.
- [ ] **Step 3:** Las páginas usan:
  - `<AdminShell title="Logros" active="logros" description="Dar un logro a mano a un usuario.">`;
  - `<AdminShell title="Changelog" active="changelog" description="Publica las novedades en Discord y en la web.">`.
- [ ] **Step 4:** Revisión manual de Logros: otorgar un logro a tu propio correo funciona y aparece el mensaje. El Changelog **no se publica de prueba**: solo se comprueba que, si falta la versión, aparece el error "Falta la versión" que devuelve la API.
- [ ] **Step 5:** `pnpm build` y `pnpm astro check`.
- [ ] **Step 6:** Commit: `feat(admin): páginas de logros y changelog`.

---

### Task 11: League y Juegos en el shell

**Files:**
- Modify: `src/pages/admin/league.astro`, `src/pages/admin/juegos.astro`, y los estilos de `src/features/parsec-league/components/LeagueTeamsManager.tsx`, `LeagueFixtureManager.tsx` y `src/features/games/components/GamesManager.tsx`

- [ ] **Step 1:** Las dos páginas usan `AdminShell`:
  - `league`: título "League", con las pestañas internas **Fixture** y **Equipos**, igual que Awards;
  - `juegos`: título "Juegos".

  Se quitan sus chequeos de admin propios, sus spinners y sus "Volver". La lectura SSR de `league_teams` y del fixture se mantiene, porque son datos públicos.
- [ ] **Step 2:** Reestilar los tres managers con `.adm-*`, sin cambiar sus llamadas a la API.
- [ ] **Step 3:** Revisión manual, `pnpm build` y `pnpm astro check`.
- [ ] **Step 4:** Commit: `feat(admin): league y juegos en el shell nuevo`.

---

### Task 12: Inicio del bot en `/admin` y limpieza

**Files:**
- Create: `src/features/bot-admin/components/BotHome.tsx`
- Modify (reemplazo total): `src/pages/admin.astro`
- Modify: `src/pages/admin/bot/index.astro` (redirección)
- Delete: `src/features/bot-admin/components/BotAdminLayout.astro`, y `src/features/admin/lib/admin.ts` si quedó vacío en la tarea 8
- Modify: `src/features/bot-admin/README.md` y `CLAUDE.md` (la sección "Discord bot admin" y las páginas de admin), para reflejar el shell y la regla de "no SSR privado"

**Interfaces:**
- Consumes: `botGet` y `useBotData`; `GET /api/bot/streamers|channels|personality|live|activity`; `relativeTime`, `liveDuration` y `decisionLabel`; `LiveStream` y `BotActivity`.

- [ ] **Step 1:** `BotHome.tsx` sigue la sección "Inicio del bot" del spec, en este orden:
  1. A la derecha del título: "Última actividad hace X", con `relativeTime(latestTs)`, o "Sin actividad registrada" si es `null`.
  2. Tres `.adm-card`:
     - "Streamers": `activos/total`;
     - "Canales donde habla": modos `!== 'off'`;
     - "Aprendió": `relativeTime(lastLearnedAt)` o "Nunca".
  3. "En vivo ahora": avatar, `displayName`, la plataforma con su color y `liveDuration(startedAt)`, con enlace a `streamUrl`. Si está vacío: "Nadie en vivo ahora".
  4. "Lo último que hizo": hasta 8 filas con hora `.adm-mono`, `#canal` y `decisionLabel`, más el enlace "Ver registro →" a `/admin/bot/auditoria`.
  5. Una línea de resumen: `Hoy: {responded} respuestas · {skipped_filter + skipped_classifier + skipped_human_replied} mensajes ignorados`.

  Cada bloque maneja su propio estado de carga y de error, de modo que si falla un endpoint los demás siguen visibles. "En vivo" y "Actividad" se refrescan cada 60 s, con limpieza en el `useEffect`.
- [ ] **Step 2:** `admin.astro` pasa a ser `<AdminShell title="Bot" active="inicio"><BotHome client:load /></AdminShell>`. Se borra **todo** el contenido anterior: tarjetas de módulos, VIP link, awards, logros, changelog y sus scripts, ya migrados en las tareas 8 a 10. Antes de borrar, comprobar con `grep` que cada `id` del archivo viejo tiene su equivalente migrado.
- [ ] **Step 3:** `src/pages/admin/bot/index.astro` queda como `return Astro.redirect('/admin', 301);` en el frontmatter.
- [ ] **Step 4:** Borrar `BotAdminLayout.astro`. `grep -r "BotAdminLayout" src` debe quedar vacío.
- [ ] **Step 5:** Actualizar `src/features/bot-admin/README.md` y `CLAUDE.md`:
  - el shell (`AdminShell`, `ADMIN_SECTIONS`);
  - cómo agregar una sección;
  - "datos privados solo en el cliente vía `/api/*` con Bearer";
  - las funciones de Convex son internas y la deploy key está en Vercel, en el bot (Oracle) y en el MCP.
- [ ] **Step 6:** `pnpm test`, `pnpm build` y `pnpm astro check` (≤ conteo anterior).
- [ ] **Step 7:** Commit: `feat(admin): inicio del bot en /admin y limpieza del panel viejo`.

---

### Task 13: Verificación final

- [ ] **Step 1:** `pnpm test`, `pnpm build` y `pnpm astro check`. Anotar el conteo final, que debe ser ≤ 60.
- [ ] **Step 2:** Comprobar sin sesión que no hay datos privados en el HTML.
  - Con `pnpm preview`, recorrer `/admin`, `/admin/bot/streamers`, `canales`, `personalidad`, `reaction-roles`, `miembros`, `auditoria`, `/admin/vips`, `logros`, `awards`, `league`, `juegos` y `changelog`, buscando cada vez `discordUserId|botIdentity|lexicon|platformLogin|reason|initialMembers`.
  - Esperado: 0 coincidencias en todas.
  - `curl -s -o /dev/null -w "%{http_code}" http://localhost:4321/api/bot/activity` → `401`, y lo mismo para `interventions` y `live`.
- [ ] **Step 3:** Recorrido manual logueado como admin, a 1280 px y a 375 px, revisando los 5 puntos de "Review Focus":
  - las 13 secciones cargan dentro del shell, la activa se marca y no aparecen el Navbar ni el Footer públicos;
  - `/admin/bot` redirige a `/admin`;
  - un usuario que no es admin vuelve a `/`.
- [ ] **Step 4:** Revisar que no queden restos del estilo viejo: `grep -rnE "animate-pulse|blur-3xl|font-orbitron|uppercase tracking" src/pages/admin* src/features/{admin,bot-admin}/components src/features/awards/components/AwardsResults.tsx src/features/community/components/VipAccountLinks.tsx src/features/achievements/components/GrantBadge.tsx`. Esperado: vacío, salvo la clase `adm-title`, que usa Orbitron desde `admin.css`.
- [ ] **Step 5:** Push de `main` (esto despliega en Vercel) y repetir el paso 2 contra `https://www.tlag.online`.
