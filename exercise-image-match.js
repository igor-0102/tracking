/* Tracking · qué foto del catálogo le toca a cada ejercicio (C26a). Lógica pura, navegador y Node.
   Un ejercicio propio usa la foto del catálogo si viene de él (catalogId) o si se llama igual que uno
   del catálogo o que uno de sus otros nombres (también los de Hevy, como «Bench Press (Barbell)»). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseImageMatch = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const FILLER = new Set(['de', 'del', 'con', 'en', 'la', 'el', 'al', 'a', 'y', 'los', 'las', 'para', 'the', 'with']);
  const normalize = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ()]+/g, ' ').trim();
  const key = v => normalize(v).split(' ').filter(w => w && !FILLER.has(w)).join(' ');
  // Hevy pone el material entre paréntesis: «Bench Press (Barbell)» → «barbell bench press».
  const variants = name => {
    const n = normalize(name), m = n.match(/^(.*)\(([^)]*)\)\s*$/);
    const out = [key(n.replace(/[()]/g, ' '))];
    if (m) out.push(key(`${m[2]} ${m[1]}`), key(m[1]));
    return out;
  };

  /* Índice nombre → id del catálogo, solo con los ids que tienen foto. */
  function buildIndex(catalog, hasImage) {
    const map = new Map();
    for (const item of catalog) {
      if (!hasImage(item.id)) continue;
      for (const n of [item.name, ...(item.aliases || [])]) if (!map.has(key(n))) map.set(key(n), item.id);
    }
    return map;
  }

  /* Id del catálogo cuya foto usa este ejercicio, o null. */
  function imageIdFor(ex, index, hasImage) {
    if (!ex) return null;
    if (ex.catalogId && hasImage(ex.catalogId)) return ex.catalogId;
    for (const v of variants(ex.name)) if (index.has(v)) return index.get(v);
    return null;
  }

  return { key, variants, buildIndex, imageIdFor };
});
