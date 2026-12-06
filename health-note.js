/* Tracking · C43 · detalle de las actividades de Health Connect. Al traerlas se guarda una nota como
   «Health Connect · 132 ppm de media · 400 kcal» (health-import.js); aquí se lee para enseñar el pulso y las kcal
   como datos con icono. El formato guardado no cambia. Lógica pura con tests (parse); detailHTML es para la pantalla. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HealthNote = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  /* «Health Connect · 132 ppm de media · 400 kcal» → { hr: 132, kcal: 400, rest: '' }. Lo que no reconoce queda en rest. */
  function parse(note) {
    const out = { hr: null, kcal: null, rest: '' };
    const parts = String(note || '').split('·').map(p => p.trim()).filter(Boolean), rest = [];
    for (const p of parts) {
      const hr = p.match(/^(\d+(?:[.,]\d+)?)\s*ppm\b/i), kcal = p.match(/^(\d+(?:[.,]\d+)?)\s*kcal$/i);
      if (hr && out.hr == null) out.hr = Math.round(Number(hr[1].replace(',', '.')));
      else if (kcal && out.kcal == null) out.kcal = Math.round(Number(kcal[1].replace(',', '.')));
      else if (p !== 'Health Connect') rest.push(p);
    }
    out.rest = rest.join(' · ');
    return out;
  }

  const isHealth = w => !!w && w.source === 'health';

  /* Tarjetas de pulso y kcal para el detalle del entreno (solo si viene de Health Connect). */
  function detailHTML(w) {
    if (!isHealth(w)) return '';
    const n = parse(w.notes), e = typeof esc === 'function' ? esc : String;
    const box = (ico, label, val) => `<div class="card stat"><div class="label">${ico} ${label}</div><div class="val">${val}</div></div>`;
    const boxes = (n.hr ? box('<span class="hn-heart" aria-hidden="true">♥</span>', 'Pulso medio', `${n.hr} <small>ppm</small>`) : '')
      + (n.kcal ? box('<span aria-hidden="true">🔥</span>', 'Calorías', `${n.kcal} <small>kcal</small>`) : '');
    return `${boxes ? `<div class="stats stats-2">${boxes}</div>` : ''}<p class="fine">Traído de Health Connect${n.rest ? ` · ${e(n.rest)}` : ''}.</p>`;
  }

  return { parse, isHealth, detailHTML };
});
