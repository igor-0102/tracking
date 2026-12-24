/* Tracking · ficha de ejercicio con pestañas «Guía · Historial · Gráfico · Récords» e imagen arriba (C27 y C26b).
   No pinta nada nuevo: ordena en pestañas lo que ya pinta openExercise (guía, análisis, gráfico, récords, historial).
   La imagen propia se guarda en una base aparte «tracking-ex-images» (no va en la copia de seguridad). */
'use strict';

window.ExerciseTabs = (() => {
  const TABS = [['guia', 'Guía'], ['historial', 'Historial'], ['grafico', 'Gráfico'], ['records', 'Récords']];
  const COLORS = { Pecho: '#e4483f', Espalda: '#3b82f6', Hombros: '#f4a23b', 'Bíceps': '#a855f7', 'Tríceps': '#ec4899', Piernas: '#22c55e', 'Glúteos': '#14b8a6', Core: '#eab308', Cardio: '#06b6d4', Otro: '#8b93a7' };
  const chosen = new WeakMap();        // pestaña elegida por página (se mantiene al redibujar)
  const urls = new WeakMap();

  /* ---------- Base de imágenes propias ---------- */
  let opening = null;
  function db() {
    if (!opening) opening = new Promise((ok, ko) => {
      const r = indexedDB.open('tracking-ex-images', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('images', { keyPath: 'id' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => { opening = null; ko(r.error); };
    });
    return opening;
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((ok, ko) => { const t = d.transaction('images', mode), q = fn(t.objectStore('images')); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); });
  }
  const getImage = id => tx('readonly', s => s.get(id)).then(r => (r ? r.blob : null));

  // Reduce la foto a 600 px de lado mayor (JPEG).
  async function shrink(file) {
    const img = await createImageBitmap(file);
    try {
      const k = Math.min(1, 600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('No se pudo reducir la foto'))), 'image/jpeg', 0.85));
    } finally { img.close(); }
  }

  /* ---------- Pestañas ---------- */
  function sectionOf(el) {
    if (el.matches('.exercise-guide')) return 'guia';
    if (el.matches('.chart-card, .exercise-analysis')) return 'grafico';
    if (el.matches('.stats')) return 'records';
    return 'historial';
  }
  function headHTML(ex) {
    const color = COLORS[ex.muscle] || COLORS.Otro, initial = esc((ex.name || '?').trim().charAt(0).toUpperCase());
    const big = window.ExerciseThumb?.bigFor(ex.id) || '';
    return `<div class="ex-hero"><button class="ex-img${big ? ' has-cat' : ''}" data-exi="menu" aria-label="Imagen del ejercicio" style="--mc:${color}">${big || `<span>${initial}</span>`}</button>
      <div class="seg seg-small seg-block ex-tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" data-ext="${k}">${l}</button>`).join('')}</div></div>`;
  }
  function show(pg) {
    const tab = chosen.get(pg) || 'guia', body = pg.el.querySelector('.page-body');
    body.querySelectorAll('[data-ext]').forEach(b => { b.classList.toggle('on', b.dataset.ext === tab); b.setAttribute('aria-selected', b.dataset.ext === tab); });
    [...body.children].forEach(el => { if (el.dataset.exSec) el.hidden = el.dataset.exSec !== tab; });
  }
  async function paintImage(pg, id) {
    const btn = pg.el.querySelector('.ex-img');
    const blob = await getImage(id).catch(error => { console.warn('Imagen del ejercicio:', error); return null; });
    if (!btn || !blob) return;
    if (urls.get(pg)) URL.revokeObjectURL(urls.get(pg));
    const url = URL.createObjectURL(blob); urls.set(pg, url);
    btn.innerHTML = `<img src="${url}" alt="">`;
    btn.dataset.has = '1';
  }

  // Lo llama openExercise después de pintar (una línea en gym.js).
  function apply(pg, id) {
    const ex = exById.get(id), body = pg.el.querySelector('.page-body');
    if (!ex || !body) return;
    [...body.children].forEach(el => { el.dataset.exSec = sectionOf(el); });
    window.ExerciseInsights?.extend(body, id);
    body.insertAdjacentHTML('afterbegin', headHTML(ex));
    if (!chosen.has(pg)) chosen.set(pg, (exHist.get(id) || []).length ? 'historial' : 'guia');
    show(pg);
    paintImage(pg, id);
    if (!pg.exTabsBound) { pg.exTabsBound = true; pg.el.addEventListener('click', e => onClick(e, pg, id)); }
    const prev = pg.onClose;
    if (!pg.exTabsClose) { pg.exTabsClose = true; pg.onClose = () => { if (urls.get(pg)) URL.revokeObjectURL(urls.get(pg)); prev && prev(); }; }
  }

  async function imageMenu(pg, id) {
    const has = !!pg.el.querySelector('.ex-img[data-has]'), cat = !!pg.el.querySelector('.ex-img.has-cat');
    const v = await actionSheet('Imagen del ejercicio', [
      ...(has || cat ? [{ label: 'Ver en grande', value: 'big' }] : []),
      { label: has ? 'Cambiar imagen' : 'Poner una imagen', sub: 'De la galería o con la cámara', value: 'pick' },
      { label: 'Elegir del banco de fotos', sub: 'Más de 600 ejercicios con foto', value: 'bank' },
      ...(has ? [{ label: 'Volver a la imagen original', value: 'del', danger: true }] : []),
    ]);
    if (v === 'pick') return pickImage(pg, id);
    if (v === 'bank') return window.ExerciseBankPicker?.open(id, () => repaintCatalog(pg, id));
    if (v === 'big') return has ? openBig(urls.get(pg)) : openBig(null, window.ExerciseThumb.bigFor(id));
    if (v === 'del') return removeImage(pg, id);
  }
  function repaintCatalog(pg, id) {
    const btn = pg.el.querySelector('.ex-img'), big = window.ExerciseThumb?.bigFor(id);
    if (!btn || btn.dataset.has || !big) return;
    btn.classList.add('has-cat');
    btn.innerHTML = big;
  }
  async function removeImage(pg, id) {
    await tx('readwrite', s => s.delete(id));
    const btn = pg.el.querySelector('.ex-img'), ex = exById.get(id);
    if (urls.get(pg)) { URL.revokeObjectURL(urls.get(pg)); urls.delete(pg); }
    btn.removeAttribute('data-has');
    btn.innerHTML = window.ExerciseThumb?.bigFor(id) || `<span>${esc((ex.name || '?').trim().charAt(0).toUpperCase())}</span>`;
    toast('Imagen quitada');
  }
  function pickImage(pg, id) {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
    input.addEventListener('change', async () => {
      const f = input.files[0];
      if (!f) return;
      try {
        const blob = await shrink(f);
        await tx('readwrite', s => s.put({ id, blob }));
        await paintImage(pg, id);
        toast('Imagen guardada en este móvil (no va en la copia de seguridad)');
      } catch (error) { toast(error.message || 'No se pudo guardar la imagen'); }
    });
    input.click();
  }
  function openBig(url, html = '') {
    if (!url && !html) return;
    const page = openPage('fs-page');
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-big-back aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Imagen</b></div><span></span></div><div class="page-body">${url ? `<img class="photo-detail-image" src="${url}" alt="">` : `<div class="ex-big">${html}</div>`}</div>`;
    page.el.addEventListener('click', e => { if (e.target.closest('[data-big-back]')) popLayer(); });
  }
  function onClick(e, pg, id) {
    const t = e.target.closest('[data-ext]');
    if (t) { chosen.set(pg, t.dataset.ext); show(pg); return; }
    if (e.target.closest('[data-exi="menu"]')) imageMenu(pg, id);
  }

  return { apply, getImage, COLORS };
})();
