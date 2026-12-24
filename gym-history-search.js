/* Historial de entrenos (gym-history-ui.js): buscador por nombre del entreno o de sus ejercicios. No cambia los datos. */
'use strict';

(() => {
  const list = document.querySelector('#gym-hist-list');
  const input = document.querySelector('#hist-search');
  const normalize = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  let query = '', healthOnly = false;
  // C43 · filtro «Solo de Health Connect» (solo se ve si hay alguno).
  const hcChip = Object.assign(document.createElement('button'), { className: 'chip hist-hc', type: 'button', hidden: true, textContent: 'Solo de Health Connect' });
  hcChip.setAttribute('aria-pressed', 'false');
  input.closest('.search').after(hcChip);
  const syncChip = () => { hcChip.hidden = !G.workouts.some(w => w.source === 'health'); };
  // El aviso va fuera de la lista: así el observador de la lista no se dispara a sí mismo.
  const empty = Object.assign(document.createElement('p'), { className: 'fine center', hidden: true, textContent: 'No hay entrenos que coincidan.' });
  list.before(empty);

  function workoutText(workout) {
    return normalize([workout.title, ...(workout.exercises || []).map(ex => exName(ex.exId))].join(' '));
  }

  function filterRows() {
    syncChip();
    const words = normalize(query).split(/\s+/).filter(Boolean), filtering = words.length || healthOnly;
    const byId = new Map(G.workouts.map(w => [w.id, w]));
    let visible = 0;
    list.querySelectorAll('[data-wid]').forEach(row => {
      const w = byId.get(row.dataset.wid);
      const text = w ? workoutText(w) : '';
      row.hidden = !words.every(word => text.includes(word)) || (healthOnly && !(w && w.source === 'health'));
      if (!row.hidden) visible++;
    });
    list.querySelectorAll('.wk-month').forEach(month => { month.hidden = !month.querySelector('[data-wid]:not([hidden])'); });
    [...list.children].forEach(el => { if (!el.matches('.wk-month')) el.hidden = !!filtering; });
    empty.hidden = !(filtering && !visible);
  }

  input.addEventListener('input', () => {
    query = input.value;
    if (query.trim() && histLimit < G.workouts.length) { histLimit = G.workouts.length; renderGymHistory(); }
    else filterRows();
  });
  hcChip.addEventListener('click', () => {
    healthOnly = !healthOnly;
    hcChip.classList.toggle('on', healthOnly); hcChip.setAttribute('aria-pressed', String(healthOnly));
    if (healthOnly && histLimit < G.workouts.length) { histLimit = G.workouts.length; renderGymHistory(); } else filterRows();
  });
  new MutationObserver(() => { if (query.trim() || healthOnly) filterRows(); else syncChip(); }).observe(list, { childList: true });

  window.GymHistorySearch = Object.freeze({ filter: filterRows });
})();
