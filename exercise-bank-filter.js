/* Tracking · C42 · filtros del banco de fotos: material y grupo muscular, combinables con el texto. Lógica pura con tests.
   items: filas de ExerciseBank ({id, name, equipment, muscle}); ids: resultado del buscador por texto (o null sin texto). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseBankFilter = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const EQUIP = ['Barra', 'Mancuernas', 'Polea', 'Máquina', 'Peso corporal', 'Kettlebell', 'Banda'];
  const MUSCLES = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Piernas', 'Glúteos', 'Core', 'Cardio'];
  // «Barra» incluye la barra Z.
  const equipOk = (it, equip) => !equip || it.equipment === equip || (equip === 'Barra' && it.equipment === 'Barra Z');

  /* Ids que pasan los filtros, en el orden del buscador (o por nombre si no hay texto). */
  function filter(items, { ids = null, equip = '', muscle = '' } = {}, limit = 60) {
    const byId = new Map((items || []).map(it => [it.id, it]));
    const base = ids ? ids.map(id => byId.get(id)).filter(Boolean) : [...(items || [])].sort((a, b) => a.name.localeCompare(b.name));
    return base.filter(it => equipOk(it, equip) && (!muscle || it.muscle === muscle)).slice(0, limit).map(it => it.id);
  }

  /* Grupo para empezar cuando no hay texto: el del ejercicio si es uno válido. */
  const startMuscle = m => (MUSCLES.includes(m) ? m : '');

  return { EQUIP, MUSCLES, filter, startMuscle };
});
