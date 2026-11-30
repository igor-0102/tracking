/* Explicaciones cortas para los términos técnicos que aparecen en la app. */
const INFO_HINTS_DATA = Object.freeze({
  oneRm: { label: '1RM', pattern: '1RM', text: 'Es el peso máximo que podrías levantar una vez. Sirve para comparar tu fuerza entre ejercicios y sesiones.' },
  volume: { label: 'volumen', pattern: 'volumen', text: 'Es el trabajo total que haces, calculado con el peso y las repeticiones. Ayuda a comparar cuánto entrenas.' },
  workSets: { label: 'series de trabajo', pattern: 'series? de trabajo', text: 'Son las series que cuentan como entrenamiento. Las de calentamiento quedan fuera de los totales.' },
  warmup: { label: 'serie de calentamiento', pattern: 'series? de calentamiento|calentamiento', text: 'Es una serie ligera para preparar el cuerpo. Se hace antes de las series de trabajo.' },
  superset: { label: 'superserie', pattern: 'superseries?', text: 'Consiste en alternar dos ejercicios seguidos con poco o ningún descanso. Así puedes completar la sesión en menos tiempo.' },
  personalRecord: { label: 'récord personal', pattern: 'récord personal|récord|\\bPR\\b', text: 'Es tu mejor resultado registrado para un ejercicio. Te ayuda a ver cuándo superas una marca anterior.' },
  rest: { label: 'descanso', pattern: 'descanso', text: 'Es el tiempo que esperas entre series. Un descanso suficiente ayuda a mantener la fuerza en la siguiente serie.' },
  tmb: { label: 'TMB', pattern: 'TMB', text: 'La tasa metabólica basal estima la energía que usa tu cuerpo en reposo. Es una parte del gasto diario.' },
  get: { label: 'GET', pattern: 'GET', text: 'El gasto energético total estima las calorías que usas en un día contando tu actividad. Sirve como referencia para ajustar tu objetivo.' },
  deficitSurplus: { label: 'déficit o superávit', pattern: 'déficit|superávit', text: 'Déficit significa comer menos energía de la que gastas; superávit, comer más. El ajuste influye en la tendencia del peso.' },
  macros: { label: 'macros', pattern: 'macros', text: 'Son proteína, carbohidratos y grasa: nutrientes que aportan energía y ayudan a organizar la dieta. El reparto puede cambiar según tu objetivo.' },
  protein: { label: 'proteína', pattern: 'proteína', text: 'Aporta material para mantener y reparar los músculos. La app calcula el objetivo según tu peso.' },
  carbohydrates: { label: 'carbohidratos', pattern: 'carbohidratos', text: 'Son una fuente de energía para el día y el entrenamiento. También forman parte del reparto de nutrientes.' },
  fat: { label: 'grasa', pattern: 'grasa', text: 'Es un nutriente necesario para el cuerpo y también aporta energía. La app calcula un objetivo diario.' },
  gramsPerKg: { label: 'g/kg', pattern: 'g/kg', text: 'Significa gramos por cada kilo de peso. Así se ajusta la cantidad de proteína o grasa a tu peso.' },
  sevenDayAverage: { label: 'media de 7 días', pattern: 'media(?: móvil)? de 7 días', text: 'Promedia los pesos de una semana para que los cambios de un solo día influyan menos. Así es más fácil ver la tendencia.' },
  goalProjection: { label: 'proyección del objetivo', pattern: 'proyección(?: del objetivo)?', text: 'Es una fecha aproximada basada en la tendencia reciente del peso. No es una predicción exacta.' },
  dietCompliance: { label: 'dieta cumplida', pattern: 'dieta cumplida', text: 'Indica los días en que seguiste el objetivo de la dieta. Se usa para resumir tu progreso.' },
  cheatMeal: { label: 'comida trampa', pattern: 'comida trampa', text: 'Es una comida que registras aparte de tu plan. Puedes ajustar sus calorías al añadirla.' },
});

if (typeof window !== 'undefined') window.INFO_HINTS_DATA = INFO_HINTS_DATA;
if (typeof module !== 'undefined' && module.exports) module.exports = INFO_HINTS_DATA;
