/* Tracking · lista de novedades de cada versión (la más reciente primero).
   Al publicar una versión nueva, añade su entrada arriba: el test comprueba que coincide con package.json
   y que docs/NOVEDADES.md está al día (se genera con `npm run build:novedades`). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Changelog = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const VERSIONS = [
    { version: '3.16.0', date: '2026-12-24', items: [
      'La app abre en la mitad de tiempo y gasta mucha menos memoria: ahora solo prepara la pantalla que estás mirando.',
      'Guardar un peso o marcar una serie responde antes, también con años de datos.',
      'Ocupa menos de la mitad: la app y las fotos de ejercicios se guardaban dos veces en el móvil.',
      'Tus carreras ocupan unas 5 veces menos, con los mismos datos. Las que ya tenías se convierten solas.',
      'Gasta menos batería: los relojes y las animaciones se paran cuando no hay nada que contar.',
      'La copia automática se hace al salir de la app y solo si algo ha cambiado, no después de cada serie.',
      'Los mapas que ves se guardan con un límite, para que no llenen el móvil.',
      'La app de Android pasa de 14 MB a 1 MB.',
      'Arreglado: la copia de tu cuenta de Google podía no hacerse si la app ocupaba demasiado. Ahora se hace siempre: con todo si cabe y, si tienes muchas fotos de progreso, con tus datos sin las fotos.',
      'Arreglado: Health Connect solo traía los últimos 30 días aunque pidieras todo el historial. Al actualizar se repite solo una vez, y se completan también tus carreras antiguas.',
      'Arreglado: el aviso del entreno en Android no enseñaba bien el tiempo que llevas ni la cuenta atrás del descanso.',
      'Arreglado: algunos botones («Calendario», «Logros», «Proteger mis datos»…) salían en gris y parecían apagados.',
      'Para liberar el espacio repetido y arreglar la copia de Google, instala la app de Android 3.16.0 (Ajustes → «Buscar actualizaciones» → «Instalar»). Lo demás llega solo.',
    ] },
    { version: '3.15.0', date: '2026-12-24', items: [
      'Hevy gratis, sin Hevy Pro: en Hevy abre el entreno, toca Compartir → «Copiar texto» y en Tracking toca «Pegar». Lo ves antes de guardarlo y entra con sus series, kilos y repeticiones.',
      '«Pegar» está en Ajustes → Vinculaciones → Hevy y, si ya usas Hevy, también en Entreno. Tracking solo mira lo que has copiado cuando tocas el botón.',
      'Inicio te avisa cuando a un entreno de Hevy le faltan las series. Para eso activa en Hevy: Ajustes → Integraciones → Health Connect.',
      'Al pegarlo conserva la duración y el pulso que trajo Health Connect, y nada se repite: tampoco si luego importas el archivo CSV de Hevy.',
      'Si lo cambias en Hevy y lo copias otra vez, puedes actualizar el que ya tenías.',
      'Las series con tiempo se leen mejor: «1 min 5 s» en vez de «1,08 min», y ya no esconden los kilos.',
      'Arreglado: al editar un entreno que vino de Hevy o de Health Connect se olvidaba de dónde venía.',
      'Con la app de Android 3.15.0 se pega con un toque y hay un botón «Abrir Hevy» (Ajustes → «Buscar actualizaciones» → «Instalar»). Con la anterior también puedes: se pega a mano en un cuadro.',
    ] },
    { version: '3.14.0', date: '2026-12-23', items: [
      'Correr: las carreras, caminatas, rutas de montaña y salidas en bici de Health Connect llegan enteras: pulso, ritmo, cadencia, pasos, vueltas, desnivel, calorías y el recorrido si la otra app lo comparte.',
      'Las que ya tenías se completan solas con esos datos, sin repetirse y sin cambiar lo que ya había.',
      'Pantalla nueva de cada actividad: mapa, gráficos de ritmo, pulso, altitud y cadencia (toca un punto y se marca en todos y en el mapa), zonas de pulso, parciales con barras y pulso, vueltas del reloj y mejores marcas.',
      'Las actividades sin mapa (cinta, o si el reloj no lo pasó) también tienen su pantalla completa.',
      'Si Android protege el recorrido, sale el botón «Traer el recorrido»: elige «Permitir todos» y llegan los demás.',
      'Añadir el mapa a una carrera que llegó sin él con su archivo GPX, dentro de la misma actividad. También desde otra app con «Compartir → Tracking».',
      'Importar y exportar GPX o TCX conserva el pulso y la cadencia.',
      'Hevy: Ajustes → Vinculaciones → «Conectar con Hevy». Pegas tu clave una vez (necesita Hevy Pro) y los entrenos llegan solos con series, kilos y repeticiones. Solo se lee: en Hevy no se cambia nada.',
      'Hevy: lo que ya habías importado no se repite, lo que hayas editado aquí no se pisa y lo que borres en Hevy no se borra aquí sin preguntarte.',
      'Importar entrenos en CSV de Strong y FitNotes, además de Hevy. Si el archivo no dice kilos o libras, te lo pregunta.',
      'Los entrenos que llegan de la conexión con Hevy no se mandan a Health Connect, para que no salgan dos veces.',
      'Correr: «Ver más» en la lista de actividades (antes solo se veían las 30 últimas).',
      'Arreglado un error al cerrar un mapa mientras se acercaba o alejaba.',
      'La app abre antes: los archivos se cargan juntos de una vez en lugar de uno a uno.',
      'Las carreras completas y la conexión con Hevy necesitan la app de Android 3.14.0 (Ajustes → «Buscar actualizaciones» → «Instalar»).',
    ] },
    { version: '3.13.0', date: '2026-12-07', items: [
      'Health Connect: Ajustes → Vinculaciones → Health Connect → «Mandar pesos y entrenos». Desde que lo activas, cada peso y cada entreno terminado van también a Health Connect y los ves en Samsung Health. Si cambias o borras uno en Tracking, se cambia o se borra allí.',
      'Health Connect: «Mandar también el historial» manda tus pesos y entrenos anteriores (si ya tenías esos pesos en Samsung Health, alguno puede salir dos veces).',
      'Health Connect: lo que manda Tracking no se vuelve a traer al leer, así no se repite nada.',
      'Widget nuevo «Pasos de la semana» (grande, 4×2): el velocímetro de hoy y las barras de lunes a domingo con la línea del objetivo (verde el día que lo cumples). El pequeño sigue igual.',
      'Entreno: «Ocultar nota» ya no borra lo que escribiste; la nota queda guardada y vuelve con «Ver nota».',
      'Ajustes → Entrenamiento → «Pantalla del entreno»: puedes ocultar la columna «Última vez», las sugerencias «Hoy prueba» y las notas para ver el entreno más limpio. No se borra nada.',
      'Lo de Health Connect y el widget grande necesitan la app de Android 3.13.0 (Ajustes → «Buscar actualizaciones» → «Instalar»).',
    ] },
    { version: '3.12.0', date: '2026-12-07', items: [
      'Widget de pasos bien centrado: el arco y los números van juntos en el centro, crecen a la vez con el widget y el botón ⟳ ya no pisa el arco. Necesita el APK 3.12.0 (Ajustes → «Buscar actualizaciones» → «Instalar»).',
      'Pasos: la «Media 7 días» y la de 30 días dicen de cuántos días con datos salen si faltan días; debajo de la racha, tu mejor racha; tocar «Mejor día» abre ese día por horas.',
      'Calendario de pasos por años: los meses que aún no han llegado salen atenuados y no se pueden tocar. Los días cumplidos tienen el número centrado y el ✓ al lado.',
      'Inicio: «A esta hora sueles llevar…» lo lee también el lector de pantalla y se calcula menos veces (gasta menos batería).',
      'Dieta: tarjeta «Agua» con vasos de 250 ml (＋ y −), objetivo según tu peso y racha de días cumplidos.',
      'Dieta: resumen de la semana bajo la tira de días («2 de 3 días cumplidos · +650 kcal extra · ≈ −0,4 kg previstos»).',
      'Lista de la compra: toca un alimento para tacharlo (se va al final), «Desmarcar todo» y «Copiar lista» copia solo lo que falta.',
      'Ajustes → Copias de seguridad → «Exportar dieta (CSV)»: cada día marcado con si la cumpliste, las kcal extra y las de la dieta.',
      'Entreno → Rutinas: cada rutina dice cuánto sueles tardar (media de las 3 últimas veces).',
      'Entreno → Historial: «Series por grupo muscular» de lunes a hoy con el rango orientativo de 10 a 20 series, en gris (sin colores de bien o mal).',
      'Entreno: si llevas 6 semanas o más seguidas y 3 ejercicios sin mejorar, te sugiere una semana más suave («Ahora no» lo esconde 21 días). Se apaga con los avisos de progreso de Ajustes.',
      'Entreno → Historial: «Resumen del mes» bajo el calendario: entrenos, horas, series, volumen y récords del mes comparados con el anterior, y «Compartir» (sin tus notas).',
      'Peso → Medidas: grasa corporal estimada con la cinta métrica (cintura, cuello y, en mujeres, cadera) y cintura ÷ estatura, con su evolución.',
      'Peso → Resumen: «Hitos» (primer kilo, cada 5 kg, mitad del camino, objetivo, 30 días seguidos pesándote y 100 pesos), también si tu objetivo es subir; y «Tu semana de peso» (media de esta semana contra la anterior).',
      'El aviso de copia de seguridad sale ahora solo en Inicio, con «Exportar ahora» y una ✕ que lo esconde 14 días; antes salía arriba en todas las pestañas.',
      'Ajustes → Copias de seguridad: cuánto espacio ocupan tus datos (y tus fotos) y si el móvil los tiene protegidos; si no, botón «Proteger mis datos».',
      'Al importar una copia, antes de tocar nada te dice de qué día es y qué trae (pesos, entrenos, dietas, días de pasos, medidas).',
      'Arreglos de centrado: título del mes del calendario de entrenos, número y «kg» al añadir un peso, cifras de Ajustes → Perfil y Objetivo de la dieta a la misma altura, cifras de «Última vez» de una rutina alineadas con el título, volumen con su «kg» al lado y ✓ de la lista de la compra.',
    ] },
    { version: '3.11.1', date: '2026-12-07', items: [
      'Más seguridad: los nombres que escribes o importas (ejercicios, alimentos, rutinas) se protegen también frente a comillas simples antes de enseñarlos en pantalla.',
      'Mejoras internas: las fechas, el 1RM estimado y el redondeo a un decimal se calculan en un solo sitio (antes había copias en varios archivos). Todo funciona y se ve igual.',
      'Más pruebas automáticas: el emparejado de tus ejercicios con su foto, el catálogo de ejercicios y el 1RM estimado.',
    ] },
    { version: '3.11.0', date: '2026-12-07', items: [
      'Actualizar la app de Android sin entrar en GitHub: Ajustes → «Buscar actualizaciones» también mira si hay app nueva y, con «Instalar», la descarga aquí mismo (con el % de la descarga) y abre la pantalla de Android, donde solo tocas «Actualizar».',
      'La app busca sola si hay app de Android nueva al abrirla, como mucho una vez al día, y te avisa en Inicio con el botón «Instalar». Solo pregunta qué versión hay: no envía ningún dato tuyo.',
      'La primera vez, Android te pide permitir que Tracking instale actualizaciones («Permitir de esta fuente»).',
      'Importante: esta versión (APK 3.11.0) hay que instalarla una última vez a mano; las siguientes ya se instalan desde la app.',
    ] },
    { version: '3.10.0', date: '2026-12-07', items: [
      'Widget de pasos: el botón ⟳ ya se ve en todos los móviles (ahora es un icono dibujado; antes era un símbolo de texto que algunos móviles no tienen). Necesita el APK 3.10.0: la app te avisa en Inicio para instalarlo.',
      'Pasos: tocar «Semana» o «Mes» (o una barra del gráfico) ya no te lleva arriba del todo; la página se queda donde estabas.',
      'Velocímetro de pasos (Inicio y página de pasos): las kcal van debajo del eje y la aguja ya no las tapa; el número grande ya no pisa las marcas «0» y «10k».',
      'Página de pasos: los botones Calendario, Logros y Excel caben en una línea y tienen aire con el velocímetro; «¿Y mi reloj?» va en su propia línea sin descuadrar el texto.',
      'Logros de pasos: más separación entre «Tu mejor mes» y las insignias.',
    ] },
    { version: '3.9.0', date: '2026-12-07', items: [
      'Widget de pasos: botón ⟳ pequeño arriba a la derecha para actualizarlo cuando quieras. Con el permiso «en segundo plano» se actualiza sin abrir nada; sin él, abre la app y trae los pasos (necesita el APK 3.9.0).',
      'Widget de pasos: debajo de las kcal sale la hora de la última lectura («a las 10:42»), para saber si está al día.',
      'Arreglo: al abrir la app o volver a ella, los pasos de hoy se leen siempre al momento. Antes Inicio y la página de pasos podían enseñar los de hace casi una hora.',
      'Arreglo: el widget ya no baja de pasos durante el día (una lectura vieja de la app ya no pisa una más nueva).',
      'Arreglo: tras la medianoche, los pasos del día nuevo salen enseguida al abrir la app (antes podía quedarse un rato en 0).',
      'Arreglo: tocar el widget con la página de pasos ya abierta no abre otra encima.',
      'Calendario de pasos: ya no deja pasar a meses que aún no han llegado.',
    ] },
    { version: '3.8.2', date: '2026-12-07', items: [
      'Arreglo importante: al importar una copia de seguridad en un móvil nuevo ya se recupera tu objetivo de dieta (calorías y macros de días de entreno y de descanso); antes se quedaba el de por defecto.',
      'Arreglo: la lista de fotos del catálogo de ejercicios ya se guarda para usar la app sin conexión desde el primer momento.',
      'Exportar (copia, Excel de pesos y de pasos, fotos en ZIP, GPX y entrenos en CSV) funciona igual en todas partes: en Android se abre «Compartir» y en el navegador se descarga. Exportar un GPX en Android ahora también avisa al terminar.',
      'Código más ordenado y algo más ligero: fechas y exportar en un solo sitio, estilos sin usar y reglas repetidas quitados (se ve exactamente igual).',
      'Pruebas nuevas en cada cambio: copia de seguridad completa (exportar, borrar todo e importar debe dejarlo todo igual), copias de versiones antiguas, terminar un entreno, editar, borrar y deshacer un peso, «Ver más» del historial, cambiar el tema y que ningún archivo de la app falte para usarla sin conexión.',
    ] },
    { version: '3.8.1', date: '2026-12-07', items: [
      'La app abre más rápido con muchos datos: el historial de peso pinta solo los últimos meses (≈120 pesos) y «Ver más» carga los anteriores. Con años de pesos, la pantalla tiene 3 veces menos elementos y el arranque pinta todo en la mitad de tiempo.',
      'Al abrir, la app lee a la vez entrenos, dieta, medidas y recorridos (antes uno detrás de otro).',
      'Sin conexión, los archivos de la app se sirven algo más rápido (la caché se abre una sola vez).',
      'Peso → Fotos: las miniaturas se cargan a medida que bajas, no todas de golpe.',
      'Entreno: «Entrenar sin rutina» y «Repetir último» ya no se salen por la derecha en móviles estrechos (el nombre largo se corta con «…»).',
      'Entreno → Ejercicios: el grupo muscular va debajo del nombre y «26 veces» en una sola línea.',
      'Entreno → Correr: «Senderismo» ya cabe en los tipos de actividad.',
      'Entreno → Historial: en móviles estrechos, las fechas bajo las barras de «Últimas 12 semanas» ya no se montan.',
      'Ajustes: «Temporizador / Cronómetro» cabe dentro de la tarjeta y «20 kg» de la barra ya no se parte en dos líneas.',
      'Textos: «1 ejercicio», «1 serie» y «1 entreno» en singular (antes ponía «1 ejercicios · 1 series»).',
    ] },
    { version: '3.8.0', date: '2026-12-07', items: [
      'Pasos → «Esta semana»: tus pasos de lunes a hoy contra los mismos días de la semana pasada, con el % de subida o bajada (solo días ya acabados) y barras dobles día a día.',
      'Inicio: debajo del velocímetro, «A esta hora sueles llevar 5.200; vas 1.100 por delante», con la media de los 7 días anteriores a la misma hora (APK 3.7.0 o posterior).',
      'Pasos → «Logros»: insignias por 7 y 30 días seguidos cumpliendo el objetivo, 20.000 y 30.000 pasos en un día, 100.000 en una semana, 1 y 5 millones en total, y tu mejor mes. Las que faltan dicen cuánto te queda. Aviso suave al conseguir una nueva (se apaga con los avisos de progreso).',
      'Pasos: objetivo inteligente. Si lo cumples casi siempre te propone subirlo 500; si casi nunca, bajarlo 1.000 (nunca de 3.000). «Ahora no» lo esconde 14 días.',
      'Calendario de pasos: al tocar un día sale «Ver por horas», que te lleva a sus pasos hora a hora.',
      'Inicio (los lunes): resumen de tu semana pasada con pasos, días con objetivo, entrenos, cambio de peso y tu mejor marca. Se cierra con ✕ hasta el lunes siguiente.',
      'Pasos → «Pasos y peso»: gráfico de los últimos 3 meses por semanas (pasos medios y peso medio). Con 8 semanas o más te dice si las semanas que andas más de 9.000 pasos bajas de peso.',
      'Accesibilidad de pasos: los gráficos leen en voz alta los pasos de cada día y hora, el calendario marca con ✓ los días cumplidos (no solo con color) y los botones son más fáciles de pulsar.',
      'Arreglo: las fechas y «23h» de los bordes de los gráficos de pasos ya no salen cortadas.',
    ] },
    { version: '3.7.0', date: '2026-12-06', items: [
      'Entreno → Historial: el calendario de entrenos ahora pinta cada día entrenado como un círculo del color de su grupo muscular principal (pecho, espalda, pierna…), con leyenda debajo; también en la vista por años.',
      'Inicio: encima del eje de la aguja del velocímetro salen las calorías que llevas gastadas andando, con un fueguito 🔥, y debajo los km aproximados.',
      'Widget de pasos para la pantalla de inicio del móvil: velocímetro pequeño con tus pasos de hoy, las kcal y el % del objetivo. Se actualiza solo cada media hora (necesita el APK 3.7.0 y permitir «en segundo plano» en Ajustes → Vinculaciones → Health Connect → Widget de pasos).',
      'Pasos hora a hora: en la página de pasos ves las barras de cada hora del día, tu hora punta y cuántas horas te moviste. Toca un día del gráfico para ver sus horas (APK 3.7.0).',
      'Pasos: ahora sabes de qué app vienen (por ejemplo Samsung Health, que junta los del Galaxy Watch y los del móvil sin contarlos dos veces) y cómo poner el reloj como fuente principal.',
      'Pasos: calendario por meses y por años con cada día coloreado según lo cerca que estuviste del objetivo.',
      'Pasos: km y calorías aproximados según tu estatura y tu peso.',
      'Pasos: exportar a Excel con un día por fila (pasos, objetivo y si lo cumpliste) y un gráfico de barras.',
      'Vinculaciones → «Apps compatibles»: cómo traer los datos de Samsung Health, Google Fit, Fitbit, Garmin, Zepp, Mi Fitness, básculas o Strava a través de Health Connect.',
      'Inicio: si tienes el recordatorio de peso activo y hoy aún no te has pesado, sale un aviso suave con el botón «Añadir» (solo después de la hora del recordatorio).',
      'Entreno: los ejercicios importados que estaban en «Otro» muestran su grupo muscular deducido por el nombre; en su ficha puedes confirmarlo o cambiarlo.',
      'Fotos de ejercicios: el buscador del banco tiene filtros de material (barra, mancuernas, polea…) y de grupo muscular.',
      'Actividades de Health Connect: en el detalle salen el pulso medio ♥ y las calorías 🔥, y en el Historial hay un filtro «Solo de Health Connect».',
      'Modo claro: el velocímetro se lee mejor.',
      'Móviles estrechos: la fecha del detalle de un entreno ya no se corta, la «i» de ayuda no se queda sola en otra línea y «＋ Añadir foto» cabe en una línea.',
    ] },
    { version: '3.6.1', date: '2026-12-06', items: [
      'Ajustes: nuevo apartado «Vinculaciones» con todo lo que conecta la app con otras apps y con el móvil: Health Connect, la carpeta de fotos del móvil y otras apps.',
      'Vinculaciones → Carpeta de fotos del móvil: puedes vincularla, cambiarla o desvincularla también desde Ajustes (además de en Peso → Fotos).',
      'Vinculaciones → Otras apps: importar entrenos de Hevy (CSV) e importar actividades GPX o TCX de Strava, Garmin, Polar o relojes; y cómo llevar una actividad a Strava.',
      'Sin opciones repetidas: el objetivo de pasos se cambia solo en la página de pasos (toca el velocímetro de Inicio) y la importación de Hevy está en Vinculaciones.',
      'Arreglo: en móviles estrechos, los botones de Peso (Resumen, Promedios, Historial…) y de Entreno ya no se montan unos encima de otros.',
      'Arreglo: con la carpeta de fotos vinculada, su nombre ya no queda cortado por los botones «Cambiar» y «Desvincular».',
    ] },
    { version: '3.6.0', date: '2026-12-06', items: [
      'Inicio nuevo y más bonito: saludo con la fecha, tus pasos de hoy en un velocímetro y tarjetas de peso (con mini gráfico de 30 días) y de entreno (los días que entrenaste esta semana).',
      'Inicio: ya no sale la dieta.',
      'Pasos: toca el velocímetro para ver tus pasos de la semana o del mes, tu media, tu racha y tu mejor día. Objetivo diario de 10.000 pasos que puedes cambiar.',
      'Health Connect: «Traer todo el historial» trae tus pesos, pasos y actividades de todos los años (necesita el APK 3.6.0 y aceptar el permiso de historial).',
      'Health Connect: también llegan las actividades sin GPS (gimnasio, cinta, natación, bici estática…) como entrenos de cardio con su tiempo y distancia.',
      'Fotos de ejercicios: más de 600 ejercicios nuevos con foto, también los importados de Hevy en inglés o en español.',
      'Fotos de ejercicios: «Elegir del banco de fotos» en la imagen de la ficha de cada ejercicio, y en Ajustes → Entreno → «Fotos de los ejercicios» la lista de los que aún no tienen.',
      'Arreglo: durante el descanso del entreno, el botón ＋ de Peso ya no queda tapado por la barra del descanso.',
      'Mejoras internas: el código del entreno está más ordenado (entreno en curso, importar de Hevy y ficha del ejercicio en archivos propios). Todo funciona igual.',
    ] },
    { version: '3.5.1', date: '2026-12-06', items: [
      'Mejoras internas: el código de la app está más ordenado (gráfico de peso, copias de seguridad y dieta en archivos propios). Todo funciona igual.',
      'Más pruebas automáticas de las pantallas de Peso, Dieta y Entreno para que no se rompan al cambiar cosas.',
    ] },
    { version: '3.5.0', date: '2026-12-06', items: [
      'Entreno: «Añadir calentamiento» en el menú de cada ejercicio, con los pesos ya calculados para tu barra y discos.',
      'Ejercicios → Récords: tu mejor peso para cada número de repeticiones y la historia de cada récord.',
      'Ejercicios: aviso cuando un ejercicio lleva varias sesiones sin mejorar, con ideas para salir del estancamiento.',
      'Rutinas: «Ver rutinas de ejemplo» con 6 plantillas listas (cuerpo completo, torso/pierna, casa, mancuernas…).',
      'Ejercicios: foto de cada ejercicio en las listas, en el entreno y en grande en su ficha (también sin conexión).',
      'Correr: entrenos por intervalos (5×400 m, 6×1 min, 4×1 km o los tuyos) con aviso por voz en cada cambio.',
      'Correr: tarjeta «Tus ritmos» con la marca que podrías hacer en 5 km, 10 km, media y maratón, y a qué ritmo entrenar.',
      'Correr: «Comparar con…» otra actividad parecida, con ritmo superpuesto y parciales.',
      'Correr: «Mis zapatillas» con los km de cada par y aviso cuando toca cambiarlas.',
      'Correr: mapa de OpenStreetMap y «Mis rutas»: crea rutas tocando el mapa, córrelas y te avisa si te sales.',
      'Peso → Fotos: vincula una carpeta del móvil (por ejemplo, la de la cámara) y ve sus fotos aquí; las nuevas se guardan también allí.',
      'Fotos: «Añadir foto» deja hacerla con la cámara directamente; al borrar, eliges si solo de la app o también del móvil.',
      'Ajustes → Health Connect: trae tus pesos, pasos y actividades de otras apps (báscula, reloj…), sin duplicar.',
      'Inicio: tus pasos de hoy, si tienes Health Connect activado.',
      'Correr: en la app de Android ya puedes grabar con la pantalla apagada.',
      'Inicio: aviso cuando hay una app de Android nueva que instalar (esta versión la necesita).',
    ] },
    { version: '3.4.0', date: '2026-12-06', items: [
      'Peso: las tarjetas del resumen ya no se tocan entre sí, y «IMC» no sale pegado a «Añadir estatura».',
      'Perfil → Actividad semanal: nueva opción «Personalizada» con días de entreno (0 a 7), minutos por sesión y tipo de trabajo; calcula tu gasto exacto.',
      'Ajustes: «Novedades» y «Buscar actualizaciones» arriba del todo, con tu versión a la vista.',
      'Peso → Fotos: pestaña propia con calendario de miniaturas (por meses, por años y en grande) y «Comparar» dos fechas lado a lado o deslizando.',
      'Copias de seguridad: exportar e importar tus fotos en un ZIP, sin duplicar las que ya tienes.',
      'Entreno → Buscar: la zona tocada del dibujo hace «pop», las elegidas brillan y salen como etiquetas con ✕ y «Borrar todo».',
      'Entreno → Correr: graba con el GPS (pausa, pausa automática, aviso por voz cada km y recuperación si se cierra la app).',
      'Correr: importa y exporta actividades GPX y TCX (Strava, Garmin, relojes…).',
      'Correr: pantalla de cada actividad con dibujo del recorrido, altitud, ritmo, parciales por km y mejores marcas 🏆.',
      'Correr: resumen de la semana, mes y año, gráfico semanal, mejores marcas de siempre y objetivo semanal de km.',
      'Ejercicios: ficha con pestañas «Guía · Historial · Gráfico · Récords» y tu propia imagen del ejercicio.',
      'Accesibilidad: botones más grandes (44 px), nombres para lectores de pantalla y más contraste.',
    ] },
    { version: '3.3.0', date: '2026-12-04', items: [
      'Novedades: en Ajustes → Acerca de puedes ver todo lo que trae cada versión.',
      'Al actualizar, la app te enseña una vez lo nuevo de esa versión.',
    ] },
    { version: '3.2.1', date: '2026-12-04', items: [
      'Dieta: en «Tipo de día» los textos ya no se pisan («hoy: entreno» va debajo de «Automático»).',
    ] },
    { version: '3.2.0', date: '2026-12-03', items: [
      'Peso: el botón «1S» (y 1M, 3M…) enseña los últimos días hasta hoy, sin días vacíos del futuro.',
      'Ajustes → Acerca de: «Buscar actualizaciones» a mano, con la hora de la última búsqueda.',
      'Entreno → Historial: calendario por años (toca el nombre del mes) y vista en grande con ⤢.',
      'Peso → Medidas: fotos de progreso (frente, perfil y espalda), guardadas solo en el móvil.',
      'Inicio con bienvenida cuando aún no hay datos; «Última vez» en las series; «＋ Añadir primer ejercicio».',
    ] },
    { version: '3.1.0', date: '2026-12-01', items: [
      'Ajustes → Entrenamiento: puedes apagar los avisos de progreso y de récords.',
    ] },
    { version: '3.0.0', date: '2026-11-30', items: [
      'Buscar ejercicios tocando el músculo en el dibujo del cuerpo; filtros y favoritos al añadir.',
      'Ajustes ordenados en bloques que se abren y cierran; ayudas «i» en títulos.',
      'Dieta: ajuste en % o en kcal. Unidades kg/lb y km/mi y series de cardio.',
      'Descanso con pausa y reinicio; el entreno en curso va en la copia de seguridad.',
      'Historial con buscador, «Ver más sesiones», exportar entrenos (CSV) y compartir el resumen.',
    ] },
    { version: '2.9.0', date: '2026-11-30', items: [
      'Buscador al añadir ejercicios, con los tuyos primero.',
      'Excel de pesos rehecho (media de 7 días y gráfico). Widget con un solo botón «＋ Añadir peso».',
      'Al tocar una rutina ves la última vez que la hiciste. Dibujo de músculos nuevo.',
    ] },
    { version: '2.8.0', date: '2026-11-29', items: ['Entreno: resumen del último entreno comparado con el anterior.'] },
    { version: '2.7.0', date: '2026-11-28', items: ['32 platos preparados, 307 alimentos básicos y guía de 92 ejercicios.'] },
    { version: '2.6.0', date: '2026-11-26', items: [
      'Celebración al acercarte al objetivo, comida trampa, platos preparados, guía de ejercicios y exportar pesos a Excel.',
    ] },
    { version: '2.5.5', date: '2026-11-26', items: ['Botones del gráfico en un recuadro deslizable; botón ⓘ en «Dieta cumplida».'] },
    { version: '2.5.4', date: '2026-11-26', items: ['Botones del gráfico del mismo ancho.'] },
    { version: '2.5.3', date: '2026-11-26', items: ['La app de Android encuentra bien sus funciones nativas; recordatorio en Ajustes → Peso.'] },
    { version: '2.5.2', date: '2026-11-26', items: ['Botones de periodo del gráfico a tu gusto (✎). El botón «atrás» de Android cierra lo abierto.'] },
    { version: '2.5.1', date: '2026-11-26', items: ['La fecha de nacimiento ya no abre el calendario una y otra vez en iPhone.'] },
    { version: '2.5.0', date: '2026-11-21', items: ['Notificación del entreno, recordatorio para pesarse, widget y gráfico de peso por semana o mes.'] },
    { version: '2.4.0', date: '2026-11-18', items: ['Cronómetro de descanso, superseries, calendario, medidas corporales y gráfico de cada ejercicio.'] },
    { version: '2.3.0', date: '2026-11-16', items: ['Seguimiento de la dieta día a día.'] },
    { version: '2.2.0', date: '2026-11-16', items: ['Pestaña Dieta con alimentos que funcionan sin conexión.'] },
    { version: '2.1.0', date: '2026-11-15', items: ['App de Android.'] },
    { version: '2.0.0', date: '2026-11-15', items: ['Entrenamientos: rutinas, series, récords e importación de Hevy.'] },
    { version: '1.0.0', date: '2026-11-15', items: ['Registro de peso que funciona sin conexión.'] },
  ];

  function compare(a, b) {
    const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
    return 0;
  }
  const latest = () => VERSIONS[0];
  // Versiones que el usuario aún no ha visto: más nuevas que `seen` y no más nuevas que `current`.
  function unseen(seen, current, max = 5) {
    if (!seen) return [];
    return VERSIONS.filter(v => compare(v.version, seen) > 0 && compare(v.version, current) <= 0).slice(0, max);
  }
  function toMarkdown() {
    const head = '# Novedades\n\nLo que trae cada versión de Tracking, la más reciente primero.\n' +
      'Archivo generado desde `changelog.js` con `npm run build:novedades`: no lo edites a mano.\n';
    return head + VERSIONS.map(v => `\n## ${v.version} · ${v.date}\n${v.items.map(i => `- ${i}`).join('\n')}\n`).join('');
  }

  return { VERSIONS, compare, latest, unseen, toMarkdown };
});
