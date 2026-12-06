/* Historial de entrenos: buscador por nombre del entreno o de sus ejercicios, «Ver más sesiones»
   en la página de un ejercicio y exportar todos los entrenos a CSV. No cambia los datos guardados. */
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
    list.querySelectorAll('.month-head').forEach(head => {
      let next = head.nextElementSibling, any = false;
      while (next && !next.matches('.month-head')) { if (next.matches('[data-wid]') && !next.hidden) any = true; next = next.nextElementSibling; }
      head.hidden = !any;
    });
    [...list.children].forEach(el => { if (!el.matches('[data-wid], .month-head')) el.hidden = !!filtering; });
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

  function sessionHTML({ w, ex }) {
    const unit = GymUnits.unitFor('weight');
    const sets = ex.sets.map((s, i) => `<div class="det-set"><span class="set-lbl t-${s.type}">${setLabel(ex, i)}</span><span>${esc(fmtSet(s))}</span><small class="sub">${s.type !== 'warmup' && s.kg && s.reps ? `1RM ≈ ${GymUnits.formatWeight(Math.round(e1rm(s.kg, s.reps)))} ${unit}` : ''}</small></div>`).join('');
    return `<div class="card ex-detail"><div class="wk-item-head"><b>${esc(w.title)}</b><small>${fmtWDate(w.start)}</small></div>${sets}</div>`;
  }

  function showMoreSessions(button) {
    const all = exHist.get(button.dataset.exMore) || [];
    const shown = Number(button.dataset.shown) || 0;
    button.insertAdjacentHTML('beforebegin', all.slice(shown, shown + 40).map(sessionHTML).join(''));
    const next = shown + 40;
    if (next >= all.length) { button.remove(); return; }
    button.dataset.shown = String(next);
    button.textContent = `Ver más sesiones (${all.length - next})`;
  }

  document.addEventListener('click', event => {
    const more = event.target.closest('[data-ex-more]');
    if (more) { showMoreSessions(more); return; }
    if (event.target.closest('[data-action="export-workouts"]')) window.GymPortability?.exportWorkouts();
  });
  window.GymHistorySearch = Object.freeze({ filter: filterRows });
})();
