# Estado del proyecto

Versión actual: **3.19.0** (`sw.js`, `app.js` y `package.json`). Las carreras completas de Health Connect, el permiso de los recorridos y «Compartir → Tracking» necesitan el APK 3.14.0 (`ApkVersion.MIN_NATIVE`, la app avisa en Inicio); los APK 3.16.0 (libera espacio y arregla la copia de Google) y 3.18.0 (no mira lo copiado que es privado) son opcionales pero recomendables. Tests: `npm test` → 542/542 en verde; `npm run smoke` → 205 comprobaciones en ~36 s.

**Chat nuevo:** lee primero `docs/TRASPASO.md` (cómo se trabaja: revisar a Codex, publicar lo bueno, devolverle lo malo).

## Hecho
- 1.0 Registro de peso (PWA instalable, sin conexión, datos en IndexedDB).
- 2.0 Entrenamientos: rutinas, series, descansos, récords, importación CSV de Hevy y gráfico libre.
- 2.1 App Android con Capacitor; copia automática `tracking-auto.json` en la carpeta privada.
- APK compilado y firmado en GitHub Actions (`.github/workflows/android.yml`), publicado en Releases.
- 2.2 Pestaña Dieta con base de alimentos local (USDA SR28: lista en español + base completa).
- 2.3 Seguimiento de la dieta.
- 2.4 Entreno: descanso con temporizador o cronómetro (Ajustes), salto a la siguiente serie al marcar (Intro del teclado marca), superseries (también al importar de Hevy), sugerencia de progresión, gráfico de ejercicio como el de peso (pantalla completa), calendario con racha y series por grupo muscular. Peso: medidas corporales. Dieta: macros por kg de peso. Lógica pura en `gymcalc.js` con tests; interfaz nueva en `gym-plus.js` y `body.js`.
- Equipo de agentes de Claude Code instalado en `.claude/` (7 agentes, 8 comandos con `/manager`, 2 hooks).

## Pendiente / siguientes pasos
- 2.5.1 Arreglo: la fecha de nacimiento ya no reabre el calendario en bucle en iPhone.
- 2.5.2 Gráfico de peso: botones de periodo configurables (✎ junto a los botones; por defecto Semana/Mes/3M/Todo y en pantalla completa 1M/3M/6M/Todo + Auto). Botón «atrás» de Android cierra lo abierto (necesita el APK nuevo, plugin `@capacitor/app`).
- 2.5.3 Arreglo: la app detectaba mal sus plugins nativos (usaba `isPluginAvailable`, que solo funciona con `@capacitor/core`); ahora usa `Capacitor.PluginHeaders`. Recordatorio también en Ajustes → Peso.
- 2.5.4–2.5.5 Botones del gráfico: recuadro deslizable con «Todo» y ✎ dentro; de 0 a 10 botones por gráfico. Botón ⓘ en «Dieta cumplida» que explica el gasto real.
- Probado por el usuario: botón atrás de Android funciona. Pendiente de confirmar en móvil real: notificación de entreno, widget, recordatorio; calendario de fecha de nacimiento en iPhone.

- 2.6.0 (en `main`) Primera entrega de Codex revisada e integrada con correcciones (PR #1): celebración al acercarte al objetivo, comida trampa, 7 platos preparados, guía de ejercicios con silueta, exportar pesos a Excel. Detalle en `docs/TAREAS.md`.

- 2.7.0 (en `main`) De la segunda entrega de Codex (`handoff/mejoras-opiniones`) solo se publicó lo que estaba bien: 32 platos preparados, 307 alimentos y guía propia de 92 ejercicios. El resto (con dos fallos críticos) volvió a Codex como tareas C4–C10.

- 2.8.0 (en `main`) Pestaña Entreno → «Último entreno» (C4 de Codex, PR #4 → PR #5): resumen, comparación con la sesión anterior y análisis por ejercicio. Primera entrega con el sistema de Pull Requests.

- 2.9.0 Buscador de ejercicios al añadir (C9 de Codex, corregido: tus ejercicios primero y sin duplicados). Excel de pesos
  rehecho (fechas reales, media de 7 días, cambio y gráfico de dos líneas). Widget: solo un botón «＋ Añadir peso» (APK nuevo).
  Entreno: fuera la pestaña «Último entreno»; al tocar una rutina se abre su página con la última vez que la hiciste.
  Muñeco de músculos nuevo estilo atlas (`body-map.js`, rojo = principal, naranja = secundario, zonas tocables).

- 3.0.0 Integradas todas las entregas pendientes de Codex (PR #8–#19), revisadas y corregidas por Claude:
  buscar ejercicios por músculo (C15), filtros y favoritos al añadir (C9b), Ajustes en bloques desplegables (C12),
  ayudas «i» (C13, rehechas: solo en títulos y etiquetas, una vez por pantalla), ajuste de dieta en % o kcal (C5),
  unidades kg/lb y km/mi + series de cardio (C6), pausar y reiniciar el descanso (C7), copia con el entreno en curso
  (C8), análisis del ejercicio desde cualquier acceso (C4b), guías de ejercicios reales (C3b), compartir resumen (C10a).
  Claude: buscador en el Historial, «Ver más sesiones» en cada ejercicio y exportar entrenos a CSV (lo útil de C10);
  interfaz más limpia (Inicio, Ajustes, barra de descanso, rutinas) y textos de la propuesta C14.

- 3.1.0 Avisos de progreso y récords desactivables (C10d de Codex, PR #21). Lista nueva para Codex (C16–C23): botón
  «1S» del peso, calendario de entrenos por años, fotos de progreso, correr y rutas estilo Strava sin servidor
  (cálculos, GPX, grabar con GPS, resumen), rutas sobre mapa de OpenStreetMap (D1) y lectura de
  Health Connect (D2); sin Strava directo (D3), se usa GPX.

- 2026-12-02 Sin entregas nuevas de Codex. Lista nueva: C25 (mapa de músculos con «pop» al tocar), C26 (imagen de cada
  ejercicio como en Hevy, fotos de dominio público de free-exercise-db, D4), C27 (ficha de ejercicio con todo junto) y
  C28 (accesibilidad). Claude prepara antes las imágenes (`img/ex/`).

- 3.2.0 Seis entregas de Codex (PR #26–#31) revisadas e integradas con retoques: «1S» del peso termina hoy (C16),
  «Buscar actualizaciones» en Ajustes (C24), calendario de entrenos por años (C17), fotos de progreso en Medidas (C18a),
  cálculos de recorridos `geo.js` (C19a) y detalles de C14 (C23). Siguiente tarea de Codex: C25.

- 3.2.1 Dieta: arreglado el solape de textos en «Tipo de día». Lista de tareas: pestaña «Fotos» con calendario de
  miniaturas (C18b, siguiente de Codex), carpeta de fotos del móvil para leer y guardar (D5: parte nativa de Claude y
  C18d de Codex) e imágenes de ejercicios primero (Claude, luego C26a).

- 3.3.0 «Novedades» en Ajustes → Acerca de (todas las versiones) y aviso una vez tras actualizar. Norma: cada versión
  añade sus novedades en `changelog.js` → `docs/NOVEDADES.md`.

- 3.4.0 (2026-12-06) Claude hizo todas las tareas de Codex que no esperaban a una parte nativa (pedido por el usuario):
  C30 (Novedades arriba en Ajustes), C18b (pestaña Fotos con calendario de miniaturas y comparar), C18c (fotos en ZIP),
  C25 (mapa de músculos con «pop» y chips), C19b–C19d y C20 (Correr: GPX/TCX, actividad, grabar con GPS, resumen),
  C27 + C26b (ficha de ejercicio con pestañas e imagen propia) y C28 (accesibilidad). Además: separación entre tarjetas
  del resumen de Peso y actividad «Personalizada» (días, minutos y trabajo → factor exacto, `Nutri.detailedFactor`).
  Bases aparte nuevas: `tracking-tracks` (recorridos, sí van en la copia JSON como apartado opcional `tracks`) y
  `tracking-ex-images` (imágenes propias de ejercicios, no van en la copia). A Codex solo le quedan tareas en espera (⏸).
- 2026-12-06 Lista nueva para Codex (entreno y correr, pedida por el usuario): C31 calentamiento automático, C32 récords
  con historia, C33 estancamiento, C34 rutinas de ejemplo, C35 intervalos, C36 predicción de marcas, C37 comparar
  actividades y C38 zapatillas. Claude: orden para desbloquear (imágenes de ejercicios primero).

- 3.5.0 (2026-12-06) Claude hizo **toda** la lista de tareas (pedido del usuario, «todo en una sola versión»):
  C31–C38 (calentamiento, récords por repeticiones, estancamiento, rutinas de ejemplo, intervalos, ritmos, comparar,
  zapatillas), fotos de ejercicios (D4 + C26a, `img/ex/`, caché aparte `trk-ex-img-1`), mapa Leaflet + `MapView` (D1) y
  rutas (C21), carpeta de fotos del móvil (D5 + C18d), Health Connect solo lectura (C22), GPS con la pantalla apagada y
  aviso de APK nuevo (`ApkVersion.MIN_NATIVE` = 3.5.0). Parte nativa nueva en Java/Kotlin (`PhotoFolderPlugin`,
  `GpsService` + `GpsBridgePlugin`, `HealthBridgePlugin.kt`). Licencias en `docs/CREDITOS.md`. Nuevo en `S`: `shoes`,
  `runIntervals` (van en la copia), `photoFolder`, `health`, `apkDismissed`, `plateauHidden`, `shoeWarned` (no van: son del
  móvil). Rutas en `tracking-tracks` con `kind: 'route'`. Pendiente: deuda técnica (PR aparte) y pruebas en móvil real.

- 3.5.1 Deuda técnica: `app.js` (741 líneas) y `diet.js` (577) por debajo de 800 con archivos nuevos `weight-chart.js`,
  `backup.js`, `diet-option-editor.js` y `diet-foods.js`; funciones largas partidas; pruebas de pantallas en
  `tools/smoke-screens.cjs`. Sin cambios visibles (capturas idénticas). Queda `gym.js` (≈1230 líneas).
- 3.6.0 (pedido del usuario) Inicio nuevo (`home.js`): saludo, **velocímetro de pasos** (`steps.js` con tests, página
  `steps-page.js`, objetivo en `S.stepsGoal`, días en `S.stepsLog`) y tarjetas de peso y entreno; sin dieta. Health
  Connect: «Traer todo el historial» (permiso de historial, lecturas por páginas, pasos de cada día y actividades sin GPS
  como entrenos de cardio; APK 3.6.0, compilado y probado en Actions). Banco de ~650 fotos de ejercicios
  (`exercise-bank.js`, `img/bank/`, emparejado de nombres de Hevy en `exercise-bank-match.js`, «Elegir del banco de
  fotos» y Ajustes → Entreno → «Fotos de los ejercicios»). Arreglo: el ＋ de Peso sube por encima de la barra del
  descanso. Deuda técnica: `gym.js` de 1232 a 658 líneas (`gym-workout.js`, `gym-hevy.js`, `gym-exercise-page.js`).
- 3.6.1 (pedido del usuario) Ajustes → **Vinculaciones** (`links-ui.js`): Health Connect, carpeta de fotos del móvil y otras
  apps (Hevy, GPX/TCX, Strava, mapa). Sin opciones repetidas (objetivo de pasos solo en la página de pasos). Revisión de
  solapes a 412 y 360 px: arreglados los botones de Peso y Entreno en móviles estrechos y el nombre de la carpeta. Nueva
  tarea de Codex C47 (detalles a 360 px).
- 3.7.0 (pedido del usuario) Claude hizo todas las tareas de Codex C39–C47 y lo pedido: kcal con fueguito encima del eje
  del velocímetro y km debajo (`Steps.walk`), **widget de pasos** que se actualiza solo (`StepsWidget.kt` +
  `StepsWidgetWorker.kt` con WorkManager cada 30 min; permiso `READ_HEALTH_DATA_IN_BACKGROUND` pedido desde Vinculaciones;
  la web le pasa objetivo y peso con `HealthBridge.widgetSync`), **pasos por horas** y **apps de origen**
  (`HealthBridge.hours`, `steps-hours.js`, `steps-day-ui.js`), guía «Apps compatibles» (`links-guide.js`; Google Fit
  cierra su API en 2026 y va por Health Connect, decisión D9). Codex: calendario de pasos (`steps-calendar*.js`), Excel
  de pasos (`steps-xlsx.js`, reutiliza `WeightXlsx.bookFiles`), grupo muscular deducido (`exercise-muscle-guess.js`,
  campo nuevo opcional `ex.muscleByUser`), filtros del banco (`exercise-bank-filter.js`), pulso y kcal de Health Connect
  (`health-note.js`) y filtro del Historial, aviso «no te has pesado» (`weigh-nudge.js`), tema claro y 360 px.
  Calendario de entrenos con círculos de colores por grupo muscular principal del día y leyenda (pedido del usuario,
  idea parecida a Simetry sin copiar su diseño; `workout-muscle.js` con tests, colores de `ExerciseTabs.COLORS`).
  Lista nueva para Codex: C48–C55.
- 3.8.0 (pedido del usuario) Claude hizo las tareas de Codex C48–C55 (pasos: semana contra la anterior, «a esta hora
  sueles llevar…», logros, objetivo inteligente, calendario → horas, resumen de los lunes en Inicio, pasos y peso por
  semanas, accesibilidad). Archivos nuevos `steps-compare.js`, `steps-badges.js`, `steps-goal.js`, `week-summary.js`,
  `steps-weight.js` (con tests) y sus pantallas; estilos nuevos en `styles-extra.css` (antes `steps.css`). No necesita APK nuevo. Codex sin tareas.
- 3.8.1 (pedido del usuario) Arranque más rápido y pulido sin cambiar el diseño: historial de peso por tandas de ~120
  (`weight-history.js`, sale de `app.js`; «Ver más»), cargas de la base a la vez en `init`, caché del service worker abierta una vez,
  miniaturas de fotos con `loading="lazy"`. Con 1.500 pesos y 700 entrenos (CPU ×4): `renderAll` 143 → 62 ms y
  13.900 → 4.100 elementos. Interfaz revisada a 360 y 412 px en claro y oscuro: arreglos en Entreno (botones de arriba,
  Ejercicios, Correr, barras del Historial), Ajustes y plurales (`nOf` en `app.js`). Estilos nuevos en `styles-extra.css`.
  `npm run smoke` ahora va a 360 px y detecta botones cortados por la derecha (antes no: en móvil la página «se aleja»).
- 3.8.2 (pedido del usuario) Limpieza y pruebas. Fallo arreglado: al importar una copia, `S.dietGoal` nunca se
  recuperaba (siempre tiene valor por defecto; `dietImportBackup` en `diet.js`). `exercise-images.js` faltaba en `ASSETS`.
  Nuevo `dates.js` (`IsoDate`, fechas compartidas por la lógica de pasos y el resumen semanal) y `file-export.js`
  (`exportBlob`, `downloadBlob`, `shareNativeBlob`; antes copiado en 6 sitios). CSS: 11 reglas de clases sin usar y 15
  propiedades pisadas quitadas (36 capturas idénticas a las de antes). Tests: `tests/assets.test.mjs` (index.html,
  sw.js y build-www con los mismos archivos) y `tests/dates.test.mjs`; smoke: `tools/smoke-data.cjs` (copia completa
  ida y vuelta y copias antiguas) y `tools/smoke-actions.cjs` (terminar entreno, editar/borrar/deshacer peso, «Ver más»,
  tema). Las fotos (≈10 MB de ≈11) no se tocan: el usuario prefiere seguir viéndolas sin conexión. Lista nueva para
  Codex: C56–C61 (pruebas y limpieza).
- Tras 3.8.2 (sin cambiar la app): pruebas de pantallas de dieta y rutinas en `tools/smoke-diet-routines.cjs`.

- 3.9.0 Widget de pasos con botón ⟳ y hora de la última lectura (APK nuevo). Revisión de pasos: los pasos de hoy se leen
  al abrir o volver a la app (`HealthUI.syncToday`), el widget no baja en el mismo día, la página de pasos no se apila y
  el calendario no pasa del mes actual. Lista nueva para Codex: C62–C67 («Pasos: pulido»), tras C56–C61.
- 3.10.0 (pedido del usuario) El botón ⟳ del widget no se veía: era el carácter «⟳» sobre un círculo casi transparente
  (algunos móviles no tienen ese símbolo); ahora es un icono dibujado (`StepsWidget.refreshIcon`). `MIN_NATIVE` = 3.10.0.
  Pasos: Semana/Mes y tocar una barra repintan solo su tarjeta (`paintPart`) y repintar toda la página conserva el
  desplazamiento (antes volvía arriba). Solapes: kcal debajo del eje del velocímetro (la aguja las tapaba), número grande
  más abajo (pisaba «0» y «10k»), botones Calendario/Logros/Excel en una línea, «¿Y mi reloj?» en su línea y aire en
  Logros. Smoke: comprueba que Semana/Mes no mueve la página.
- 3.11.0 (pedido del usuario) Actualizar el APK desde la app: plugin nativo `ApkUpdaterPlugin` (descarga solo de
  `github.com/igor-0102/tracking/releases/`, comprueba que el APK es de Tracking y abre el instalador; permiso
  `REQUEST_INSTALL_PACKAGES`). Web: `apk-update-ui.js` (busca en la API de publicaciones de GitHub al tocar «Buscar
  actualizaciones» y sola una vez al día; guarda `S.apkLatest` y `S.apkCheckAt`), aviso de Inicio con «Instalar»
  (`apk-notice.js`, `ApkVersion.notice`). Con APKs anteriores a 3.11.0 «Instalar» abre la descarga en el navegador.
- 3.11.1 (pedido del usuario) Claude hizo las tareas de Codex C56–C61 (pruebas y limpieza, sin cambios visibles):
  tests nuevos del emparejado de fotos y del catálogo; archivos nuevos `num.js` (`Num.round1`) y `text.js` (`esc`, ahora
  también con `'`, números y `null`; antes en `backup.js`); `GymCalc.e1rm` único; `IsoDate` en `health-import.js`,
  `steps-calendar.js` y `gym-portability.js`. `text.js`, `dates.js` y `num.js` van los primeros en `index.html`.
  Lista nueva para Codex: C68–C83 (dieta, entreno, peso y fiabilidad), después de C62–C67.
- 3.12.0 (pedido del usuario: «haz todo lo de la lista» y centrar el widget y lo descuadrado) Claude hizo C62–C83.
  Widget de pasos: arco y textos en un solo dibujo recortado (`StepsWidget.gauge`), centrado a cualquier tamaño.
  Archivos nuevos (lógica pura con tests → interfaz): `water.js`→`water-ui.js`, `shop-marks.js`+`diet-shopping.js`
  (lista de la compra sacada de `diet.js`), `diet-week.js`→`diet-week-ui.js`, `csv.js` (celdas protegidas, compartido con
  `gym-portability.js`)→`diet-export.js`, `routine-duration.js`, `muscle-week.js`, `deload.js`→`deload-ui.js`,
  `gym-month.js`→`gym-month-ui.js` (botón «Resumen de …» bajo el calendario: tocar el título del mes sigue abriendo la
  vista por años de C17), `body-fat.js`→`body-fat-ui.js`, `weight-trend.js` (ritmo y proyección, antes en `app.js`; y
  semana de peso), `weight-badges.js`→`weight-cards-ui.js`, `backup-nudge.js`→`backup-nudge-ui.js` (sustituye al banner
  de copia de `app.js`), `storage-size.js`→`storage-ui.js`, `backup-summary.js`. Ajustes nuevos en `S` y en la copia:
  `waterLog`, `shopDone` (`{ dietId: { sig, keys } }`), `deloadHideUntil`, `backupNudgeHide`. Revisión de centrado de
  toda la app con capturas (arreglos en `styles-extra.css`).
- 3.13.0 (pedido del usuario: «haz todo lo de la lista» y un vídeo tutorial) Claude hizo lo último que quedaba:
  mandar pesos y entrenos a Health Connect (`health-write.js` → `health-write-ui.js`, `HealthBridgePlugin.write`),
  widget grande «Pasos de la semana» (`StepsWeekWidget.kt`) y C10e/f (`workout-view.js` → `workout-view-ui.js`).
  APK compilado desde la rama en Actions. Vídeo tutorial entregado en el chat (no va al repositorio).
- 3.14.0 (pedido del usuario: lista de tareas, vincular Hevy o parecidas y carreras de Health Connect «como en Strava»).
  **Carreras:** `HealthBridgePlugin.session` y `connectRoute` → `health-runs.js` (qué traer, sin repetir) →
  `health-runs-ui.js` (tandas de 40, pendientes en `S.health.pending`) → recorrido con `series` (tiempo, distancia, pulso,
  cadencia, altitud) en `TracksStore`. Cálculos en `run-series.js`; pantalla en `run-activity.js`, `run-charts.js`,
  `run-parts.js` y `run-map-ui.js`. `shared-file.js` + `SharedFile.java`: abrir GPX/TCX/CSV compartidos desde otra app.
  **Hevy:** `hevy-api.js` (lógica) y `hevy-link-ui.js`; llamadas con `CapacitorHttp` (sin CORS). Estado en `S.hevy`. Hechas
  con la especificación pública de su API: **no se ha podido probar con una cuenta real**.
  **CSV:** `workout-csv.js` (Strong y FitNotes) con la misma pantalla que Hevy (`gym-hevy.js`).
  **Arranque:** `sw.js` guarda `index-junto.html` (la página con los scripts dentro): de 417 a 229 ms con el procesador
  frenado 4 veces. Samsung Health puede no pasar el recorrido a Health Connect: por eso se puede añadir el GPX a mano.
- 3.15.0 (pedido del usuario: «alguna manera para vincular Hevy sin tener premium», D16). Hevy copia el entreno como texto
  (Compartir → «Copiar texto») y Tracking lo lee: `hevy-text.js` (lógica, con tests) → `hevy-text-ui.js` («Pegar», vista
  previa y tarjeta de Inicio). Guarda con el mismo id que el CSV y reutiliza `HevyLinkUI.store`. Health Connect dice cuándo
  hubo entreno (`app: 'com.hevy'`) pero no las series: esos entrenos se marcan con `hevyWait` y, al pegar, se sustituyen
  conservando duración y pulso. Nativo (APK 3.15.0, opcional: `MIN_NATIVE` sigue en 3.14.0): `readClipboard` y `openHevy`
  en `TrackingNativePlugin.java`; con un APK anterior se pega a mano en un cuadro. El formato en español es el real; el de
  las series raras (calentamiento, tiempo, distancia) está deducido: lo que no se entiende se avisa y queda en las notas.
- 3.16.0 (pedido del usuario: «que me optimices la app, que consuma menos recursos, que sea más rápida, que ocupe menos
  espacio»). Medido con 3 años de datos inventados y el procesador frenado 4 veces: abrir 941 → 429 ms, memoria 26 → 5 MB,
  guardar un peso 106 → 21 ms, disco 40,7 → 15,2 MB, copia automática 8,7 → 2,0 MB. En el Android virtual, de la 3.14.0 a la 3.16.0 (APK incluido): 77 → 17 MB.
  `paint.js` pinta solo la pantalla visible (lo escondido queda apuntado y se pinta al enseñarlo). `track-pack.js`: puntos y
  series de las carreras en texto (diferencias en base 64); `TracksStore` convierte las antiguas de 10 en 10. `sw.js`:
  `app-junto.js` con todos los scripts (los sueltos se cortan de ahí; si falla, la página vuelve con `?sueltos`), descargas sin
  pasar por la caché del navegador, USDA y Leaflet en gzip, 800 teselas. Relojes: `GymRest.nextTick` dice cuándo toca el
  siguiente repaso (antes, 4 por segundo siempre). Copia automática al salir o cada 3 min y solo si cambia su huella.
  **APK 3.16.0:** de 14,3 a 1,05 MB: `www/` solo lleva `offline.html`, código reducido (`minifyEnabled`) y pantalla de carga
  dibujada; `GoogleBackup.java` manda a Google todo si cabe en 25 MB (sin lo que se vuelve a bajar, `copia_datos.xml`) y, si no,
  solo `tracking-auto.json`; `MainActivity.clearOldCache` vacía una vez la caché repetida. `tools/prueba-apk.cjs` prueba cada
  APK en un Android virtual antes de publicarlo.
  La prueba de la app (`tools/smoke*.cjs`) va por grupos en paralelo.
  **Fotos de ejercicios** (`sw.js`): en paquetes de 40 con un índice (caché `trk-ex-img-2`). Sueltas ocupaban en Android ~18 MB
  para 7,6 MB de fotos. Las que ya estaban se convierten sin bajarlas otra vez. Las guarda el mensaje «fotos» que manda
  `app-update.js` 8 s después de abrir, y si se corta sigue por donde iba (antes no seguía hasta la versión siguiente).
  **Arreglado de paso:** `PluginCall.getDouble` de Capacitor ignora los enteros de más de 32 bits, así que las fechas en ms no
  llegaban a la parte nativa: Health Connect leía siempre 30 días (también con «todo el historial»), el aviso del entreno no
  llevaba su hora ni la cuenta atrás y el GPS devolvía todos los puntos. Ahora `nativeCall` las manda con decimales
  (`Num.forAndroid`, vale con los APK anteriores) y lo nativo lee con `Numbers.asLong`. `HealthImport.redo` repite una vez lo
  que se quedó a medias (`S.health.dates`), sin traer lo que ya entró y borraste (`S.health.seen`). Si Android corta por pedir mucho
  seguido, la lectura siguiente empieza donde se cortó (`S.health.from`). Nunca usar `call.getDouble` ni `getLong` para una fecha.
- 3.17.0 (pedido del usuario: «más intuitiva, no satures mucho con excesiva información», D17; maquetas aprobadas antes de
  programar). Nada se ha quitado: lo que no se usa a diario está a un toque. Largo de cada pantalla a 360 px con los mismos
  datos: Correr 3819 → 1168 px, Historial de entrenos 7472 → 3072, ficha de ejercicio más de 5000 → 1862, Peso 1789 → 959,
  Rutinas 1403 → 780, Pasos 2131 → 1248. Quién pinta cada cosa: ver «Estructura» en `CLAUDE.md`.
  **Lupa** (`find-*.js`): 56 destinos, tus rutinas y tus ejercicios; entiende plurales, una letra mal y lo escrito como suena
  («zapatiyas»). **Ajustes** en tres grupos, con Health Connect y Hevy arriba (`settings-health`, `settings-hevy`,
  `settings-apps` sustituyen a `settings-links`). **Lo borrado de Health Connect no vuelve:** `S.health.goneDays`
  (días de peso) y `S.health.goneStarts` (entrenos), en `health-import.js`; «Deshacer» y «Recuperar lo que borré» lo quitan de ahí.
  **Barras de Android** (`native.js`): `SystemBars.setStyle` según el tema de la app (plugin de Capacitor, ya venía en el APK).
  Solo web: `MIN_NATIVE` sigue en 3.14.0. Pruebas nuevas: `tests/find.test.mjs` y `tools/smoke-simple.cjs`.
- 3.18.0 (pedido del usuario: Hevy automático sin pagar, D18). **Copiar y abrir** (`hevy-clip-ui.js`): al abrir la app o volver a
  ella se mira lo copiado (solo en la app de Android y si usas Hevy, `S.hevy.auto`); si es un entreno claro se guarda y se avisa,
  y si no, se enseña. `S.hevy.clip` es la huella del último visto. Con el APK 3.18.0 no se lee lo privado ni lo que no es texto.
  **Repetidos** (`hevy-clash.js`): `clashes` (mismo rato: más de la mitad del más corto) → `pick` (quién manda, `S.hevy.clash`) →
  `settle` (qué se guarda y qué se quita). Marcas del entreno: `hevySig` (tal como vino; si no coincide, lo has cambiado tú),
  `hevyBefore` (los tuyos a los que sustituyó, cada uno con los suyos dentro) y `hevyKeep` (se queda el tuyo). Lo juntado lleva la
  huella con un «+»: mientras no lo cambies, se vuelve a juntar solo. `tests/hevy-clash-random.test.mjs` prueba miles de historias
  al azar (`ROUNDS=60000` para más): nada tuyo se pierde y no quedan repetidos. Health Connect y Hevy guardan de uno en uno
  (`HealthUI.alone`). **Rutinas** (`workout-routine.js`): una por nombre o por los mismos ejercicios. `S.hevy.map` (qué ejercicio
  tuyo es cada uno de Hevy) vale ahora también para los CSV y al unir ejercicios. `MIN_NATIVE` sigue en 3.14.0: el APK nuevo
  es recomendable, no obligatorio.
- 3.19.0 (pedido del usuario: «mejoras de interfaz… basate en las opiniones de la gente», D19; siete láminas aprobadas antes de
  programar). Salió de leer 8.697 reseñas de la App Store: Hevy gusta por limpia y por ver el progreso; Symmetry, por los
  rangos; en Strava y Hevy enfada que cambien de sitio las cosas, así que **los botones conocidos no se han movido**.
  **Tus músculos** (`muscle-map.js`): 1 serie = 1 al músculo principal y ½ a los que ayudan; un grupo no suma dos veces la misma
  serie. Colores por series: `STEPS` (semana, mes, un entreno). El dibujo sigue siendo solo `body-map.js` (`levels` → clases
  `n1`–`n5`). **Fuerza** (`strength-levels.js`): 1RM estimado frente a tu peso^0,67 y tu sexo; solo banca, sentadilla y peso muerto
  se apoyan en datos publicados, lo demás son partes nuestras de esos tres (se dice en la pantalla). Nunca baja: cuenta la mejor
  marca con el peso de aquel día. **Página del entreno** (`workout-page.js`, sale de `gym.js`): la misma al terminar y en el
  Historial. **Imagen** (`share-image.js`): SVG → PNG de 1080 × 1350 dentro del móvil; `kit` vale para hacer otras.
  **Tu año** (`year-review.js`): `S.yearSeen` guarda el año del que ya no hay que avisar en Inicio. `muscle-week.js` cuenta ahora
  con la función que le pasen (la de «Tus músculos»). Solo web: `MIN_NATIVE` sigue en 3.14.0. Pruebas nuevas: cinco archivos en
  `tests/` y `tools/smoke-progress.cjs` (grupo `progreso`).

La lista completa de tareas pendientes está en `docs/TAREAS.md`.

## Decisiones
- Claude dirige el proyecto; Codex hace tareas asignadas y entrega con una Pull Request (ver `AGENTS.md`). Nada de Codex entra sin revisión.
- Todo entra en `main` por Pull Request con Comprobaciones automáticas (tests, normas y prueba de la app en el navegador); `main` protegido en GitHub (regla «Proteger main», activa desde el 2026-11-29: sin subidas directas ni borrados, PR obligatoria y Comprobaciones en verde).
- Sin servidor: los datos nunca salen del móvil (privacidad y funcionamiento sin conexión).
- El APK carga la web desde GitHub Pages: los cambios web llegan sin reinstalar.
- Google Fit y demás apps (Samsung Health, Fitbit, Garmin…) solo a través de Health Connect (2026-12-06, D9). Única conexión directa: Hevy, solo leer (2026-12-23, D14); sin Hevy Pro, con su texto copiado (D16 y D18).
- Mapa de recorridos con OpenStreetMap (solo el fondo del mapa usa internet); Health Connect: leer y, desde 3.13.0, mandar pesos y entrenos si se activa; sin Strava directo (2026-12-01).
- Alimentos del USDA (dominio público) generados con `npm run build:foods`.

## Bugs conocidos
- Ninguno abierto (el de «1S» se arregló en 3.2.0).
