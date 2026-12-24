/* Tracking · C10e/f · qué se ve en la pantalla del entreno. Lógica pura con tests.
   - Notas (C10e): ocultar una nota ya no borra su texto; solo se esconde (ex.showNotes = false).
   - Pantalla (C10f): columna «Última vez», sugerencias («Prueba 50 × 11») y notas; encendidas por defecto. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WorkoutView = factory();
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const KEYS = Object.freeze({ previous: 'wkShowPrev', suggestions: 'wkShowSug', notes: 'wkShowNotes' });

  /* Ajustes guardados → { previous, suggestions, notes } (true salvo que se haya apagado). */
  function prefs(settings) {
    const s = settings || {};
    return { previous: s[KEYS.previous] !== false, suggestions: s[KEYS.suggestions] !== false, notes: s[KEYS.notes] !== false };
  }

  /* La nota se ve si se pidió con «Añadir nota» o si tiene texto y no se ha ocultado. */
  function noteVisible(ex) {
    if (!ex) return false;
    if (ex.showNotes === false) return false;
    return ex.showNotes === true || !!(ex.notes && String(ex.notes).trim());
  }

  /* Texto del menú ⋯ y nuevo estado al tocarlo. El texto de la nota nunca se borra. */
  function noteMenuLabel(ex) {
    if (noteVisible(ex)) return 'Ocultar nota';
    return ex && ex.notes && String(ex.notes).trim() ? 'Ver nota' : 'Añadir nota';
  }
  function toggleNote(ex) {
    ex.showNotes = !noteVisible(ex);
    return ex.showNotes;
  }

  /* Clases para la página del entreno según los ajustes. */
  function pageClasses(settings) {
    const p = prefs(settings);
    return [!p.previous && 'wk-no-prev', !p.suggestions && 'wk-no-sug', !p.notes && 'wk-no-notes'].filter(Boolean);
  }

  return { KEYS, prefs, noteVisible, noteMenuLabel, toggleNote, pageClasses };
});
