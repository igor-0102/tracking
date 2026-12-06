/* Tracking · foto de cada ejercicio en las listas y en grande en su ficha (C26a).
   Las fotos son las del catálogo (exercise-images.js); qué foto le toca a cada ejercicio, en exercise-image-match.js.
   Sin foto: la inicial con el color del grupo muscular, nunca un hueco ni una imagen rota. */
'use strict';

window.ExerciseThumb = (() => {
  const COLORS = window.ExerciseTabs?.COLORS || {};
  const has = id => !!ExerciseImages.get(id);
  let index = null;
  const idx = () => (index || (index = ExerciseImageMatch.buildIndex(ExerciseCatalog.exercises, has)));
  const memo = new Map();       // id del ejercicio → id del catálogo (o null)
  function catalogIdOf(ex) {
    if (!ex) return null;
    const k = `${ex.id}|${ex.name}|${ex.catalogId || ''}`;
    if (!memo.has(k)) memo.set(k, ExerciseImageMatch.imageIdFor(ex, idx(), has));
    return memo.get(k);
  }
  const initial = (name, muscle) => `<span class="ex-ini" style="--mc:${COLORS[muscle] || COLORS.Otro || '#8b93a7'}">${esc(String(name || '?').trim().charAt(0).toUpperCase())}</span>`;

  function thumb(cid, name, muscle) {
    const src = cid && ExerciseImages.get(cid);
    return `<span class="ex-thumb" aria-hidden="true">${src ? `<img src="${src[0]}" alt="" width="44" height="44" loading="lazy" decoding="async" data-ini="${esc(String(name || '?').trim().charAt(0).toUpperCase())}">` : initial(name, muscle)}</span>`;
  }
  const byId = id => { const ex = exById.get(id); return thumb(catalogIdOf(ex), ex?.name, ex?.muscle); };
  const forCatalog = item => thumb(has(item.id) ? item.id : null, item.name, item.muscle);
  const forRow = row => (row.exercise ? byId(row.exercise.id) : forCatalog(row.item));

  // Foto en grande: las dos posiciones se alternan (sin animación si el móvil pide menos movimiento).
  function bigHTML(cid) {
    const src = cid && ExerciseImages.get(cid);
    return src ? `<span class="ex-anim"><img src="${src[0]}" alt="Posición inicial"><img src="${src[1]}" alt="Posición final" class="ex-anim-b"></span>` : '';
  }
  const bigFor = id => bigHTML(catalogIdOf(exById.get(id)));

  // Imagen rota (archivo que falta): se cambia por la inicial.
  document.addEventListener('error', e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.ex-thumb')) return;
    img.replaceWith(Object.assign(document.createElement('span'), { className: 'ex-ini', textContent: img.dataset.ini || '?' }));
  }, true);

  return { byId, forCatalog, forRow, bigHTML, bigFor, catalogIdOf };
})();
