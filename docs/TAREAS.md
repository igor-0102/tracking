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

### Pedidas por el usuario (2026-11-30)
- [ ] **C15 · Entreno → «Buscar ejercicio» por músculo (tipo atlas).** Nueva vista en la barra de Entreno: botón
  «Buscar» después de «Ejercicios». Arriba, el muñeco de `body-map.js` en grande con `tappable: true` y un selector
  «Frente / Espalda» (clases `seg`); en pantallas anchas, las dos vistas a la vez. Al tocar una zona se pone roja
  (`primary`) y debajo aparece «Ejercicios para <zona>» con todos los que la trabajan: primero los que la trabajan como
  músculo principal y luego «También la trabajan» (secundario). Tocar otra vez la misma zona la desmarca; se pueden
  marcar varias (muestra los que trabajan cualquiera de ellas). Encima de la lista, un buscador de texto que filtra
  también (reutiliza `ExercisePickerSearch`). Cada fila: nombre, material, y «Lo has hecho N veces» si es tuyo.
  Al tocar uno: si es tuyo, `openExercise(id)`; si es del catálogo, una hoja (`openSheet`) con la guía
  (`exerciseGuideHTML`) y el botón «Añadir a mis ejercicios» (usa `GymExercisePicker.storeSelection`).
  - Lógica pura nueva en `exercise-regions.js` (patrón de `nutri.js`) con tests: zonas de cada ejercicio del catálogo
    (principales y secundarias, de `BodyMap.REGIONS`) a partir del nombre (p. ej. «curl femoral» → isquios; «sentadilla»
    → cuádriceps + glúteos; «elevación lateral» → hombros) y, si no hay patrón, de su grupo con `BodyMap.regionsFor`.
    Test obligatorio: **todos** los ejercicios de `exercise-catalog.js` tienen al menos una zona principal y todas las
    zonas tienen al menos 2 ejercicios. Para los ejercicios propios del usuario: su grupo muscular (`regionsFor`).
  - Interfaz en `gym-muscle-search.js`. `gym.js` no puede crecer: para la vista nueva cambia **solo** la lista de vistas
    de `showGymView` y la de `gymRenderAll` (mismas líneas). Registra los archivos en `index.html`, `sw.js` y
    `tools/build-www.mjs`. No toques `tools/smoke.cjs`: Claude añadirá la vista nueva a la prueba de humo.
  - Debe caber en 412 px, funcionar sin conexión y con teclado (las zonas ya tienen `tabindex` y `aria-label`).
- [ ] **C9b · Filtros por músculo y favoritos en el buscador al añadir ejercicios.** En `gym-exercise-picker.js`: fila
  de botones por grupo (Pecho, Espalda, Hombros…, «Todos») encima de la lista y una estrella para marcar favoritos (se
  guardan en el ejercicio, campo `fav: true`, sin migración: si no existe es `false`); los favoritos salen primero.
  «Editar mi guía» vuelve a `exercise-guide.js` con su código. Base: `gym-exercise-enhancements.js` de
  `handoff/mejoras-opiniones`, **sin** reemplazar `pickExercises`.
- [ ] **C12 · Ajustes en bloques desplegables.** La pestaña Ajustes se organiza en bloques que se abren y cierran
  (`<details>`): Perfil · Objetivo de la dieta · Peso · Entrenamiento · Apariencia · Copias de seguridad · Acerca de.
  Cada bloque con título y una línea que diga qué hay dentro. Todos cerrados al entrar salvo que el usuario abra uno; si
  se abre uno desde otra pantalla (p. ej. «Configurar recordatorio»), ese bloque se abre solo. Base: el `index.html` y CSS
  de `handoff/mejoras-opiniones`, **sin** traer nada de otras tareas. Comprobar que todo lo que había en Ajustes sigue
  funcionando (perfil, objetivo, recordatorio, tema, exportar/importar, Excel) y que `tools/smoke.cjs` sigue en verde.
- [ ] **C13 · Botón «i» con información en todo lo técnico.** Un único componente reutilizable (por ejemplo
  `info-hints.js`): un botón «i» pequeño junto a un término que, al tocarlo, abre una explicación corta (2–4 frases, qué
  es y para qué te sirve) y se cierra tocando fuera. Accesible (`aria-label`, `aria-expanded`). Textos en un solo sitio
  (archivo de datos) con tests de que cada término usado tiene texto. Ponerlo al menos en: 1RM, volumen, series de trabajo,
  serie de calentamiento, superserie, récord personal, descanso, TMB, GET, déficit / superávit, macros (proteína,
  carbohidratos, grasa), g/kg, media de 7 días, proyección del objetivo, dieta cumplida, comida trampa. Incluye la página
  de una rutina (`gym-routine-page.js`) y el análisis del ejercicio. Sustituye a los «i» que ya existen solo si los mejora
  (no duplicar). Base posible: `ui-info-hints.js` de `handoff/mejoras-opiniones` (cuidado: usa un `MutationObserver`).
- [ ] **C14 · Propuesta: app más intuitiva (sin código).** Recorre todas las pantallas (Inicio, Peso, Entreno, Dieta,
  Ajustes, entreno en curso, página de rutina, editor de rutinas, editor de dieta) y escribe en
  `propuestas/app-mas-intuitiva.md` una lista de mejoras concretas: qué confunde, dónde, y qué cambiarías (texto exacto
  del botón, orden, mensaje vacío…), ordenadas de más a menos útil y con esfuerzo estimado (pequeño/medio/grande).
  Entrega como PR con solo ese archivo: Claude y el usuario elegirán cuáles se hacen (esa PR no se integra).

### Arrastradas de `handoff/mejoras-opiniones` y de revisiones anteriores
- [ ] **C5 · Ajuste de dieta en % o en kcal + ayuda del GET.** Archivos: `diet-adjustment.js`, `diet-adjustment-ui.js`,
  `diet-get-info.js` (+ tests). 🔴 Corregir: el `MutationObserver` de `diet-adjustment-ui.js` modifica lo que vigila →
  **la app se cuelga al abrirla**. Revisar igual `diet-get-info.js`. Si C13 ya está, usar su componente «i».
- [ ] **C6 · Unidades kg/lb y km/mi + series de cardio (distancia y minutos).** Archivos: `gym-units.js` y los cambios
  de `gym.js` / `gym-plus.js`. Funciona, pero corregir: `gym.js` creció 8 líneas (no puede crecer); en libras las
  sugerencias salen sin redondear («77,16 lb»: redondear a 0,5 lb o a la carga más cercana); un peso con 3 decimales se
  borra sin avisar; el «1RM» del detalle sale sin unidad y sin convertir; el campo de repeticiones admite decimales que
  luego descarta; quitar el `? x : x` repetido en `exCardHTML`. Incluir los kg de la página de una rutina
  (`gym-routine-page.js`); el Excel de pesos sigue en kg.
- [ ] **C7 · Pausar y reiniciar el descanso.** Archivos: `gym-rest-state.js`, cambios del descanso en `gym-plus.js`,
  botones en `index.html`. Funciona; corregir que la notificación del móvil no muestra el descanso en pausa
  (`native.js` mira solo `restEnd`).
- [ ] **C8 · Copia de seguridad con el entreno en curso.** Archivo: `gym-active-backup.js` y el cambio de `app.js`.
  Probado y funciona; entregarlo solo, sobre `main`.
- [ ] **C4b · Análisis del ejercicio también desde Ejercicios.** Hoy la tarjeta «Análisis del ejercicio»
  (`GymRoutinePage.exerciseAnalysisCard`) solo aparece si abres el ejercicio desde la página de una rutina; debe salir
  igual al abrirlo desde Entreno → Ejercicios, desde el detalle de un entreno y desde «Buscar» (C15).
- [ ] **C3b · Guía específica para los ejercicios reales del usuario.** Algunos nombres de su historial caen en el texto
  genérico (p. ej. «Extensión de tríceps en cable»). Ampliar los patrones de `exercise-guide.js` y añadir un test con esta
  lista de nombres que deben tener guía propia: Aducción de Caderas, Aperturas en máquina, Curl de bíceps inclinado con
  mancuerna, Curl de pierna sentado, Curl martillo con mancuerna, Elevación Lateral, Extensión de pierna, Extensión de
  tríceps en cable, Jalón al pecho en cable, Peso muerto con barra, Preacher curl con barra, Press de banca con barra,
  Press de banca inclinado con mancuerna, Press de hombros con mancuerna, Press de pecho en máquina, Remo inclinado con
  barra, Remo sentado con cable, Sentadilla con barra, Tríceps en polea.
- [ ] **C10 · Extras del entreno.** Compartir resumen (`gym-portability.js`), historial por tandas
  (`gym-exercise-history.js`), filtros del historial (`gym-history-tools.js`), motivación (`gym-motivation.js`), notas
  visibles (`gym-note-visibility.js`) y pantalla del entreno personalizable (`gym-workout-layout.js`). Corregir: el botón
  «Compartir resumen» mide 423 px y hace que el detalle del entreno se salga de la pantalla. Una entrega por cada módulo
  si es mucho (C10a, C10b…).

## Tareas para Claude
- [ ] Fotos de progreso con carpeta elegida por el usuario + calendario de fotos (nativo, APK nuevo).
- [ ] Revisar e integrar las entregas de Codex (C15, C9b, C12–C14, C3b–C10).
- [ ] Al integrar C15: añadir a `tools/smoke.cjs` la vista «Buscar» (tocar una zona y comprobar que salen ejercicios).
- [ ] Deuda técnica: reducir `app.js` (≈1550 líneas) y `diet.js` (≈890) por debajo de 800, moviendo partes a archivos nuevos.
- [ ] Deuda técnica: partir funciones de más de 50 líneas (dibujo del gráfico, importación de Hevy, editor de opciones…).
- [ ] Deuda técnica: tests de interfaz (pantallas de peso, entreno y dieta) con el navegador de pruebas.

## Esperando decisión del usuario
- [ ] Strava y mapa de carreras: necesita un servidor pequeño para la clave secreta de Strava. Decidir dónde alojarlo.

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
Última entrega revisada: **2026-11-30** · PR #6 · rama `handoff/c9-buscador-ejercicios` (commit `54e60d0`).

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
