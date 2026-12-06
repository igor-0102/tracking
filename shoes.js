/* Tracking · zapatillas: km por par (C38). Lógica pura, sin interfaz.
   Zapatilla: { id, name, startKm, alertKm, retired, isDefault }. Recorrido: { id, type, shoeId?, summary: { km } }. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Shoes = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DEFAULT_ALERT_KM = 700, WARN_AT = 0.95;
  const USES_SHOES = ['run', 'walk', 'hike'];
  const round1 = v => Math.round(v * 10) / 10;

  /* Km de cada par: los iniciales más los de las actividades que existen y lo llevan. */
  function kmByShoe(shoes, tracks) {
    const out = new Map((shoes || []).map(s => [s.id, +s.startKm || 0]));
    for (const t of tracks || []) if (t && out.has(t.shoeId)) out.set(t.shoeId, out.get(t.shoeId) + (t.summary?.km || 0));
    for (const [k, v] of out) out.set(k, round1(v));
    return out;
  }

  /* Pares que pasan del 95 % de su aviso (sin las retiradas). */
  function warnings(shoes, tracks) {
    const km = kmByShoe(shoes, tracks);
    return (shoes || []).filter(s => !s.retired && km.get(s.id) >= (s.alertKm || DEFAULT_ALERT_KM) * WARN_AT)
      .map(s => ({ shoe: s, km: km.get(s.id), limit: s.alertKm || DEFAULT_ALERT_KM }));
  }

  /* Par por defecto para una actividad nueva (solo correr, caminar y senderismo; nunca una retirada). */
  function defaultFor(shoes, type) {
    if (!USES_SHOES.includes(type)) return null;
    const s = (shoes || []).find(x => x.isDefault && !x.retired);
    return s ? s.id : null;
  }

  /* Marcar un par como el de siempre (solo uno). */
  const setDefault = (shoes, id) => (shoes || []).map(s => ({ ...s, isDefault: s.id === id && !s.retired }));
  /* Borrar un par: desaparece de la lista; las actividades se quedan sin par (tracksWithout). */
  const remove = (shoes, id) => (shoes || []).filter(s => s.id !== id);
  const tracksWithout = (tracks, id) => (tracks || []).filter(t => t.shoeId === id).map(t => { const c = { ...t }; delete c.shoeId; return c; });

  function create({ id, name, startKm = 0, alertKm = DEFAULT_ALERT_KM }) {
    return { id, name: String(name || '').trim().slice(0, 40) || 'Zapatillas', startKm: Math.max(0, +startKm || 0), alertKm: Math.max(50, +alertKm || DEFAULT_ALERT_KM), retired: false, isDefault: false };
  }

  return { DEFAULT_ALERT_KM, USES_SHOES, kmByShoe, warnings, defaultFor, setDefault, remove, tracksWithout, create };
});
