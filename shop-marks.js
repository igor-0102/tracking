/* Tracking · C69 · marcas de la lista de la compra («ya lo tengo»). Lógica pura con tests.
   S.shopDone = { [dietId]: { sig, keys: [claves] } }. `sig` resume los días y las opciones elegidas: si cambia,
   las marcas de esa dieta ya no valen y se borran. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ShopMarks = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /* Firma de la lista: número de días y opciones elegidas (ids, en orden). */
  const sig = (days, optionIds) => `${days}|${(optionIds || []).map(id => id || '-').join(',')}`;

  /* Claves marcadas de esta dieta si la firma coincide; si no, ninguna. */
  function marked(store, dietId, s) {
    const m = store && store[dietId];
    return m && m.sig === s && Array.isArray(m.keys) ? m.keys.slice() : [];
  }

  /* Marca o desmarca una clave. Devuelve un store nuevo (con la firma actual). */
  function toggle(store, dietId, s, key) {
    const keys = marked(store, dietId, s), i = keys.indexOf(key);
    if (i >= 0) keys.splice(i, 1); else keys.push(key);
    return set(store, dietId, s, keys);
  }

  /* Pone las marcas de una dieta (vacías = se quita la dieta del store). */
  function set(store, dietId, s, keys) {
    const out = { ...(store || {}) };
    if (keys.length) out[dietId] = { sig: s, keys }; else delete out[dietId];
    return out;
  }

  /* Lo que falta primero (en su orden) y lo marcado al final. Cada línea gana `done`. */
  function order(lines, keys) {
    const k = new Set(keys || []);
    const all = (lines || []).map(l => ({ ...l, done: k.has(l.key) }));
    return [...all.filter(l => !l.done), ...all.filter(l => l.done)];
  }

  return { sig, marked, toggle, set, order };
});
