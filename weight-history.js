/* Tracking · pestaña Peso → Historial: lista de pesos por meses (sale de app.js en v3.8.1).
   Solo se pintan los meses más recientes (≈120 registros); «Ver más» añade otros tantos. Antes se pintaban todos
   y con años de datos era lo que más frenaba al abrir la app. */
'use strict';

let historyLimit = 120;
function renderHistory() {
  const box = $('#history-list');
  if (!entries.length) { box.innerHTML = '<p class="fine center" style="margin-top:30px">Aún no hay registros.</p>'; return; }
  const perMonth = new Map();
  for (const e of entries) perMonth.set(e.date.slice(0, 7), (perMonth.get(e.date.slice(0, 7)) || 0) + 1);
  let html = '<div class="hist-head"><span class="sub">Toca un peso para cambiarlo</span><button class="link" data-action="copy">Copiar todos</button></div>', month = null, shown = 0, i = entries.length - 1;
  for (; i >= 0; i--) {
    const e = entries[i], m = e.date.slice(0, 7);
    if (m !== month) {
      if (shown >= historyLimit) break;                     // corta siempre al acabar un mes
      if (month) html += '</div>';
      html += `<div class="month-head"><span>${cap(fmtD(F.monYear, m + '-01'))}</span><span>${perMonth.get(m)}</span></div><div class="card list-wrap">`;
      month = m;
    }
    html += histRowHTML(e, entries[i - 1]);
    shown++;
  }
  const more = i >= 0 ? `<button class="btn btn-block hist-more" data-hist-more>Ver más (${i + 1} anteriores)</button>` : '';
  box.innerHTML = html + '</div>' + more;
}
function histRowHTML(e, prev) {
  const diff = prev ? e.kg - prev.kg : null;
  return `<button class="hist-row" data-date="${e.date}">
      <span class="hist-date">${cap(fmtD(F.wdDay, e.date))}<small>${fmtD(F.mon, e.date)}</small></span>
      <span class="hist-kg">${fmtKg(e.kg)}</span>
      <span class="hist-diff ${diff == null ? 'sub' : tone(diff)}">${diff == null ? '' : fmtSigned(diff)}</span>${chevIcon}</button>`;
}

$('#history-list').addEventListener('click', e => {
  const row = e.target.closest('.hist-row');
  if (row) openEdit(row.dataset.date);
  else if (e.target.closest('[data-hist-more]')) { historyLimit += 120; renderHistory(); }
});
