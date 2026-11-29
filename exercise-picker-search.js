/* Búsqueda pura para el selector de ejercicios. */
'use strict';

(function exposeExercisePickerSearch(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExercisePickerSearch = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function buildExercisePickerSearch() {
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  function matches(query, fields) {
    const terms = normalize(query).split(' ').filter(Boolean);
    const text = normalize(fields.join(' '));
    return terms.every(term => text.includes(term));
  }

  function searchExercises(query, catalogItems = [], userExercises = []) {
    const personalByName = new Map(userExercises.map(exercise => [normalize(exercise.name), exercise]));
    const catalogNames = new Set(catalogItems.map(item => normalize(item.name)));
    const catalogRows = catalogItems.filter(item => matches(query, [item.name, item.muscle, item.equipment, ...(item.aliases || [])])).map(item => {
      const personal = personalByName.get(normalize(item.name));
      return { key: personal?.id || `catalog:${item.id}`, name: personal?.name || item.name, muscle: personal?.muscle || item.muscle, equipment: personal?.guide?.equipment || item.equipment, item: personal ? null : item, exercise: personal || null };
    });
    const personalRows = userExercises.filter(exercise => !catalogNames.has(normalize(exercise.name)) && matches(query, [exercise.name, exercise.muscle, exercise.guide?.equipment])).map(exercise => ({
      key: exercise.id, name: exercise.name, muscle: exercise.muscle || 'Otro', equipment: exercise.guide?.equipment || 'Propio', item: null, exercise,
    }));
    return { catalogRows, personalRows };
  }

  return Object.freeze({ normalize, matches, searchExercises });
});
