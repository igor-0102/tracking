# Lista de tareas

Lista viva de lo pendiente. La mantiene Claude (jefe del proyecto); Codex (becario) solo hace las tareas
de la sección «Tareas para Codex» y entrega como explica `CLAUDE.md` → «Codex (becario): cómo trabaja».

Estados: `[ ]` pendiente · `[~]` en curso · `[x]` hecha · `[?]` hecha, falta probar en móvil real.
Responsable: **Claude** · **Codex** · **Usuario** (pruebas o decisiones).

## Por probar (Usuario)
- [?] Notificación del entreno con botón «Hecha» (Android, APK 2.5.2).
- [?] v2.9.0: widget nuevo, solo el botón «＋ Añadir peso» (necesita el APK 2.9.0; quita y vuelve a poner el widget).
- [?] Recordatorio diario para pesarse (Ajustes → Peso).
- [?] Fecha de nacimiento sin bucle del calendario (iPhone, web).
- [?] v2.6.0: celebración al acercarte al objetivo, comida trampa, platos preparados, guía de ejercicios.
- [?] v2.9.0: Excel de pesos rehecho (fechas reales, media 7 días, gráfico de dos líneas): abrirlo en Excel / Google Sheets.
- [x] Botón «atrás» de Android cierra lo abierto.

## Tareas para Codex
Leer antes `CLAUDE.md` → «Codex (becario): cómo trabaja». **Una tarea por entrega**: rama `handoff/<tarea>` desde el
`main` más reciente y **Pull Request hacia `main`** con la plantilla rellena (ya no se usa `CODEX_HANDOFF/`).
Antes de subir: `npm test`, `npm run check` y `npm run smoke`; GitHub lo repite en la PR y debe salir en verde.

**Orden recomendado** (lo pedido por el usuario primero): C15 → C9b → C12 → C13 → C5 → C14 → C6 → C7 → C8 → C4b → C3b → C10.

Las tareas C5–C10 salen de la entrega `handoff/mejoras-opiniones`: el código ya existe en esa rama, pero no se pudo
publicar por errores. Para cada una: copia de esa rama **solo** los archivos de la tarea, corrige lo indicado y entrégala
sola. No toques `docs/`, `tools/build-foods.mjs` ni hagas crecer `gym.js`, `app.js` o `diet.js`.

**Obligatorio en todas:** `npm run smoke` en verde (abre la app, importa entrenos de ejemplo, recorre las pestañas,
abre una rutina y el buscador de ejercicios). Los tests no bastan: prueba la pantalla que cambias.

**Normas de diseño:**
- No sustituyas funciones globales (`pickExercises = …`, `renderGymSettings = …`). Si necesitas un enganche, cambia en el
  archivo grande una línea existente o deja una única línea que llame a tu módulo (`window.X?.algo()`), sin que crezca.
- Un `MutationObserver` no puede modificar el mismo árbol que vigila sin desconectarse antes (provoca bucle infinito).
- Nada puede ser más ancho que la pantalla del móvil (412 px): revisa los botones `btn-block` con márgenes.
- Textos para alguien que no sabe de gimnasio ni de nutrición: frases cortas, sin siglas sin explicar.
- El dibujo del cuerpo es **solo** `body-map.js` (`BodyMap.svg(vista, { primary, secondary, tappable })`, zonas con
  `data-region`, nombres en `BodyMap.REGIONS`). No dibujes otro muñeco ni copies ilustraciones de otras apps o webs.
- Antes de crear algo, mira si ya existe: `GymExercisePicker` (buscador), `ExerciseCatalog` (catálogo),
  `ExercisePickerSearch` (búsqueda sin tildes), `GymRoutinePage`, `RoutineHistory`, `GymExerciseGuide`.

Todas las tareas C3b–C15 están hechas (ver «Hecho en v3.0.0»). Pendientes de Codex, a la espera de que el usuario decida:
- [ ] **C10d · Avisos de motivación desactivables** (`gym-motivation.js` de `handoff/mejoras-opiniones`). Sin hacer:
  sustituía funciones globales (`weightSavedToast`, `livePR`) y añadía otra opción a Ajustes. Solo si el usuario la pide.
- [ ] **C10e/f · Notas visibles y pantalla del entreno personalizable** (`gym-note-visibility.js`, `gym-workout-layout.js`).
  Sin hacer: añaden tres interruptores a Ajustes y van contra el objetivo de una interfaz más limpia. Solo si el usuario los pide.
- [ ] Propuesta C14 (PR #13, no se integra): hechos los puntos 1, 2, 4, 6, 9 y 10; quedan 3, 5, 7, 8, 11 y 12 por decidir.

## Tareas para Claude
- [ ] Fotos de progreso con carpeta elegida por el usuario + calendario de fotos (nativo, APK nuevo).
- [ ] Deuda técnica: reducir `app.js` (≈1550 líneas) y `diet.js` (≈890) por debajo de 800, moviendo partes a archivos nuevos.
- [ ] Deuda técnica: partir funciones de más de 50 líneas (dibujo del gráfico, importación de Hevy, editor de opciones…).
- [ ] Deuda técnica: tests de interfaz (pantallas de peso, entreno y dieta) con el navegador de pruebas.

## Esperando decisión del usuario
- [ ] Strava y mapa de carreras: necesita un servidor pequeño para la clave secreta de Strava. Decidir dónde alojarlo.

## Hecho en v3.0.0
- [?] Probar en el móvil: Buscar por músculo, favoritos, Ajustes plegables, «i», ajuste en kcal, kg/lb, pausar descanso,
  compartir resumen, buscador del Historial y exportar entrenos (CSV).
- [x] C15, C9b, C12, C13, C5, C6, C7, C8, C4b, C3b, C10a de Codex (PR #8–#19) integradas con correcciones.
- [x] C10b/c (Claude): buscador del Historial, «Ver más sesiones» y exportar entrenos a CSV en Copias de seguridad.
- [x] Interfaz más limpia y prueba de humo ampliada (Buscar, Historial, identificadores repetidos).

## Hecho en v2.9.0
- [x] C9 · Buscador de ejercicios al añadir (PR #6 de Codex, corregido por Claude).
- [x] C11 · Al tocar una rutina se ve la última vez que la hiciste (hecho por Claude; sustituye a «Último entreno»).
- [x] Excel de pesos rehecho; widget solo «＋ Añadir peso»; muñeco de músculos nuevo (`body-map.js`).

## Hecho en v2.8.0
- [x] C4 · Pestaña Entreno → «Último entreno»: resumen de la última sesión, comparación con la anterior y análisis por
  ejercicio (PR #4 de Codex, integrada en PR #5).

## Hecho en v2.7.0 (de la entrega `handoff/mejoras-opiniones`)
- [x] C1 · 32 platos preparados (antes 7), con test de que todos los ingredientes existen.
- [x] C2 · Lista básica de alimentos: 307 (antes 239). Los 239 anteriores no cambian.
- [x] C3 · Guía propia para 92 ejercicios con músculos secundarios y mapa frontal y de espaldas.

## Hecho en v2.6.0 (entrega de Codex revisada)
- [x] Celebración al marcar un nuevo peso más cercano al objetivo.
- [x] Comida trampa con calorías extra preseleccionadas y editables.
- [x] 7 platos preparados con ingredientes editables (se amplía en C1).
- [x] Guía de ejercicios con silueta del músculo y explicación (se mejora en C3).
- [x] Exportar los pesos a Excel con gráfico.

## Entregas de Codex
Última entrega revisada: **2026-11-30** · PR #8–#19 (C15, C9b, C12, C13, C5, C14, C6, C7, C8, C4b, C3b, C10a).

### 2026-11-30 · PR #8–#19 · doce entregas de una vez
- Bien: una tarea por rama, todas desde el `main` actual, Comprobaciones en verde, lógica pura con tests (+34),
  `gym.js` sin crecer, `esc()` en lo que pinta. C7 corrigió la notificación en pausa; C10a el botón ancho.
- Corregido por Claude al juntarlas (en la PR de v3.0.0):
  🔴 C6 + C12: Ajustes salía **duplicado** (Entrenamiento, Apariencia y Copias dos veces, con identificadores repetidos);
  🟠 C13 ponía una «i» en **cada** texto que contenía «descanso», «grasa», «proteína»… (pantallas llenas de «i», también en
  la barra de descanso) y la explicación se cortaba dentro de las tarjetas: rehecho (solo títulos y etiquetas, una vez por
  pantalla, burbuja flotante, sin repasar toda la página cada segundo); 🟠 C12: «Completar perfil» o «Define un peso objetivo»
  llevaban a Ajustes con todo cerrado (ahora abren su bloque); 🟡 C5: la explicación en kcal apretaba el campo en tres
  columnas; 🟡 C6: el gráfico semanal perdió el formato corto («12,3k»); 🟡 C7: al parar el descanso se fijaba el modo
  temporizador; 🟡 C15: «Lo has hecho 0 veces» y zonas raras (lumbares en trapecio, prensa en gemelos).
- Lista de archivos de `tools/build-www.mjs` y tests con `tests/*.test.mjs` para que las PR no choquen entre sí.

### 2026-11-30 · PR #6 · C9 «Buscador de ejercicios»
- Bien: una sola tarea, desde el `main` actual, lógica pura con tests, archivos registrados, Comprobaciones en verde,
  `esc()` en todo lo que pinta. Probó la prueba de humo con Edge (no tenía Chromium) y lo dijo en la PR.
- Corregido por Claude (integrado en la PR de v2.9.0): 🟠 los ejercicios del usuario salían **después** de ~100 del
  catálogo (antes salían primero, ordenados por uso); 🟠 duplicados por palabras de relleno («Press **de** banca con
  barra» del historial frente a «Press banca con barra» del catálogo); 🟡 sustituía la función global `pickExercises`
  (norma de diseño) y dejaba en `gym.js` el selector antiguo sin usar (ahora una línea, −36); 🟡 `createCustomExercise`
  repetía `findOrCreateExercise`; 🟡 clase `pick-section` sin estilos (se usa `pick-title`). +3 tests.

### 2026-11-29 · PR #4 · C4 «Último entreno»
- Primera entrega con el sistema de PR: solo C4, parte del `main` actual, `gym.js` sin crecer, archivos registrados,
  Comprobaciones en verde. Revisión de Claude: 62/62 tests, normas OK, prueba de humo OK y prueba manual en el navegador
  (vacío, panel, comparación, «Ver sesión», análisis del ejercicio, cambio de vistas) sin errores.
- Integrada en la PR #5 (rama `codex/c4-ultimo-entreno`) con una corrección de Claude: el 1RM se redondea a un decimal
  (salía «106,05 kg»). Pendientes menores pasados a C4b, C3b y C6.

### 2026-11-28 · `handoff/mejoras-opiniones` (C1–C3 + ~10 mejoras no pedidas)
- Problemas de entrega: muchas tareas juntas; `BASELINE.md` apuntaba a un commit propio (`e152561`) y no a `main`, así que
  `changes.patch` no tenía todos los cambios; tocó `docs/TAREAS.md` y `tools/build-foods.mjs`; `gym.js` creció; el informe
  dice que no hizo push y la rama estaba subida. `npm test` 100/100, pero la interfaz no se probó.
- 🔴 La app se colgaba al abrir (bucle de `MutationObserver` en `diet-adjustment-ui.js`) y 🔴 se rompía el pintado con dos
  entrenos comparables (`comparisonCard` sin exportar). 🟠 «Compartir resumen» más ancho que la pantalla.
- **Publicado en v2.7.0** (rama `codex/mejoras-opiniones`): solo C1, C2 y C3. Correcciones de Claude: quitados los botones
  «Editar mi guía» / «Favorito» de la guía (su código va en C9); CSS de la guía traído de la rama, con la leyenda del mismo
  color que el mapa y las etiquetas «vista frontal / de espaldas» debajo de cada figura; `foods-db.js` regenerado por
  Claude (idéntico al de Codex). 55/55 tests y prueba en navegador (guía, platos, Excel, celebración) sin errores.
- **Devuelto a Codex** como tareas C4–C10.

### 2026-11-26 · primera entrega (tareas 1–5)
- Base correcta (`ef9cefb`, 2.5.5). `git apply --check` sin conflictos. 46/46 tests al aplicarla.
- Integrada con correcciones de Claude en la rama `codex/primera-entrega` (PR #1, integrada en `main` el 2026-11-26):
  1. Código nuevo sacado de `app.js` y `diet.js` (ya pasan de 800 líneas) a `weight-extras.js`, `body.js` y `prepared-foods.js`.
  2. Platos preparados: ingredientes por nombre exacto de la lista básica (antes un alimento propio parecido podía sustituirlos).
  3. Guía de ejercicios: vista de espaldas para espalda, tríceps y glúteos (antes se iluminaba el pecho); grupos musculares raros de copias importadas ya no rompen la guía. +2 tests.
  4. Excel verificado: ZIP y XML válidos y leídos con openpyxl; falta abrirlo en Excel real.
- Nota para Codex: entregar en `main` (carpeta `CODEX_HANDOFF/`) o avisar de la rama; no pudo ejecutar `npm test`.
Al revisar una, anotar aquí: fecha · PR (o rama y commit) · resultado (integrada en PR #… / rechazada y por qué).
