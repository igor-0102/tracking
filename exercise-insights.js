/* Tracking · en la ficha del ejercicio: récords con historia (C32) y aviso de estancamiento (C33).
   La lógica está en exercise-records.js y plateau.js; aquí solo se pinta. Lo llama ExerciseTabs.apply. */
'use strict';

window.ExerciseInsights = (() => {
  const TIMELINE = 5;                                      // récords a la vista; los demás, al tocar «Ver los anteriores»
  const sessionsOf = id => (exHist.get(id) || []).map(({ w, ex }) => ({ date: w.start, sets: ex.sets }));
  const kg = v => `${GymUnits.formatWeight(v)} ${GymUnits.unitFor('weight')}`;
  const day = ms => fmtWDate(ms);
  const isCardio = id => GymUnits.isDistanceExercise(id);

  function repTableHTML(sessions) {
    const rows = ExerciseRecords.repBests(sessions, 12).filter(r => r.kg);
    if (!rows.length) return '';
    return `<section class="card"><div class="card-head"><h2>Mejor peso por repeticiones</h2></div>
      <p class="fine">El peso más alto con el que hiciste al menos esas repeticiones.</p>
      <div class="rec-table"><span class="label">Reps</span><span class="label">Peso</span><span class="label">Fecha</span>
      ${rows.map(r => `<span>${r.reps}</span><b>${kg(r.kg)}</b><span class="sub">${esc(day(r.date))}</span>`).join('')}</div></section>`;
  }

  function timelineHTML(sessions) {
    const list = ExerciseRecords.timeline(sessions).reverse();
    if (!list.length) return '';
    const label = e => (e.kind === 'e1rm' ? '1RM estimado' : 'Peso máximo');
    const rows = (from, to) => `<div class="rec-line">${list.slice(from, to).map(e => `<div class="rec-ev"><span class="rec-dot ${e.kind}"></span><div><b>${label(e)}: ${kg(e.value)}</b>
        <small class="sub">${esc(day(e.date))}${e.gain == null ? ' · primera marca' : ` · +${GymUnits.formatWeight(e.gain)} ${GymUnits.unitFor('weight')}`}</small></div></div>`).join('')}</div>`;
    return `<section class="card"><div class="card-head"><h2>Tus récords en el tiempo</h2><span class="sub">${list.length}</span></div>${rows(0, TIMELINE)}
      ${list.length > TIMELINE ? `<details class="more-box"><summary>Ver los anteriores</summary>${rows(TIMELINE, 30)}</details>` : ''}</section>`;
  }

  function status(id) {
    if (window.GymMotivation && !GymMotivation.enabled()) return null;
    const r = Plateau.analyze(sessionsOf(id), { cardio: isCardio(id) });
    return Plateau.visible(r, (S.plateauHidden || {})[id]) ? r : null;
  }

  function plateauHTML(id, r) {
    const pct = Math.round(r.recent / r.before * 100);
    return `<section class="card plateau-card" data-plateau="${esc(id)}"><div class="card-head"><h2>Llevas ${Plateau.RECENT} sesiones sin mejorar</h2>
      <button class="icon-btn" data-plateau-hide aria-label="Ocultar este aviso">✕</button></div>
      <p class="sub">${r.kind === 'down' ? `Tu fuerza estimada está al ${pct} % de tu mejor marca.` : 'Es normal: el cuerpo a veces necesita un cambio.'}</p>
      <details class="more-box"><summary>Dos ideas para probar</summary><ul class="plateau-tips"><li><b>Cambia las repeticiones</b> unas semanas: si haces 8–10, prueba 5–6 con algo más de peso (o al revés).</li>
      <li><b>Semana de descarga</b>: una semana con el 60 % del peso habitual para recuperarte y volver con más fuerza.</li></ul></details></section>`;
  }

  // Añade las secciones nuevas a la ficha (antes de que ExerciseTabs enseñe la pestaña elegida).
  function extend(body, id) {
    const sessions = sessionsOf(id);
    if (!sessions.length) return;
    const add = (html, sec, before) => {
      const box = document.createElement('div'); box.innerHTML = html;
      [...box.children].forEach(el => { el.dataset.exSec = sec; before ? body.insertBefore(el, before) : body.appendChild(el); });
    };
    if (!isCardio(id)) add(repTableHTML(sessions) + timelineHTML(sessions), 'records');
    const r = status(id);
    if (r) add(plateauHTML(id, r), 'historial', body.querySelector('[data-ex-sec="historial"]:not(.exercise-guide)'));
  }

  // Punto naranja junto a un ejercicio estancado (página de la rutina).
  const dot = id => (status(id) ? '<span class="plateau-dot" title="Sin mejorar en las últimas sesiones" aria-label="Sin mejorar en las últimas sesiones"></span>' : '');

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-plateau-hide]');
    if (!b) return;
    const card = b.closest('[data-plateau]'), id = card.dataset.plateau;
    S.plateauHidden = { ...(S.plateauHidden || {}), [id]: Plateau.analyze(sessionsOf(id)).best };
    await saveSettings();
    card.remove();
    toast('Aviso oculto hasta que vuelvas a batir tu marca');
  });

  return { extend, dot, status };
})();
