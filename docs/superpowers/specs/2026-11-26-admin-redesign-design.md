# Rediseño del panel admin

Fecha: 2026-11-26 · Estado: borrador para aprobación

## Por qué

El panel admin "marea". Hoy no hay un orden único:

- `/admin` es una página de 778 líneas que mezcla seis tarjetas de módulos (unas navegan a otra página, otras hacen scroll dentro de la misma), la vinculación de cuentas VIP, las estadísticas de votos de Awards (KPIs, ranking, feed en vivo, reset), el otorgamiento de logros y el formulario de changelog.
- Cada subpágina tiene su propio encabezado, su propio "← Volver", su propio spinner de carga y su propio chequeo de admin. El bot tiene un menú de pestañas propio (`BotAdminLayout`) y ninguna página comparte navegación.
- Todo va dentro del Navbar y el Footer de la web pública.
- Hay mucho ruido visual: un color de brillo distinto por módulo (amarillo, rojo, verde, morado, ámbar), Orbitron en mayúsculas por todas partes, puntos que parpadean y etiquetas "Activo" en todo.

Lo que más hace el admin al entrar es **ver y configurar el bot de Discord**, así que el panel tiene que abrir ahí.

## Objetivos

- Una sola estructura para **todo** el panel: menú lateral fijo, un único chequeo de admin y un único estado de carga.
- Abrir directo en el **inicio del bot**, que dice de un vistazo cómo está el bot sin hacer clic.
- Un estilo visual tranquilo y consistente en las 13 secciones (ver "Estilo").
- Que cada sección se llame por lo que hace.
- Que funcione en el celular.

## No objetivos

- No cambia la lógica de negocio: los mismos endpoints `/api/*`, RPCs, Edge Functions y funciones de Convex hacen lo mismo. (Excepciones puntuales en "Problemas encontrados".)
- No se tocan la web pública, su Navbar ni su Footer.
- No se agregan funciones nuevas al bot salvo la consulta que necesita el inicio (ver "Trabajo en el repo del bot").

## Anti-objetivos (sería un fracaso aunque funcione)

- Volver a meter brillos, gradientes de color por módulo, pulsos o mayúsculas en todo.
- Que alguna sección quede con su propio menú, su propio "Volver" o su propio spinner.
- Mostrar en el inicio un estado inventado (p. ej. "Conectado" sin un dato real que lo respalde).

## Enfoques considerados

Las tres opciones abrían en el bot y usaban el mismo estilo tranquilo; cambiaba la navegación.

| | Enfoque | A favor | En contra |
|---|---|---|---|
| **A (elegido)** | Menú lateral fijo con todas las secciones (bot arriba, web abajo) + inicio con resumen | Se ven las 13 secciones siempre, todo a un clic, tiene pantalla de resumen | En el celular el menú se esconde detrás de ☰ |
| B | Pestañas de área arriba (Bot / Comunidad / Eventos / Juegos) + sub-pestañas, contenido en una columna | La más tranquila y la mejor en el celular | Dos clics para cruzar de área y hay que recordar en qué área está cada cosa |
| C | Imitar los "Ajustes del servidor" de Discord: lista + filas con interruptores | Familiar para quien administra Discord | No tiene resumen y entra directo a una sección |

Se eligió **A**, tomando de C los nombres según lo que hace cada sección y los interruptores en las listas, y de B el comportamiento en el celular (☰ + una columna).

## Estructura

### Menú lateral

```
TEAMLAG                      ← logo en Orbitron, "LAG" en rojo
Bot
  Inicio                     /admin
  Avisos de stream           /admin/bot/streamers
  Dónde habla                /admin/bot/canales
  Cómo habla                 /admin/bot/personalidad
  Roles con reacción         /admin/bot/reaction-roles
  Miembros                   /admin/bot/miembros
  Registro                   /admin/bot/auditoria
Web
  VIPs                       /admin/vips
  Logros                     /admin/logros      (nueva página)
  Awards                     /admin/awards
  League                     /admin/league
  Juegos                     /admin/juegos
  Changelog                  /admin/changelog   (nueva página)
─────
  ← Ver la web               /
  Correo del admin + Cerrar sesión
```

- Las URLs existentes **se conservan** para no romper marcadores; solo cambian las etiquetas.
- `/admin/bot` redirige a `/admin`.
- La sección actual se marca con una franja roja de 2 px a la izquierda y un degradado rojo muy suave.
- En pantallas de menos de `md`, el menú se oculta y aparece una barra superior con ☰ y el título de la página; ☰ abre el menú como panel deslizante.

### Qué va en cada página

El contenido de `/admin` actual se reparte así:

| Bloque de `/admin` hoy | Va a |
|---|---|
| Tarjetas de módulos | Se eliminan (las reemplaza el menú) |
| Vinculación VIP ↔ cuenta Google | `/admin/vips`, encima o al lado de `VipsManager` |
| KPIs de votos, rendimiento por categoría, ranking global, resumen, feed en vivo, resultados por categoría, botón de reset | `/admin/awards`, junto al editor `AwardsManager` (con pestañas internas "Resultados" / "Editor" si no cabe) |
| Otorgar logros | `/admin/logros` |
| Publicar changelog en Discord | `/admin/changelog` |
| Encabezado "Centro de Mando" | Se elimina |

### Inicio del bot (`/admin`)

De arriba hacia abajo:

1. **Título "BOT"** y, a la derecha, la **última actividad real** del bot ("Última actividad hace 3 min"), tomada del `ts` más reciente de `botInterventionsLog`. Hoy no hay heartbeat del bot, así que no se muestra "Conectado".
2. **Tres números:** streamers activos/totales (`streamers:list`), canales donde habla (`channelConfig:listAll`, `mode !== 'off'`) y cuándo aprendió la personalidad (`personality:getPersonality`, en tiempo relativo: "hace 2 días").
3. **En vivo ahora:** avatar, nombre, plataforma con su color (Twitch morado, Kick verde, YouTube rojo) y duración (`streamAnnouncer:listActive`). Si no hay nadie: "Nadie en vivo ahora".
4. **Lo último que hizo:** las últimas ~8 decisiones con hora, `#canal` y la decisión en lenguaje simple ("respondió", "decidió no hablar", "un humano respondió antes", "error"), con un enlace a "Registro". Necesita una consulta nueva (ver más abajo).

Las tarjetas actuales "Accesos rápidos" e "Info del deployment" se eliminan.

### Listas con interruptor

Donde hoy existe un campo de activado/desactivado (por ejemplo `enabled` en streamers), la fila lleva un interruptor que guarda al instante, sin abrir un formulario. Las demás acciones (editar, quitar) van en la fila, alineadas a la derecha y en gris hasta pasar el mouse.

## Estilo

Mezcla de los estilos "Sobrio" y "TeamLag" aprobada en los mockups (`.superpowers/brainstorm/*/content/estilo-mezcla.html`).

- **Tipografía:** Inter para todo. **Orbitron solo** en el logo y en el título de cada página (h1, 18–20 px, sin otros adornos). Los números de los KPIs van en Inter semibold. JetBrains Mono (o la mono del sistema) solo para horas y logs.
- **Colores:**
  - fondo `#0d0d0e`, menú `#0a0a0b`, tarjetas `#111113`, bordes `#1f1f23`
  - texto `#ececef`, secundario `#a3a3ad`, apagado `#6e6e78`
  - **un solo acento: rojo `#dc2626`**, solo para el botón principal, los interruptores encendidos, "en vivo" y la sección activa del menú
  - los colores de plataforma (Twitch, Kick, YouTube) solo en el texto de la plataforma
  - verde, ámbar y rojo de estado solo para estados reales (éxito, aviso, error)
- **Formas:** radio de 8 px; bordes de 1 px; sin sombras de color, sin `blur`, sin `animate-pulse`, sin gradientes por módulo.
- **Textos:** en tono normal y sin MAYÚSCULAS, salvo el logo y los títulos de página en Orbitron.
- **Emojis:** fuera de los títulos y del menú.
- **Acciones destructivas** (reset de votos, quitar streamer): botón gris con texto rojo, más confirmación. Se eliminan textos como "💥 Destruyendo...".

Los valores se definen una vez, como clases o variables, en el shell del admin, para que todas las secciones las compartan.

## Cómo encaja en el código

- **Nuevo `AdminShell.astro`** en `src/features/admin/components/`. Reemplaza a `BotAdminLayout.astro` y a los envoltorios de cada página (`Layout` + `Navbar` + `Footer` + spinner + chequeo). Usa `Layout.astro` para el `<head>`, pero sin Navbar ni Footer. Props: `title`, `active` (id de la sección) y un `description` opcional que se muestra bajo el título.
- **Un único chequeo de admin**, en el shell, dentro de `astro:page-load`, con el patrón actual (`app_metadata.is_admin` como atajo y `admin_users` como fuente de verdad). Mientras tanto muestra un único estado de carga; si el usuario no es admin, redirige a `/`.
- **Las páginas solo orquestan:** cada página importa `AdminShell` y el componente de su feature (`StreamersManager`, `VipsManager`, `AwardsManager`, etc.). La lógica de los bloques que salen de `admin.astro` (stats de awards, vinculación VIP, logros) pasa a componentes o scripts dentro de su feature (`awards`, `community`, `achievements`, `admin`), no a la página.
- **Los componentes React** existentes (`StreamersManager`, `ChannelsManager`, `VipsManager`, `AwardsManager`, `LeagueTeamsManager`, `LeagueFixtureManager`, `GamesManager`, `MembersTable`, `PersonalityView`, `ReactionRolesManager`) se reestilan para el nuevo sistema; su comportamiento y sus llamadas a la API no cambian.
- **Navegación:** se mantiene `<ClientRouter />`. El menú lateral usa `transition:persist` para que no parpadee al cambiar de sección.
- **El inicio del bot:** ver "Cómo se cargan los datos del inicio" más abajo.

## Trabajo en el repo del bot (`tlag-discord-bot`)

- **Agregar `interventions:recent` como `internalQuery`** (decisión de Claude). Args: `{ decisions?: Decision[], paginationOpts }`. Recorre `by_ts` en orden descendente y, cuando hay `decisions`, filtra con `.filter()`, que basta para el volumen actual. Devuelve cada fila con `channelName`, resuelto desde `channelConfig`/`channels` cuando exista.
  - Es interna porque `reason` guarda el razonamiento del clasificador, que puede parafrasear lo que escribieron los miembros. Solo se puede llamar con la deploy key, desde `/api/bot/*`.
- **Inicio:** "Lo último que hizo" pide solo `responded` y `error` (decisión de Claude: si se mostraran todas, serían casi siempre "decidió no hablar"). Debajo se agrega una línea con el resumen de 24 h de `interventions:stats24h` ("Hoy: 14 respuestas · 230 mensajes ignorados"). La "última actividad" usa la fila más reciente de cualquier tipo.
- **Registro:** muestra todas las decisiones, con un filtro por tipo y un botón "Cargar más" que usa la paginación.
- **Despliegue:** `fastidious-alpaca-497` es un deployment de tipo **Development**, aunque es el que usa producción. La función se publica con `npx convex dev --once` desde el repo del bot, no con `convex deploy`. Va antes de publicar la web.

### Cómo se cargan los datos del inicio

- Los datos que ya son públicos hoy (`streamers:list`, `channelConfig:listAll`, `personality:getPersonality`, `streamAnnouncer:listActive`) pueden seguir leyéndose por SSR con `convexClient`.
- "Lo último que hizo", la última actividad y el resumen de 24 h se piden **desde el cliente**, después del chequeo de admin, a un endpoint nuevo `GET /api/bot/activity`. Ese endpoint usa `requireBotAdmin` + la deploy key, como el resto de `/api/bot/*`.

## Problemas encontrados (existían antes)

1. **El formulario de changelog no pide autenticación.** El frontmatter de `admin.astro` acepta cualquier `POST` a `/admin` y envía el mensaje al webhook de Discord. Además inserta en `site_changelog` con el cliente SSR, que no ve al usuario. **Arreglo dentro del rediseño:** `/admin/changelog` manda la publicación a un endpoint `POST /api/admin/changelog` que exige `Authorization: Bearer`, verifica admin igual que `/api/admin/vips`, envía a Discord e inserta con `createServiceClient()`.
2. **Registro (`/admin/bot/auditoria`) consulta una función que no existe** (`botInterventionsLog:list`), así que nunca muestra datos. Se arregla usando `interventions:recent`.
3. **Las funciones de administración del bot en Convex no están protegidas.** `requireAdmin` (`convex/lib/auth.ts`) deja pasar a cualquiera que llame sin identidad, porque asume que solo el servidor de Astro lo hace. Pero la URL de Convex es pública (va en el JS de la web), así que cualquiera puede llamar `streamers:addTwitch`, `streamers:remove`, `reactionRoles:*`, etc. directamente. Además `channelConfig:setMode` no tiene ningún chequeo. **Se arregla aparte y antes del rediseño:** todas las funciones pasan a ser internas, salvo `streamAnnouncer:listActive` (la usa el feed público) y los webhooks de `http.ts`. Todos los que llaman (web SSR, `/api/bot/*`, el bot, el servidor MCP y `scripts/streamer.mjs`) se autentican con la deploy key. El orden es: primero los que llaman, después las funciones.
   - Queda pendiente para el rediseño: las páginas `/admin/bot/*` leen datos por SSR y los ponen en el HTML **antes** del chequeo de admin, que se hace en el cliente. Por ejemplo, los miembros y los mensajes de ejemplo de la personalidad. En el rediseño, esas lecturas pasan al cliente vía `/api/bot/*` con Bearer, igual que "Lo último que hizo".
4. **`/api/bot/*` devolvía 500** porque `CONVEX_DEPLOY_KEY` era del deployment anterior. Ya se generó la clave nueva; falta confirmar que funciona después del redeploy.

## Qué queda a criterio de quien lo construya

- El orden exacto y el diseño interno de cada página de la web (VIPs, Awards, League, Juegos, Logros, Changelog), siempre que respeten el shell, el estilo y la tabla de "Qué va en cada página".
- Si los resultados y el editor de Awards van en pestañas internas o uno debajo del otro.
- Cómo implementar el panel deslizante del menú en el celular.
- Los textos de los estados vacíos y de error, en tono simple y en español.

## Verificación

- `pnpm astro check`, `pnpm test` y `pnpm build` sin errores.
- Recorrido manual con un usuario admin y con uno que no lo es, en escritorio y en el celular (375 px): las 13 secciones cargan dentro del shell, la sección activa se marca, no hay Navbar ni Footer públicos y un no-admin es redirigido.
- Un `POST` a `/api/admin/changelog` sin token devuelve 401.
