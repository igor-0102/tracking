/* Búsqueda pura para el selector de ejercicios (navegador y Node). */
'use strict';

(function exposeExercisePickerSearch(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExercisePickerSearch = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function buildExercisePickerSearch() {
  const normalize = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  // Palabras de relleno que no cambian el ejercicio: «Press de banca con barra» = «Press banca con barra».
  const FILLER = new Set(['de', 'del', 'con', 'en', 'la', 'el', 'al', 'a', 'y', 'los', 'las', 'para']);
  const nameKey = value => normalize(value).split(' ').filter(word => !FILLER.has(word)).join(' ');

  function matches(query, fields) {
    const terms = normalize(query).split(' ').filter(Boolean);
    const text = normalize(fields.filter(Boolean).join(' '));
    return terms.every(term => text.includes(term));
  }

  // Tus ejercicios primero (los más usados arriba) y después los del catálogo que aún no tienes.
  function searchExercises(query, catalogItems = [], userExercises = [], usage = () => 0) {
    const catalogByKey = new Map(catalogItems.map(item => [nameKey(item.name), item]));
    const ownKeys = new Set(userExercises.map(exercise => nameKey(exercise.name)));
    const personalRows = userExercises.map(exercise => {
      const item = catalogByKey.get(nameKey(exercise.name));
      const fields = [exercise.name, exercise.muscle, exercise.guide?.equipment, item?.equipment, ...(item?.aliases || [])];
      return { exercise, item, fields, times: usage(exercise.id) || 0 };
    }).filter(row => matches(query, row.fields))
      .sort((a, b) => b.times - a.times || a.exercise.name.localeCompare(b.exercise.name, 'es'))
      .map(({ exercise, item, times }) => ({
        key: exercise.id, name: exercise.name, muscle: exercise.muscle || item?.muscle || 'Otro',
        equipment: exercise.guide?.equipment || item?.equipment || '', item: null, exercise, times,
      }));
    const catalogRows = catalogItems
      .filter(item => !ownKeys.has(nameKey(item.name)) && matches(query, [item.name, item.muscle, item.equipment, ...(item.aliases || [])]))
      .map(item => ({ key: `catalog:${item.id}`, name: item.name, muscle: item.muscle, equipment: item.equipment, item, exercise: null, times: 0 }));
    return { personalRows, catalogRows };
  }

  return Object.freeze({ normalize, nameKey, matches, searchExercises });
});
