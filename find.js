/* Tracking · v3.17.0 · búsqueda de la lupa (lógica pura, con tests; navegador y Node).
   Da igual escribir con acentos o sin ellos, en plural o en singular, con palabras de relleno («cómo vincular Hevy»), con
   una letra mal o como suena («zapatiyas», «obgetivo»). Primero lo que acierta en el nombre; después, en sus otras palabras o en el sitio donde está. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Find = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const FILLER = new Set('a al de del el la los las en y e o u un una lo mi mis tu tus me se te con para por que como donde cual cuales quiero puedo ver ir esta estan hay app'.split(' '));
  const TYPO_FROM = 4;                                    // en palabras más cortas, una letra mal ya es otra palabra
  const NAME = [12, 9, 5], OTHER = [8, 6, 3], PLACE = [2, 1, 0];   // entera · el principio · con una letra mal

  const split = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const stem = w => (w.length > 3 ? w.replace(/(es|s)$/, '') : w);
  function words(text) {
    const all = split(text), useful = all.filter(w => !FILLER.has(w));
    return useful.length ? useful : all;
  }

  // ¿Se diferencian en una sola letra (cambiada, de más, de menos o dos cruzadas)?
  function oneOff(a, b) {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  // Cómo suena una palabra: sin h, y lo mismo con b o v, ll o y, g o j, c, k o qu, c o z.
  const SOUNDS = [[/h/g, ''], [/ll/g, 'y'], [/y$/, 'i'], [/v/g, 'b'], [/g(?=[ei])/g, 'j'], [/qu(?=[ei])|c(?![ei])/g, 'k'], [/[cz]/g, 's']], heard = new Map();
  function sound(w) {
    if (!heard.has(w)) heard.set(w, SOUNDS.reduce((text, [from, to]) => text.replace(from, to), w));
    return heard.get(w);
  }
  const close = (a, b) => a.length >= TYPO_FROM && [-1, 0, 1].some(d => oneOff(a, b.slice(0, a.length + d)));
  const near = (w, x) => close(w, x) || (w.length >= TYPO_FROM && sound(x).startsWith(sound(w))) || close(sound(w), sound(x));

  function points(w, list, [whole, start, typo], typos) {
    let best = 0;
    for (const x of list) {
      if (stem(x) === stem(w)) return whole;
      if (x.startsWith(w) || stem(x).startsWith(stem(w))) best = Math.max(best, start);
      else if (typos && near(w, x)) best = Math.max(best, typo);
    }
    return best;
  }
  const prepare = item => ({ item, name: split(item.t), other: split(item.k), place: split(item.w) });
  function rate(row, terms, typos) {
    const each = terms.map(w => Math.max(points(w, row.name, NAME, typos), points(w, row.other, OTHER, typos), points(w, row.place, PLACE, false)));
    return { item: row.item, hits: each.filter(Boolean).length, score: each.reduce((a, b) => a + b, 0) };
  }

  /* items: [{ t, k, w }]. Devuelve los que aciertan, el mejor primero. Con strict tienen que salir todas las palabras;
     sin él, si nada las tiene todas, vale lo que acierte más. */
  function search(items, text, { max = 8, strict = false } = {}) {
    const terms = words(text);
    if (!terms.length) return [];
    const rows = items.map(prepare);
    for (const [typos, all] of [[false, true], [true, true], ...(strict ? [] : [[false, false], [true, false]])]) {
      const found = rows.map(row => rate(row, terms, typos)).filter(r => (all ? r.hits === terms.length : r.hits > 0));
      if (found.length) return found.sort((a, b) => b.hits - a.hits || b.score - a.score).slice(0, max).map(r => r.item);
    }
    return [];
  }

  return { words, search };
});
