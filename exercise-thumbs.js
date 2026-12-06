/* Tracking · foto de cada ejercicio en las listas y en grande en su ficha (C26a y v3.6.0).
   Orden: la foto que elegiste del banco (S.exImgPick) → la del catálogo (exercise-images.js, exercise-image-match.js)
   → la más parecida del banco de fotos (exercise-bank.js, exercise-bank-match.js).
   Sin foto (solo ejercicios raros o creados a mano): la inicial con el color del grupo muscular, nunca un hueco. */
'use strict';

window.ExerciseThumb = (() => {
  const COLORS = window.ExerciseTabs?.COLORS || {};
  const has = id => !!ExerciseImages.get(id);
  let index = null, bank = null;
  const idx = () => (index || (index = ExerciseImageMatch.buildIndex(ExerciseCatalog.exercises, has)));
  const prepared = () => (bank || (bank = ExerciseBankMatch.prepare(ExerciseBank.items)));
  const memo = new Map();       // ejercicio → fotos (o null)
  const picks = () => S.exImgPick || {};

  function catalogIdOf(ex) {
    return ex ? ExerciseImageMatch.imageIdFor(ex, idx(), has) : null;
  }
  /* Fotos de un ejercicio guardado: [inicial, final] o null. */
  function srcOf(ex) {
    if (!ex) return null;
    const pick = picks()[ex.id];
    if (pick && ExerciseBank.get(pick)) return ExerciseBank.get(pick);
    const k = `${ex.id}|${ex.name}|${ex.catalogId || ''}`;
    if (!memo.has(k)) {
      const cid = catalogIdOf(ex), bid = cid ? null : ExerciseBankMatch.best(ex.name, prepared());
      memo.set(k, cid ? ExerciseImages.get(cid) : bid ? ExerciseBank.get(bid) : null);
    }
    return memo.get(k);
  }
  const ini = name => esc(String(name || '?').trim().charAt(0).toUpperCase());
  const initial = (name, muscle) => `<span class="ex-ini" style="--mc:${COLORS[muscle] || COLORS.Otro || '#8b93a7'}">${ini(name)}</span>`;

  function thumbHTML(src, name, muscle) {
    return `<span class="ex-thumb" aria-hidden="true">${src ? `<img src="${src[0]}" alt="" width="44" height="44" loading="lazy" decoding="async" data-ini="${ini(name)}">` : initial(name, muscle)}</span>`;
  }
  const byId = id => { const ex = exById.get(id); return thumbHTML(srcOf(ex), ex?.name, ex?.muscle); };
  const forCatalog = item => thumbHTML(ExerciseImages.get(item.id), item.name, item.muscle);
  const forRow = row => (row.exercise ? byId(row.exercise.id) : forCatalog(row.item));

  // Foto en grande: las dos posiciones se alternan (sin animación si el móvil pide menos movimiento).
  function bigSrc(src) {
    return src ? `<span class="ex-anim"><img src="${src[0]}" alt="Posición inicial"><img src="${src[1]}" alt="Posición final" class="ex-anim-b"></span>` : '';
  }
  const bigHTML = cid => bigSrc(cid && ExerciseImages.get(cid));
  const bigFor = id => bigSrc(srcOf(exById.get(id)));

  /* Ejercicios guardados sin foto. Los creados a mano van al final (pueden quedarse sin foto). */
  function missing() {
    return G.exercises.filter(ex => !srcOf(ex)).sort((a, b) => (!!a.custom - !!b.custom) || a.name.localeCompare(b.name, 'es'));
  }
  function setPick(exId, bankId) {
    const next = { ...picks() };
    if (bankId) next[exId] = bankId; else delete next[exId];
    S.exImgPick = next;
    saveSettings();
  }

  // Imagen rota (archivo que falta): se cambia por la inicial.
  document.addEventListener('error', e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.ex-thumb')) return;
    img.replaceWith(Object.assign(document.createElement('span'), { className: 'ex-ini', textContent: img.dataset.ini || '?' }));
  }, true);

  return { byId, forCatalog, forRow, bigHTML, bigFor, catalogIdOf, srcOf, missing, setPick, picks };
})();
