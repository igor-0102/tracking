/* Favoritos, filtros por grupo y edición de las guías propias. */
'use strict';

(() => {
  const filters = window.ExercisePickerFilters;

  function favoriteButton(exercise) {
    const favorite = !!exercise.fav;
    return `<button type="button" class="pick-favorite${favorite ? ' on' : ''}" data-fav-id="${esc(exercise.id)}"
      aria-label="${favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}" aria-pressed="${favorite}">${favorite ? '★' : '☆'}</button>`;
  }

  function muscleFilters(catalog, own, selected) {
    const groups = [...new Set([...catalog, ...own].map(row => row.muscle).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    const button = (value, label) => `<button type="button" class="${selected === value ? 'on' : ''}" data-filter-muscle="${esc(value)}" aria-pressed="${selected === value}">${esc(label)}</button>`;
    return `<div class="pick-muscle-filters" role="group" aria-label="Filtrar por grupo muscular">${button('', 'Todos')}${groups.map(group => button(group, group)).join('')}</div>`;
  }

  function filterResults(personalRows, catalogRows, muscle) {
    const personal = filters.favoritesFirst(filters.byMuscle(personalRows, muscle));
    return { personalRows: personal, catalogRows: filters.byMuscle(catalogRows, muscle) };
  }

  async function toggleFavorite(id) {
    const exercise = G.exercises.find(item => item.id === id);
    if (!exercise) return false;
    if (exercise.fav) delete exercise.fav;
    else exercise.fav = true;
    await DB.put('exercises', exercise);
    return !!exercise.fav;
  }

  function guideEditor(exercise) {
    const guide = exercise.guide || {};
    const muscles = MUSCLES.filter(muscle => muscle !== exercise.muscle);
    const options = MUSCLES.map(muscle => `<option value="${esc(muscle)}"${muscle === exercise.muscle ? ' selected' : ''}>${esc(muscle)}</option>`).join('');
    const secondary = muscles.map(muscle => `<label class="field"><span>${esc(muscle)}</span><input type="checkbox" data-secondary value="${esc(muscle)}"${(guide.secondaryMuscles || []).includes(muscle) ? ' checked' : ''}></label>`).join('');
    return new Promise(resolve => {
      let result = null;
      genSheet.innerHTML = `<div class="grabber"></div><h2>Editar mi guía</h2>
        <label class="field"><span>Músculo principal</span><select id="guide-primary">${options}</select></label>
        <label class="field"><span>Colocación</span><textarea id="guide-setup" rows="2">${esc(guide.setup || '')}</textarea></label>
        <label class="field"><span>Movimiento</span><textarea id="guide-move" rows="2">${esc(guide.move || '')}</textarea></label>
        <label class="field"><span>Error que evitar</span><textarea id="guide-error" rows="2">${esc(guide.error || '')}</textarea></label>
        <label class="field"><span>Material</span><input id="guide-equipment" value="${esc(guide.equipment || '')}" placeholder="Mancuernas, polea…"></label>
        <h3 class="section-title">Músculos secundarios</h3><div class="card form-card">${secondary}</div>
        <label class="field"><span>Notas propias</span><textarea id="guide-notes" rows="2">${esc(guide.notes || '')}</textarea></label>
        <button type="button" class="btn btn-primary btn-block" data-guide-save>Guardar guía</button>
        <button type="button" class="btn btn-ghost btn-block" data-guide-cancel>Cancelar</button>`;
      genSheet.querySelector('[data-guide-cancel]').addEventListener('click', closeSheet);
      genSheet.querySelector('[data-guide-save]').addEventListener('click', () => {
        result = { muscle: genSheet.querySelector('#guide-primary').value, guide: {
          primary: true, setup: genSheet.querySelector('#guide-setup').value.trim(),
          move: genSheet.querySelector('#guide-move').value.trim(), error: genSheet.querySelector('#guide-error').value.trim(),
          equipment: genSheet.querySelector('#guide-equipment').value.trim(), notes: genSheet.querySelector('#guide-notes').value.trim(),
          secondaryMuscles: [...genSheet.querySelectorAll('[data-secondary]:checked')].map(input => input.value),
        } };
        closeSheet();
      });
      openSheet(genSheet, () => resolve(result));
    });
  }

  function refreshGuide(exercise) {
    const card = [...document.querySelectorAll('[data-guide-card]')].find(item => item.dataset.guideCard === exercise.id);
    if (card) card.outerHTML = window.exerciseGuideHTML(exercise, true);
  }

  async function handleGuideAction(event) {
    const button = event.target.closest('[data-guide-edit],[data-ex-favorite]');
    if (!button) return;
    const exercise = G.exercises.find(item => item.id === button.dataset.guideId);
    if (!exercise) return;
    event.preventDefault(); event.stopPropagation();
    if (button.matches('[data-ex-favorite]')) {
      try { const favorite = await toggleFavorite(exercise.id); button.classList.toggle('on', favorite); button.textContent = favorite ? '★ Favorito' : '☆ Favorito'; button.setAttribute('aria-pressed', String(favorite)); }
      catch (_) { toast('No se pudo guardar el favorito'); }
      return;
    }
    const result = await guideEditor(exercise);
    if (!result) return;
    exercise.muscle = result.muscle; exercise.guide = result.guide;
    try { await DB.put('exercises', exercise); gymDerive(); gymRenderAll(); refreshGuide(exercise); }
    catch (_) { toast('No se pudo guardar la guía'); }
  }

  document.addEventListener('click', handleGuideAction);
  window.GymExerciseEnhancements = Object.freeze({ favoriteButton, muscleFilters, filterResults, toggleFavorite });
})();
