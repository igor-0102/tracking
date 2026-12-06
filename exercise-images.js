/* Tracking · fotos de los ejercicios del catálogo (D4). Dos fotos por ejercicio (posición inicial y final) en
   img/ex/<id>-0.webp y -1.webp, sacadas del banco libre free-exercise-db (dominio público, «Unlicense»):
   https://github.com/yuhonas/free-exercise-db. A la derecha, el nombre del ejercicio de origen en ese banco.
   Los ejercicios del catálogo que no están aquí no tienen foto: se enseña la inicial con el color del músculo. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseImages = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const SOURCE = Object.freeze({
    'press-banca-barra': 'Barbell_Bench_Press_-_Medium_Grip',
    'press-banca-mancuernas': 'Dumbbell_Bench_Press',
    'press-inclinado-barra': 'Barbell_Incline_Bench_Press_-_Medium_Grip',
    'press-inclinado-mancuernas': 'Incline_Dumbbell_Press',
    'press-declinado-barra': 'Decline_Barbell_Bench_Press',
    'press-declinado-mancuernas': 'Decline_Dumbbell_Bench_Press',
    'press-maquina-pecho': 'Machine_Bench_Press',
    'press-convergente': 'Leverage_Chest_Press',
    'press-smith': 'Smith_Machine_Bench_Press',
    'press-cerrado': 'Close-Grip_Barbell_Bench_Press',
    'press-suelo-mancuernas': 'Dumbbell_Floor_Press',
    'apertura-mancuernas': 'Dumbbell_Flyes',
    'apertura-inclinada': 'Incline_Dumbbell_Flyes',
    'cruce-polea-alta': 'Cable_Crossover',
    'cruce-polea-baja': 'Low_Cable_Crossover',
    'pec-deck': 'Butterfly',
    'flexiones': 'Pushups',
    'fondos-pecho': 'Dips_-_Chest_Version',
    'remo-sentado-polea': 'Seated_Cable_Rows',
    'remo-barra': 'Bent_Over_Barbell_Row',
    'remo-mancuerna': 'One-Arm_Dumbbell_Row',
    'remo-pecho-apoyado': 'Dumbbell_Incline_Row',
    'remo-maquina': 'Leverage_Iso_Row',
    'remo-landmine': 'Bent_Over_Two-Arm_Long_Bar_Row',
    'jalon-pecho': 'Wide-Grip_Lat_Pulldown',
    'jalon-neutro': 'Close-Grip_Front_Lat_Pulldown',
    'jalon-unilateral': 'One_Arm_Lat_Pulldown',
    'pullover-polea': 'Rope_Straight-Arm_Pulldown',
    'dominadas': 'Pullups',
    'dominada-supina': 'Chin-Up',
    'hiperextensiones': 'Hyperextensions_Back_Extensions',
    'encogimientos-mancuernas': 'Dumbbell_Shrug',
    'press-militar-barra': 'Standing_Military_Press',
    'press-hombro-mancuernas': 'Dumbbell_Shoulder_Press',
    'press-hombro-maquina': 'Machine_Shoulder_Military_Press',
    'press-arnold': 'Arnold_Dumbbell_Press',
    'elevacion-lateral-mancuerna': 'Side_Lateral_Raise',
    'elevacion-lateral-polea': 'Cable_Seated_Lateral_Raise',
    'elevacion-frontal': 'Front_Dumbbell_Raise',
    'pajaro-mancuernas': 'Seated_Bent-Over_Rear_Delt_Raise',
    'face-pull': 'Face_Pull',
    'remo-menton': 'Upright_Barbell_Row',
    'curl-barra': 'Barbell_Curl',
    'curl-z': 'EZ-Bar_Curl',
    'curl-mancuernas': 'Dumbbell_Bicep_Curl',
    'curl-martillo': 'Hammer_Curls',
    'curl-predicador': 'Preacher_Curl',
    'curl-polea': 'Standing_Biceps_Cable_Curl',
    'curl-inclinado': 'Incline_Dumbbell_Curl',
    'curl-concentrado': 'Concentration_Curls',
    'extension-triceps-polea': 'Triceps_Pushdown',
    'extension-triceps-cuerda': 'Triceps_Pushdown_-_Rope_Attachment',
    'extension-triceps-sobre-cabeza': 'Triceps_Overhead_Extension_with_Rope',
    'extension-triceps-mancuerna': 'Standing_Dumbbell_Triceps_Extension',
    'press-frances': 'EZ-Bar_Skullcrusher',
    'fondos-triceps': 'Bench_Dips',
    'patada-triceps': 'Tricep_Dumbbell_Kickback',
    'sentadilla-barra': 'Barbell_Squat',
    'sentadilla-frontal': 'Front_Barbell_Squat',
    'sentadilla-goblet': 'Goblet_Squat',
    'sentadilla-smith': 'Smith_Machine_Squat',
    'prensa-piernas': 'Leg_Press',
    'hack-squat': 'Hack_Squat',
    'extension-cuadriceps': 'Leg_Extensions',
    'curl-femoral-sentado': 'Seated_Leg_Curl',
    'curl-femoral-tumbado': 'Lying_Leg_Curls',
    'peso-muerto-convencional': 'Barbell_Deadlift',
    'peso-muerto-rumano': 'Romanian_Deadlift',
    'peso-muerto-mancuernas': 'Stiff-Legged_Dumbbell_Deadlift',
    'zancadas': 'Dumbbell_Lunges',
    'sentadilla-bulgara': 'Split_Squat_with_Dumbbells',
    'step-up': 'Dumbbell_Step_Ups',
    'hip-thrust': 'Barbell_Hip_Thrust',
    'puente-gluteo': 'Butt_Lift_Bridge',
    'abduccion-cadera': 'Thigh_Abductor',
    'aduccion-cadera': 'Thigh_Adductor',
    'patada-gluteo-polea': 'One-Legged_Cable_Kickback',
    'gemelo-de-pie': 'Standing_Calf_Raises',
    'gemelo-sentado': 'Seated_Calf_Raise',
    'plancha': 'Plank',
    'crunch': 'Crunches',
    'crunch-polea': 'Cable_Crunch',
    'elevacion-piernas': 'Flat_Bench_Lying_Leg_Raise',
    'rueda-abdominal': 'Ab_Roller',
    'pallof-press': 'Pallof_Press',
    'cinta-correr': 'Jogging_Treadmill',
    'bicicleta-estatica': 'Bicycling_Stationary',
    'eliptica': 'Elliptical_Trainer',
    'remo-ergometro': 'Rowing_Stationary',
    'cuerda-saltar': 'Rope_Jumping',
  });

  // Sin pareja exacta en el banco: la foto más parecida del banco de fotos (img/bank/, exercise-bank.js).
  const NEAR = Object.freeze({ 'elevacion-lateral-maquina': 'seated-side-lateral-raise', 'prensa-unilateral': 'narrow-stance-leg-press' });
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  /* Fotos de un ejercicio del catálogo: ['img/ex/<id>-0.webp', 'img/ex/<id>-1.webp'] o null. */
  const get = id => (own(SOURCE, id) ? [`img/ex/${id}-0.webp`, `img/ex/${id}-1.webp`]
    : own(NEAR, id) ? [`img/bank/${NEAR[id]}-0.webp`, `img/bank/${NEAR[id]}-1.webp`] : null);
  const ids = () => Object.keys(SOURCE);
  const files = () => ids().flatMap(get);

  return { SOURCE, NEAR, get, ids, files };
});
