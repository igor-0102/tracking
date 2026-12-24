/* Tracking · v3.17.0 · todo lo que se puede encontrar con la lupa (find-ui.js). Solo datos.
   t: nombre · w: dónde está (así se aprende el sitio) · k: otras palabras con las que se puede buscar
   go: adónde lleva (Nav.go) · open: página o menú que se abre después («Módulo.función» o «Módulo.función:dato»)
   top: sale sin escribir nada. Si dos cosas aciertan igual, manda el orden de esta lista.
   Pantalla o ajuste nuevo → añádelo aquí; tests/find.test.mjs comprueba que cada destino existe. */
'use strict';

const FIND_DATA = Object.freeze([
  /* ---------- Vincular otras apps ---------- */
  { t: 'Vincular Health Connect', w: 'Ajustes › Vincular otras apps', go: 'ajustes:health', top: true, k: 'healthconnect samsung health salud reloj galaxy watch pulsera báscula google fit garmin fitbit xiaomi mi fitness zepp huawei sincronizar conectar enlazar permisos traer pasos carreras automático' },
  { t: 'Vincular Hevy', w: 'Ajustes › Vincular otras apps', go: 'ajustes:hevy', top: true, k: 'importar traer entrenos conectar enlazar sincronizar clave api premium pro gratis' },
  { t: 'Que los entrenos de Hevy entren solos', w: 'Ajustes › Hevy', go: 'ajustes:hevy#hevy-auto', k: 'automático copiar copiado portapapeles traer sincronizar gratis' },
  { t: 'Entrenos repetidos', w: 'Ajustes › Hevy › Si coincide con otro tuyo', go: 'ajustes:hevy', open: 'HevyClashUI.pickMode', k: 'hevy duplicado doble dos veces solapar solapamiento misma hora manda juntar' },
  { t: 'Pegar un entreno de Hevy', w: 'Entreno › Rutinas', go: 'entreno/rutinas', open: 'HevyTextUI.open', k: 'copiar texto compartir copiado' },
  { t: 'Strong, FitNotes y otras apps', w: 'Ajustes › Otras apps y archivos', go: 'ajustes:apps', k: 'vincular conectar importar traer entrenos csv strava garmin polar gpx tcx archivo' },
  { t: 'Apps compatibles', w: 'Ajustes › Health Connect', go: 'ajustes:health', open: 'LinksGuide.open', k: 'vincular cuáles sirven funciona marcas relojes xiaomi garmin fitbit huawei amazfit' },

  /* ---------- Peso ---------- */
  { t: 'Apuntar tu peso', w: 'Peso › ＋ Añadir', go: 'peso/resumen', open: 'openAdd', k: 'añadir anotar registrar pesarme pesaje kilos nuevo hoy' },
  { t: 'Gráfico del peso', w: 'Peso › Resumen', go: 'peso/resumen', k: 'gráfica evolución tendencia media 7 días curva' },
  { t: 'Más datos de tu peso', w: 'Peso › Ver más datos', go: 'peso/resumen', open: 'WeightHome.openMore', k: 'imc promedios medias semana mes ritmo mínimo total previsión proyección cuándo llegaré' },
  { t: 'Historial de pesos', w: 'Peso › Historial', go: 'peso/historial', k: 'lista corregir cambiar editar borrar registros anteriores' },
  { t: 'Medidas del cuerpo', w: 'Peso › Medidas', go: 'peso/medidas', k: 'cintura cadera brazo pecho muslo cuello contorno centímetros cinta grasa corporal' },
  { t: 'Fotos de progreso', w: 'Peso › Fotos', go: 'peso/fotos', top: true, k: 'álbum antes después comparar galería cámara imagen cuerpo' },
  { t: 'Peso objetivo', w: 'Ajustes › Peso', go: 'ajustes:weight#goal-input', k: 'meta llegar adelgazar engordar bajar subir' },
  { t: 'Recordatorio para pesarte', w: 'Ajustes › Peso', go: 'ajustes:weight#reminder-settings', k: 'aviso notificación alarma hora recordar' },
  { t: 'Logros de peso', w: 'Peso › Ver más datos', go: 'peso/resumen', open: 'WeightCardsUI.openAll', k: 'insignias medallas premios' },

  /* ---------- Pasos ---------- */
  { t: 'Pasos', w: 'Inicio › Pasos de hoy', go: 'inicio', open: 'StepsPage.open', top: true, k: 'andar caminar podómetro kilómetros horas semana día' },
  { t: 'Más datos de tus pasos', w: 'Inicio › Pasos de hoy › Ver más datos', go: 'inicio', open: 'StepsPage.openMore', k: 'media racha mejor día récord semana pasada comparar pasos y peso' },
  { t: 'Objetivo de pasos', w: 'Inicio › Pasos de hoy', go: 'inicio', open: 'StepsPage.pickGoal', k: 'meta diaria andar caminar' },
  { t: 'Calendario de pasos', w: 'Inicio › Pasos de hoy', go: 'inicio', open: 'StepsCalendarUI.open', k: 'mes año días andar' },
  { t: 'Logros de pasos', w: 'Inicio › Pasos de hoy', go: 'inicio', open: 'StepsBadgesUI.open', k: 'insignias medallas racha récord' },

  /* ---------- Entreno ---------- */
  { t: 'Rutinas', w: 'Entreno › Rutinas', go: 'entreno/rutinas', k: 'empezar entrenar entreno gimnasio tabla plan nueva crear editar' },
  { t: 'Rutinas de ejemplo', w: 'Entreno › Rutinas', go: 'entreno/rutinas', open: 'RoutineTemplatesUI.open', k: 'plantillas torso pierna empuje tirón cuerpo completo full body principiante' },
  { t: 'Historial de entrenos', w: 'Entreno › Historial', go: 'entreno/historial', k: 'calendario sesiones racha anteriores pasados gimnasio' },
  { t: 'Compartir un entreno', w: 'Entreno › Historial › toca el entreno', go: 'entreno/historial', k: 'imagen foto captura mandar enviar whatsapp instagram texto' },
  { t: 'Tus músculos', w: 'Entreno › Historial', go: 'entreno/historial', open: 'MusclesUI.open', k: 'qué he entrenado trabajado semana días sin entrenar series dibujo cuerpo muñeco descansado' },
  { t: 'Tu nivel de fuerza', w: 'Entreno › Historial › Tus músculos', go: 'entreno/historial', open: 'MusclesUI.openStrength', k: 'medallas bronce plata oro platino diamante rango niveles ranking fuerte' },
  { t: 'Estadísticas de entreno', w: 'Entreno › Historial', go: 'entreno/historial', open: 'GymHistory.openStats', k: 'series semanas volumen cuánto entreno gráfico' },
  { t: 'El resumen de tu año', w: 'Entreno › Historial', go: 'entreno/historial', open: 'YearReviewUI.open', k: 'anual 2025 2026 2027 2028 compartir imagen vistazo total kilos levantados' },
  { t: 'Resumen del mes', w: 'Entreno › Historial', go: 'entreno/historial', open: 'GymMonthUI.open', k: 'mensual compartir entrenos gimnasio' },
  { t: 'Ejercicios', w: 'Entreno › Ejercicios', go: 'entreno/ejercicios', k: 'récords 1rm máximo marcas progreso técnica' },
  { t: 'Buscar por músculo', w: 'Entreno › Ejercicios', go: 'entreno/ejercicios', open: 'GymMuscleSearch.open', k: 'ejercicios pecho espalda pierna glúteo hombro bíceps tríceps abdomen trapecio gemelo cuádriceps isquios lumbar muñeco mapa' },
  { t: 'Descanso entre series', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-rest', k: 'temporizador cronómetro tiempo segundos minutos pausa' },
  { t: 'Sonido del descanso', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-sound', k: 'aviso pitido silencio ruido vibrar temporizador' },
  { t: 'Barra y discos', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-bar', k: 'calculadora peso de la barra cargar' },
  { t: 'Kilos o libras', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-weight-unit', k: 'unidad unidades kg lb' },
  { t: 'Kilómetros o millas', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-distance-unit', k: 'unidad unidades km mi distancia' },
  { t: 'Avisos de progreso y récords', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-motivation', k: 'celebraciones confeti felicitar mensajes quitar' },
  { t: 'Pantalla del entreno', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-wk-prev', k: 'columna última vez sugerencias hoy prueba notas limpiar' },
  { t: 'Fotos de los ejercicios', w: 'Ajustes › Entrenamiento', go: 'ajustes:training#set-ex-missing', k: 'imágenes dibujos descargar faltan sin conexión' },

  /* ---------- Correr ---------- */
  { t: 'Correr, andar o ir en bici', w: 'Entreno › Correr', go: 'entreno/correr', k: 'grabar gps carrera running caminar bicicleta actividad salir' },
  { t: 'Todas las actividades', w: 'Entreno › Correr', go: 'entreno/correr', open: 'RunPages.all', k: 'carreras salidas lista historial running bici' },
  { t: 'Mejores marcas y ritmos', w: 'Entreno › Correr', go: 'entreno/correr', open: 'RunPages.marks', k: 'tiempos récord 5 km 10 km media maratón predicción carreras correr' },
  { t: 'Mis zapatillas', w: 'Entreno › Correr', go: 'entreno/correr', open: 'RunPages.shoes', top: true, k: 'zapatos calzado desgaste kilómetros correr' },
  { t: 'Mis rutas', w: 'Entreno › Correr', go: 'entreno/correr', open: 'RunRoutes.openList', k: 'recorrido mapa crear camino correr' },
  { t: 'Importar una carrera', w: 'Entreno › Correr', go: 'entreno/correr', open: 'RunUI.pickFile', k: 'gpx tcx strava garmin polar archivo traer actividad' },
  { t: 'Objetivo de km por semana', w: 'Entreno › Correr', go: 'entreno/correr', open: 'RunUI.chooseGoal', k: 'meta semanal kilómetros correr' },

  /* ---------- Dieta ---------- */
  { t: 'Dieta de hoy', w: 'Dieta', go: 'dieta', k: 'comida comidas comer calorías kcal macros proteína carbohidratos grasa menú alimentos ingredientes desayuno almuerzo merienda cena cumplida' },
  { t: 'Más datos de tu dieta', w: 'Dieta › Ver más datos', go: 'dieta', open: 'DietTab.openMore', k: 'gasto calorías tmb get metabolismo ritmo previsto tipo de día fibra azúcar sal' },
  { t: 'Lista de la compra', w: 'Dieta', go: 'dieta', open: 'DietTab.openShopping', top: true, k: 'comprar supermercado ingredientes comida' },
  { t: 'Agua', w: 'Dieta', go: 'dieta#water-card', k: 'vasos beber hidratación litros' },
  { t: 'Objetivo de calorías', w: 'Ajustes › Objetivo de la dieta', go: 'ajustes:diet', k: 'perder ganar mantener volumen definición déficit superávit kcal proteína grasa macros nutrientes dieta' },
  { t: 'Edad, altura y actividad', w: 'Ajustes › Perfil', go: 'ajustes:profile', k: 'perfil datos personales sexo nacimiento estatura mido' },

  /* ---------- Tus datos ---------- */
  { t: 'Guardar una copia', w: 'Ajustes › Copias de seguridad', go: 'ajustes:backup', top: true, k: 'copia seguridad backup exportar archivo datos cambiar móvil nuevo' },
  { t: 'Recuperar una copia', w: 'Ajustes › Copias de seguridad', go: 'ajustes:backup', open: 'BackupMenu.open:restore', k: 'restaurar importar cargar datos archivo móvil nuevo seguridad' },
  { t: 'Sacar datos a Excel o CSV', w: 'Ajustes › Copias de seguridad', go: 'ajustes:backup', open: 'BackupMenu.open:data', k: 'exportar hoja cálculo google sheets pesos pasos entrenos' },
  { t: 'Guardar las fotos aparte', w: 'Ajustes › Copias de seguridad', go: 'ajustes:backup', open: 'BackupMenu.open:photos', k: 'zip recuperar progreso copia seguridad' },
  { t: 'Carpeta de fotos del móvil', w: 'Ajustes › Otras apps y archivos', go: 'ajustes:apps#links-folder', k: 'galería elegir progreso' },
  { t: 'Borrar todos los datos', w: 'Ajustes › Copias de seguridad', go: 'ajustes:backup', k: 'eliminar empezar de cero reiniciar vaciar' },

  /* ---------- La app ---------- */
  { t: 'Tema claro u oscuro', w: 'Ajustes › Apariencia', go: 'ajustes:appearance', k: 'color noche modo negro blanco aspecto' },
  { t: 'Buscar actualizaciones', w: 'Ajustes › Versión y novedades', go: 'ajustes:about', top: true, k: 'versión nueva actualizar instalar apk descargar' },
  { t: 'Novedades', w: 'Ajustes › Versión y novedades', go: 'ajustes:about', open: 'ChangelogUI.openAll', k: 'cambios nuevo versiones qué trae' },
]);

if (typeof module !== 'undefined' && module.exports) module.exports = FIND_DATA;
