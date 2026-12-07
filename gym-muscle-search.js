/* Buscador de ejercicios por zonas del mapa y texto. */
'use strict';

(() => {
  const root = document.querySelector('#gym-muscle-search');
  const selected = new Set();
  let side = 'front';
  const catalog = window.ExerciseCatalog;

  function renderShell() {
    root.innerHTML = `<div class="search"><input id="muscle-search-query" type="search" placeholder="Busca ejercicio o material" autocomplete="off"></div>
      <p class="fine center">Elige una o varias zonas en el dibujo.</p>
      <div class="seg seg-small muscle-side-seg"><button data-muscle-side="front" class="on">Frente</button><button data-muscle-side="back">Espalda</button></div>
      <div class="muscle-map-pair"><div class="muscle-map-pane" data-muscle-map="front"></div><div class="muscle-map-pane" data-muscle-map="back"></div></div>
      <p class="fine muscle-selected" id="muscle-selected"></p><div id="muscle-search-results"></div>`;
    drawMaps(); renderResults();
  }

  function drawMaps() {
    root.querySelectorAll('[data-muscle-map]').forEach(pane => {
      const view = pane.dataset.muscleMap;
      pane.classList.toggle('active', view === side);
      pane.innerHTML = BodyMap.svg(view, { primary: [...selected], tappable: true, label: view === 'front' ? 'Frente' : 'Espalda' });
    });
    root.querySelectorAll('[data-muscle-side]').forEach(button => button.classList.toggle('on', button.dataset.muscleSide === side));
    root.querySelector('#muscle-selected').innerHTML = selected.size
      ? `<div class="chips muscle-chips">${[...selected].map(region => `<button class="chip chip-s" data-chip-region="${region}" aria-label="Quitar ${esc(BodyMap.REGIONS[region])}">${esc(BodyMap.REGIONS[region])} ✕</button>`).join('')}${selected.size > 1 ? '<button class="link" data-chip-clear>Borrar todo</button>' : ''}</div>`
      : '';   // v3.12.0: sin zonas no se repite el aviso (debajo ya dice «Toca una zona muscular…», centrado)
  }

  function exerciseRows(query) {
    const usage = id => (exHist.get(id) || []).length;
    const found = ExercisePickerSearch.searchExercises(query, catalog.exercises, G.exercises, usage);
    const personal = found.personalRows.map(row => ({ ...row, kind: ExerciseRegions.classify(ExerciseRegions.userRegions(row.exercise), selected) }));
    const available = found.catalogRows.map(row => ({ ...row, kind: ExerciseRegions.classify(ExerciseRegions.catalogRegions(row.item), selected) }));
    return [...personal, ...available].filter(row => row.kind);
  }

  function rowHTML(row) {
    const own = row.exercise ? `<small>${row.times ? `Lo has hecho ${row.times} ${row.times === 1 ? 'vez' : 'veces'}` : 'En tus ejercicios'}</small>` : '';
    const attrs = row.exercise ? `data-own-id="${esc(row.exercise.id)}"` : `data-catalog-id="${esc(row.item.id)}"`;
    return `<button class="muscle-exercise-row has-thumb" ${attrs}>${window.ExerciseThumb?.forRow(row) || ''}<span><b>${esc(row.name)}</b><small>Material: ${esc(row.equipment || 'No indicado')}</small>${own}</span></button>`;
  }

  function resultsHTML(rows, kind, title) {
    const list = rows.filter(row => row.kind === kind);
    return list.length ? `<h3 class="section-title">${title}</h3><div class="card list-wrap">${list.map(rowHTML).join('')}</div>` : '';
  }

  function renderResults() {
    const box = root.querySelector('#muscle-search-results');
    if (!selected.size) { box.innerHTML = '<p class="fine center">Toca una zona muscular para buscar ejercicios.</p>'; return; }
    const rows = exerciseRows(root.querySelector('#muscle-search-query').value.trim());
    const html = resultsHTML(rows, 'primary', 'La trabajan como músculo principal')
      + resultsHTML(rows, 'secondary', 'También la trabajan');
    box.innerHTML = html || '<p class="fine center">No hay ejercicios que coincidan. Prueba con otras zonas o palabras.</p>';
  }

  function toggleRegion(region) {
    if (!Object.hasOwn(BodyMap.REGIONS, region)) return;
    selected.has(region) ? selected.delete(region) : selected.add(region);
    drawMaps(); renderResults();
    window.MusclePop?.pop(root, region);
  }

  function showCatalog(item) {
    const exercise = GymExercisePicker.catalogExercise(item);
    genSheet.innerHTML = `<div class="grabber"></div><h2>${esc(item.name)}</h2>${window.ExerciseThumb?.bigHTML(item.id) || ''}<p class="fine">Material: ${esc(item.equipment)}</p>
      ${exerciseGuideHTML(exercise)}<button class="btn btn-primary btn-block" id="muscle-add-catalog">Añadir a mis ejercicios</button>`;
    openSheet(genSheet);
    genSheet.querySelector('#muscle-add-catalog').addEventListener('click', async event => {
      event.currentTarget.disabled = true;
      try {
        const id = await GymExercisePicker.storeSelection(`catalog:${item.id}`);
        renderExList(); renderResults();
        closeSheet();
        setTimeout(() => openExercise(id), 280);
      }
      catch (error) { event.currentTarget.disabled = false; toast(error.message || 'No se pudo añadir el ejercicio'); }
    });
  }

  root.addEventListener('input', event => { if (event.target.id === 'muscle-search-query') renderResults(); });
  root.addEventListener('click', event => {
    const sideButton = event.target.closest('[data-muscle-side]');
    if (sideButton) { side = sideButton.dataset.muscleSide; drawMaps(); return; }
    const zone = event.target.closest('[data-region]');
    if (zone) { toggleRegion(zone.dataset.region); return; }
    const chip = event.target.closest('[data-chip-region]');
    if (chip) { toggleRegion(chip.dataset.chipRegion); return; }
    if (event.target.closest('[data-chip-clear]')) { selected.clear(); drawMaps(); renderResults(); return; }
    const own = event.target.closest('[data-own-id]');
    if (own) { openExercise(own.dataset.ownId); return; }
    const item = catalog.exercises.find(exercise => exercise.id === event.target.closest('[data-catalog-id]')?.dataset.catalogId);
    if (item) showCatalog(item);
  });
  root.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-region]')) {
      event.preventDefault(); toggleRegion(event.target.dataset.region);
    }
  });
  root.closest('#tab-entreno').querySelector('[data-view="buscar"]').addEventListener('click', renderResults);
  window.GymMuscleSearch = Object.freeze({ render: renderShell });
  renderShell();
})();
