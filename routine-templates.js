/* Tracking · rutinas de ejemplo para quien empieza (C34). Solo datos y cálculos puros.
   Cada ejercicio es [id del catálogo, series, repeticiones, descanso en segundos]. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RoutineTemplates = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const R = (name, exercises) => ({ name, exercises });
  const TEMPLATES = [
    { id: 'cuerpo-completo-3', name: 'Cuerpo completo · 3 días', days: 3, level: 'Principiante',
      who: 'Si empiezas en el gimnasio. Alterna A y B: lunes A, miércoles B, viernes A, y la semana siguiente al revés.',
      routines: [
        R('Cuerpo completo A', [['sentadilla-barra', 3, 8, 120], ['press-banca-barra', 3, 8, 120], ['remo-barra', 3, 8, 90], ['press-hombro-mancuernas', 2, 10, 90], ['curl-mancuernas', 2, 12, 60], ['elevacion-piernas', 3, 12, 60]]),
        R('Cuerpo completo B', [['peso-muerto-rumano', 3, 8, 120], ['press-inclinado-mancuernas', 3, 10, 90], ['jalon-pecho', 3, 10, 90], ['zancadas', 2, 10, 90], ['extension-triceps-polea', 2, 12, 60], ['crunch', 3, 15, 60]]),
      ] },
    { id: 'torso-pierna-4', name: 'Torso / Pierna · 4 días', days: 4, level: 'Intermedio',
      who: 'Si ya llevas unos meses y puedes ir 4 días. Orden: Torso A, Pierna A, descanso, Torso B, Pierna B.',
      routines: [
        R('Torso A', [['press-banca-barra', 4, 6, 150], ['remo-barra', 4, 8, 120], ['press-hombro-mancuernas', 3, 10, 90], ['jalon-pecho', 3, 10, 90], ['curl-barra', 2, 10, 60], ['extension-triceps-cuerda', 2, 12, 60]]),
        R('Pierna A', [['sentadilla-barra', 4, 6, 150], ['peso-muerto-rumano', 3, 8, 120], ['prensa-piernas', 3, 10, 90], ['curl-femoral-tumbado', 3, 12, 60], ['gemelo-de-pie', 3, 12, 60]]),
        R('Torso B', [['press-inclinado-mancuernas', 4, 8, 120], ['remo-sentado-polea', 4, 10, 90], ['press-militar-barra', 3, 8, 120], ['dominadas', 3, 8, 120], ['elevacion-lateral-mancuerna', 3, 15, 60], ['curl-martillo', 2, 12, 60]]),
        R('Pierna B', [['peso-muerto-convencional', 3, 5, 180], ['sentadilla-bulgara', 3, 10, 90], ['hip-thrust', 3, 10, 90], ['extension-cuadriceps', 3, 12, 60], ['crunch-polea', 3, 12, 60]]),
      ] },
    { id: 'empuje-tiron-pierna', name: 'Empuje / Tirón / Pierna', days: 3, level: 'Intermedio',
      who: 'Cada día trabaja un tipo de movimiento. Con 3 días a la semana, o 6 repitiendo el ciclo si tienes experiencia.',
      routines: [
        R('Empuje', [['press-banca-barra', 4, 8, 120], ['press-hombro-mancuernas', 3, 10, 90], ['press-inclinado-mancuernas', 3, 10, 90], ['elevacion-lateral-mancuerna', 3, 15, 60], ['extension-triceps-cuerda', 3, 12, 60]]),
        R('Tirón', [['dominadas', 3, 8, 120], ['remo-barra', 4, 8, 120], ['remo-sentado-polea', 3, 10, 90], ['face-pull', 3, 15, 60], ['curl-barra', 3, 10, 60]]),
        R('Pierna', [['sentadilla-barra', 4, 8, 150], ['peso-muerto-rumano', 3, 10, 120], ['prensa-piernas', 3, 12, 90], ['curl-femoral-sentado', 3, 12, 60], ['gemelo-de-pie', 4, 12, 60]]),
      ] },
    { id: 'casa-sin-material', name: 'En casa sin material', days: 3, level: 'Principiante',
      who: 'Sin pesas ni máquinas: solo tu cuerpo, una silla firme y un escalón. Alterna A y B.',
      routines: [
        R('En casa A', [['flexiones', 3, 10, 60], ['step-up', 3, 12, 60], ['puente-gluteo', 3, 15, 60], ['fondos-triceps', 3, 10, 60], ['crunch', 3, 15, 45]]),
        R('En casa B', [['zancadas', 3, 12, 60], ['flexiones', 3, 12, 60], ['puente-gluteo', 3, 20, 60], ['elevacion-piernas', 3, 12, 45], ['crunch', 3, 20, 45]]),
      ] },
    { id: 'mancuernas-casa', name: 'Mancuernas en casa', days: 3, level: 'Principiante',
      who: 'Con un par de mancuernas (mejor si se puede cambiar el peso). Alterna A y B.',
      routines: [
        R('Mancuernas A', [['sentadilla-goblet', 3, 12, 90], ['press-suelo-mancuernas', 3, 10, 90], ['remo-mancuerna', 3, 10, 60], ['press-hombro-mancuernas', 3, 10, 60], ['curl-mancuernas', 2, 12, 60]]),
        R('Mancuernas B', [['peso-muerto-mancuernas', 3, 10, 90], ['sentadilla-bulgara', 3, 10, 60], ['press-banca-mancuernas', 3, 10, 90], ['elevacion-lateral-mancuerna', 3, 15, 45], ['extension-triceps-mancuerna', 2, 12, 60]]),
      ] },
    { id: 'principiante-maquinas', name: 'Principiante con máquinas', days: 3, level: 'Principiante',
      who: 'Las máquinas guían el movimiento: ideal para aprender sin miedo. Alterna A y B.',
      routines: [
        R('Máquinas A', [['prensa-piernas', 3, 12, 90], ['press-maquina-pecho', 3, 12, 90], ['jalon-pecho', 3, 12, 90], ['curl-femoral-sentado', 3, 12, 60], ['press-hombro-maquina', 2, 12, 60], ['crunch-polea', 3, 15, 45]]),
        R('Máquinas B', [['extension-cuadriceps', 3, 12, 60], ['remo-maquina', 3, 12, 90], ['pec-deck', 3, 12, 60], ['abduccion-cadera', 3, 15, 60], ['curl-polea', 2, 12, 60], ['extension-triceps-polea', 2, 12, 60]]),
      ] },
  ];

  /* Grupos musculares que trabaja una plantilla: principales y secundarios (sin repetir). */
  function muscles(template, catalog) {
    const primary = new Set(), secondary = new Set();
    for (const r of template.routines) for (const [id] of r.exercises) {
      const ex = catalog.find(c => c.id === id);
      if (!ex) continue;
      primary.add(ex.muscle);
      ex.secondary.forEach(m => secondary.add(m));
    }
    primary.forEach(m => secondary.delete(m));
    return { primary: [...primary], secondary: [...secondary] };
  }

  /* Rutina en el formato de la app a partir de una rutina de plantilla y un mapa catálogo → id propio. */
  function toRoutine(r, idFor, makeId, order) {
    return { id: makeId(), name: r.name, order, exercises: r.exercises.map(([cid, sets, reps, rest]) => ({
      exId: idFor(cid), rest, sets: Array.from({ length: sets }, () => ({ type: 'normal', kg: null, reps })) })) };
  }

  return { TEMPLATES, muscles, toRoutine };
});
