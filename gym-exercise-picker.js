/* Selector de ejercicios: tus ejercicios + catálogo local (exercise-catalog.js), sin conexión.
   Entregado por Codex (C9); Claude lo ajustó: tus ejercicios primero, sin duplicados por palabras de relleno. */
'use strict';

(() => {
  const catalog = window.ExerciseCatalog;
  const search = window.ExercisePickerSearch;
  const usage = id => (exHist.get(id) || []).length;

  function rowHTML(row, selected) {
    const info = [row.muscle, row.equipment, row.times ? `${row.times} ${row.times === 1 ? 'vez' : 'veces'}` : ''].filter(Boolean).join(' · ');
    return `<button class="pick-item${selected ? ' on' : ''}" data-pick-id="${esc(row.key)}" aria-pressed="${selected}">
      <span>${esc(row.name)}<small>${esc(info)}</small></span><i>${checkIcon}</i></button>`;
  }

  function listHTML(text, selected) {
    const { personalRows, catalogRows } = search.searchExercises(text, catalog.exercises, G.exercises, usage);
    const key = search.nameKey(text);
    const exact = [...personalRows, ...catalogRows].some(row => search.nameKey(row.name) === key);
    let html = text && !exact ? `<button class="pick-item create" data-pick-create="1">＋ Crear «${esc(text)}»</button>` : '';
    if (personalRows.length) html += `<div class="pick-title">Tus ejercicios</div>${personalRows.map(row => rowHTML(row, selected.includes(row.key))).join('')}`;
    if (catalogRows.length) html += `<div class="pick-title">Más ejercicios</div>${catalogRows.map(row => rowHTML(row, selected.includes(row.key))).join('')}`;
    if (!personalRows.length && !catalogRows.length) html += '<p class="fine center">No hay ninguno con ese nombre. Puedes crearlo con el botón de arriba.</p>';
    return html;
  }

  function catalogExercise(item) {
    const guide = window.GymExerciseGuide?.find(item.name);
    return {
      id: uid(), name: item.name, muscle: item.muscle, rest: null, catalogId: item.id,
      guide: { primary: true, setup: guide?.setup || '', move: guide?.move || '', error: guide?.error || '', equipment: item.equipment, secondaryMuscles: [...item.secondary] },
    };
  }

  // Convierte lo elegido en el id de un ejercicio guardado (crea el ejercicio si hace falta).
  async function storeSelection(key) {
    if (key.startsWith('custom:')) return findOrCreateExercise(key.slice(7).slice(0, 100)).id;
    if (!key.startsWith('catalog:')) return key;
    const item = catalog.exercises.find(ex => ex.id === key.slice(8));
    if (!item) throw new Error('Ese ejercicio ya no está en el catálogo.');
    const own = G.exercises.find(ex => search.nameKey(ex.name) === search.nameKey(item.name));
    if (own) return own.id;
    const exercise = catalogExercise(item);
    await DB.put('exercises', exercise);
    G.exercises.push(exercise);
    gymDerive();
    return exercise.id;
  }

  function pickerSheet(title) {
    genSheet.innerHTML = `<div class="grabber"></div><h2>${esc(title)}</h2>
      <div class="search"><input type="search" id="pk-q" placeholder="Busca: press, espalda, mancuernas…" autocomplete="off"></div>
      <div class="pick-list" id="pk-list"></div><button class="btn btn-primary btn-block" id="pk-ok" disabled>Añadir</button>`;
    return { list: $('#pk-list', genSheet), query: $('#pk-q', genSheet), okButton: $('#pk-ok', genSheet) };
  }

  function pickExercises({ multi = true, title = 'Añadir ejercicios' } = {}) {
    return new Promise(resolve => {
      const selected = [];
      let result = null;
      const { list, query, okButton } = pickerSheet(title);
      okButton.hidden = !multi;
      const draw = () => {
        list.innerHTML = listHTML(query.value.trim(), selected);
        okButton.disabled = !selected.length;
        okButton.textContent = selected.length ? `Añadir (${selected.length})` : 'Añadir';
      };
      const finish = async keys => {
        try { result = []; for (const key of keys) result.push(await storeSelection(key)); closeSheet(); }
        catch (error) { result = null; toast(error.message || 'No se pudo guardar el ejercicio'); }
      };
      query.addEventListener('input', draw);
      list.addEventListener('click', async event => {
        const button = event.target.closest('[data-pick-id], [data-pick-create]');
        if (!button) return;
        const key = button.dataset.pickCreate ? `custom:${query.value.trim()}` : button.dataset.pickId;
        if (!multi) return finish([key]);
        if (button.dataset.pickCreate) { selected.push(`${await storeSelection(key)}`); query.value = ''; }
        else { const i = selected.indexOf(key); if (i >= 0) selected.splice(i, 1); else selected.push(key); }
        draw();
      });
      okButton.onclick = () => { okButton.disabled = true; finish(selected); };
      draw();
      openSheet(genSheet, () => resolve(result));
    });
  }

  window.GymExercisePicker = Object.freeze({ catalogExercise, storeSelection, pickExercises });
})();
