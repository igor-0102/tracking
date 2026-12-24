/* Buscador de ejercicios por zonas del mapa y texto. v3.17.0: es una página que se abre desde Entreno → Ejercicios
   (antes era una quinta pestaña). */
'use strict';

(() => {
  const selected = new Set(), catalog = window.ExerciseCatalog;
  let root = null, side = 'front';                 // root: el contenido de la página, mientras está abierta

  const shellHTML = () => `<div class="search"><input id="muscle-search-query" type="search" placeholder="Busca ejercicio o material" autocomplete="off"></div>
      <div class="seg seg-small muscle-side-seg"><button data-muscle-side="front" class="on">Frente</button><button data-muscle-side="back">Espalda</button></div>
      <div class="muscle-map-pair"><div class="muscle-map-pane" data-muscle-map="front"></div><div class="muscle-map-pane" data-muscle-map="back"></div></div>
      <p class="fine muscle-selected" id="muscle-selected"></p><div id="muscle-search-results"></div>`;
  const entryHTML = () => `<div class="card list-wrap muscle-entry">${Nav.row('data-muscle-open', 'Buscar por músculo', 'Toca el músculo en el dibujo')}</div>`;

  function drawMaps() {
    root.querySelectorAll('[data-muscle-map]').forEach(pane => {
      const view = pane.dataset.muscleMap;
      pane.classList.toggle('active', view === side);
      pane.innerHTML = BodyMap.svg(view, { primary: [...selected], tappable: true, label: view === 'front' ? 'Frente' : 'Espalda' });
    });
    root.querySelectorAll('[data-muscle-side]').forEach(button => button.classList.toggle('on', button.dataset.muscleSide === side));
    root.querySelector('#muscle-selected').innerHTML = selected.size
      ? `<div class="chips muscle-chips">${[...selected].map(region => `<button class="chip chip-s" data-chip-region="${region}" aria-label="Quitar ${esc(BodyMap.REGIONS[region])}">${esc(BodyMap.REGIONS[region])} ✕</button>`).join('')}${selected.size > 1 ? '<button class="link" data-chip-clear>Borrar todo</button>' : ''}</div>`
      : '';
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
    if (!selected.size) { box.innerHTML = '<p class="fine center">Toca una o varias zonas del dibujo.</p>'; return; }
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
        renderExList(); if (root) renderResults();
        closeSheet();
        setTimeout(() => openExercise(id), 280);
      }
      catch (error) { event.currentTarget.disabled = false; toast(error.message || 'No se pudo añadir el ejercicio'); }
    });
  }

  function onClick(event) {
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
  }
  // regions: zonas ya elegidas (desde «Tus músculos»).
  function open(regions) {
    const pg = Nav.page({ title: 'Buscar por músculo', body: shellHTML }), front = BodyMap.SHAPES.front.map(([region]) => region);
    selected.clear();
    for (const region of Array.isArray(regions) ? regions : []) selected.add(region);
    side = selected.size && ![...selected].some(region => front.includes(region)) ? 'back' : 'front';
    root = pg.body;
    pg.onClose = () => { root = null; };
    root.addEventListener('input', event => { if (event.target.id === 'muscle-search-query') renderResults(); });
    root.addEventListener('click', onClick);
    root.addEventListener('keydown', event => {
      if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[data-region]')) {
        event.preventDefault(); toggleRegion(event.target.dataset.region);
      }
    });
    drawMaps(); renderResults();
  }

  document.addEventListener('click', event => { if (event.target.closest('[data-muscle-open]')) open(); });
  window.GymMuscleSearch = Object.freeze({ open, entryHTML });
})();
