/* Selector local integrado con el catálogo y los ejercicios propios. */
'use strict';

(() => {
  const catalog = ExerciseCatalog;
  const search = window.ExercisePickerSearch;
  const normalize = search.normalize;
  const escape = value => esc(String(value || ''));
  const usage = id => (exHist.get(id) || []).length;

  function pickerItems(query) {
    const result = search.searchExercises(query, catalog.exercises, G.exercises);
    const enrich = row => ({ ...row, times: usage(row.exercise?.id || row.key) });
    return { catalogRows: result.catalogRows.map(enrich), personalRows: result.personalRows.map(enrich) };
  }

  function rowHTML(row, selected) {
    return `<button class="pick-item${selected ? ' on' : ''}" data-pick-id="${escape(row.key)}" aria-pressed="${selected}">
      <span>${escape(row.name)}<small>${escape(row.muscle)} · ${escape(row.equipment)}${row.times ? ` · ${row.times} sesiones` : ''}</small></span><i>${checkIcon}</i></button>`;
  }

  function drawPicker(list, query, selected, okButton, multi) {
    const { catalogRows, personalRows } = pickerItems(query.value.trim());
    const exact = [...catalogRows, ...personalRows].some(item => normalize(item.name) === normalize(query.value));
    let html = `<div class="pick-section"><b>Catálogo local (${catalogRows.length})</b>${catalogRows.map(item => rowHTML(item, selected.includes(item.key))).join('')}</div>`;
    if (personalRows.length) html += `<div class="pick-section"><b>Tus ejercicios (${personalRows.length})</b>${personalRows.map(item => rowHTML(item, selected.includes(item.key))).join('')}</div>`;
    if (query.value.trim() && !exact) html += `<button class="pick-item create" data-pick-create="true">＋ Crear «${escape(query.value.trim())}»</button>`;
    if (!catalogRows.length && !personalRows.length) html += `<p class="fine center">${query.value.trim() ? 'No hay coincidencias. Puedes crear este ejercicio.' : 'El catálogo no se ha podido cargar.'}</p>`;
    list.innerHTML = html;
    okButton.disabled = !selected.length;
    okButton.hidden = !multi;
    okButton.textContent = selected.length ? `Añadir (${selected.length})` : 'Añadir';
  }

  function catalogExercise(item) {
    const guide = window.GymExerciseGuide?.find(item.name);
    return {
      id: uid(), name: item.name, muscle: item.muscle, rest: null, catalogId: item.id,
      guide: { primary: true, setup: guide?.setup || '', move: guide?.move || '', error: guide?.error || '', equipment: item.equipment, secondaryMuscles: [...item.secondary] },
    };
  }

  async function storeSelection(key) {
    if (!String(key).startsWith('catalog:')) return key;
    const item = catalog.exercises.find(ex => ex.id === String(key).slice(8));
    if (!item) throw new Error('El ejercicio ya no está disponible en el catálogo.');
    const duplicate = G.exercises.find(ex => normalize(ex.name) === normalize(item.name));
    if (duplicate) return duplicate.id;
    const exercise = catalogExercise(item);
    await DB.put('exercises', exercise);
    G.exercises.push(exercise);
    gymDerive();
    return exercise.id;
  }

  async function createCustomExercise(name) {
    const clean = String(name || '').trim().slice(0, 100);
    if (!clean) return null;
    const found = G.exercises.find(ex => normalize(ex.name) === normalize(clean));
    if (found) return found.id;
    const exercise = { id: uid(), name: clean, muscle: guessMuscle(clean), rest: null };
    await DB.put('exercises', exercise);
    G.exercises.push(exercise);
    gymDerive();
    return exercise.id;
  }

  function pickExercises({ multi = true, title = 'Añadir ejercicios' } = {}) {
    return new Promise(resolve => {
      const selected = [];
      let result = null;
      genSheet.innerHTML = `<div class="grabber"></div><h2>${escape(title)}</h2>
        <p class="fine">Busca por ejercicio, grupo muscular o material. Este catálogo funciona sin conexión.</p>
        <div class="search"><input type="search" id="pk-q" placeholder="Ej.: press, espalda o mancuernas" autocomplete="off"></div>
        <div class="pick-list" id="pk-list"></div><button class="btn btn-primary btn-block" id="pk-ok" disabled>Añadir</button>`;
      const list = $('#pk-list', genSheet), query = $('#pk-q', genSheet), okButton = $('#pk-ok', genSheet);
      const draw = () => drawPicker(list, query, selected, okButton, multi);
      query.addEventListener('input', draw);
      list.addEventListener('click', async event => {
        const button = event.target.closest('[data-pick-id], [data-pick-create]');
        if (!button) return;
        try {
          const key = button.dataset.pickCreate ? `custom:${query.value.trim()}` : button.dataset.pickId;
          if (!multi) {
            const id = key.startsWith('custom:') ? await createCustomExercise(key.slice(7)) : await storeSelection(key);
            if (id) { result = [id]; closeSheet(); }
            return;
          }
          const index = selected.indexOf(key);
          if (index >= 0) selected.splice(index, 1); else selected.push(key);
          draw();
        } catch (error) { toast(error.message || 'No se pudo guardar el ejercicio.'); }
      });
      okButton.onclick = async () => {
        okButton.disabled = true;
        try {
          result = [];
          for (const key of selected) result.push(key.startsWith('custom:') ? await createCustomExercise(key.slice(7)) : await storeSelection(key));
          closeSheet();
        } catch (error) { result = null; toast(error.message || 'No se pudieron guardar los ejercicios.'); draw(); }
      };
      draw();
      openSheet(genSheet, () => resolve(result));
    });
  }

  window.GymExercisePicker = Object.freeze({ pickerItems, catalogExercise, storeSelection, pickExercises });
})();

pickExercises = window.GymExercisePicker.pickExercises;
