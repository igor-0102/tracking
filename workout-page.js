/* Tracking · v3.19.0 · la página de un entreno (antes en gym.js): qué músculos has trabajado, los números, cómo va frente a la
   vez anterior, los récords juntos y cada ejercicio en una línea. La misma al terminar (gym-workout.js) y en el Historial.
   Cuentas: workout-compare.js · dibujo: muscle-map-ui.js · medallas: strength-ui.js · imagen: share-image.js. */
'use strict';

window.WorkoutPage = (() => {
  const LONG = 4 * 3600000;                                  // más de 4 h: se olvidó «Terminar» y la duración no dice nada
  const unit = () => GymUnits.unitFor('weight');
  const muscleOf = id => ExerciseMuscleGuess.label(exById.get(id));
  const kmOf = w => w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + (s.km || 0), 0), 0);

  /* ---------- Tarjeta de arriba ---------- */
  const num = (label, value, small = '') => `<div><span class="label">${label}</span><b>${value}${small ? ` <small>${small}</small>` : ''}</b></div>`;
  function numbers(w) {
    const vol = wVolume(w), sets = wSetCount(w), km = kmOf(w);
    return [num('Duración', fmtDur(w.end - w.start)), km ? num('Distancia', GymUnits.formatDistance(km), GymUnits.unitFor('distance')) : '',
      vol ? num('Volumen', GymUnits.formatVolume(vol), unit()) : '', sets && !km ? num('Series', sets) : ''].join('');
  }
  function musclesHTML(w) {
    const by = WorkoutMuscle.setsByMuscle([w], muscleOf), list = Object.entries(by).filter(([m]) => MuscleMap.GROUPS.includes(m)).sort((a, b) => b[1] - a[1]);
    return list.length ? `<div class="ws-mus">${list.map(([m, n]) => `<span>${m} <small>${nOf(n, 'serie')}</small></span>`).join('')}</div>` : '';
  }
  // «▲ 390 kg más y 7 min menos que la vez anterior».
  function versusHTML(w) {
    const c = GymSummaryComparison.comparison(w, G.workouts), vol = c ? Math.round(c.volumeDelta) : 0, lines = [];
    if (c && wVolume(w)) {
      const real = x => !x.hevyEst && x.end - x.start > 60000 && x.end - x.start < LONG, min = real(w) && real(c.previous) ? Math.round(c.durationDelta / 60000) : 0;
      const kg = vol ? `<span class="${vol > 0 ? 'up' : 'down'}">${vol > 0 ? '▲' : '▼'} ${GymUnits.formatVolume(Math.abs(vol))} ${unit()} ${vol > 0 ? 'más' : 'menos'}</span>` : 'Los mismos kilos';
      lines.push(`${kg}${min ? ` y ${Math.abs(min)} min ${min > 0 ? 'más' : 'menos'}` : ''} que la vez anterior`);
    }
    const like = GymMotivation.enabled() ? WorkoutCompare.lifted(wVolume(w)) : '';
    if (like) lines.push(`<small>Has movido ${like}</small>`);
    return lines.length ? `<p class="ws-vs">${lines.join('')}</p>` : '';
  }
  function cardHTML(w) {
    const drawn = Object.keys(MusclesUI.count([w]).zones).length > 0;
    return `<section class="card ws-card">${drawn ? `<div class="ws-top">${MusclesUI.workoutPair(w)}<div class="ws-nums">${numbers(w)}</div></div>` : `<div class="ws-nums row">${numbers(w)}</div>`}
      ${musclesHTML(w)}${versusHTML(w)}</section>`;
  }

  /* ---------- Récords y medallas ---------- */
  function recordsHTML(w, prs) {
    const ups = StrengthUI.ups(w).map(u => `<div class="wr lv">${StrengthUI.medal(u.level)}<span>${esc(u.name)} sube a ${u.title}<small>Con ${esc(u.exercise)}</small></span></div>`);
    const recs = WorkoutCompare.records(prs).map(r => `<div class="wr"><span>🏆 ${esc(exName(r.exId))}<small>${r.labels}</small></span><b>${r.value}</b></div>`);
    return ups.length || recs.length ? `<h3 class="section-title">Récords</h3><div class="card list-wrap">${ups.join('')}${recs.join('')}</div>` : '';
  }

  /* ---------- Ejercicios: uno por línea ---------- */
  const setText = s => (s.km || s.sec || !s.kg ? fmtSet(s) : `${GymUnits.formatWeight(s.kg)}×${s.reps || 0}`);
  function setsHTML(sets) {
    const top = workSets(sets).length > 1 ? WorkoutCompare.best(sets) : null;
    return sets.map(s => { const mark = SET_TYPES[s.type]?.short, text = esc(setText(s)); return `${mark ? `<i>${mark}</i> ` : ''}${s === top ? `<u>${text}</u>` : text}`; }).join(' · ');
  }
  const beforeOf = (exId, w) => (exHist.get(exId) || []).find(h => h.w !== w && h.w.id !== w.id && h.w.start < w.start && workSets(h.ex.sets).length);
  function tagHTML(sets, before) {
    const d = WorkoutCompare.against(sets, before && before.ex.sets);
    if (!d) return '';
    if (!d.way) return '<em class="same">igual</em>';
    const what = d.kg ? `${GymUnits.formatWeight(d.kg)} ${unit()}` : d.reps ? nOf(d.reps, 'rep.', 'reps') : `${d.way > 0 ? 'más' : 'menos'} reps`;
    return `<em class="${d.way > 0 ? 'up' : 'down'}">${d.way > 0 ? '▲' : '▼'} ${what}</em>`;
  }
  const exerciseHTML = (e, w) => `<button class="wx" data-d="ex" data-ex="${esc(e.exId)}">${ExerciseThumb.byId(e.exId)}<b>${esc(exName(e.exId))}</b>${tagHTML(e.sets, beforeOf(e.exId, w))}
      <span class="wx-sets">${setsHTML(e.sets)}</span>${e.notes ? `<span class="wx-note">${esc(e.notes)}</span>` : ''}</button>`;
  // extra: lo que solo sale en la página del Historial (de dónde vino, duración que falta…).
  function bodyHTML(w, prs, extra = '') {
    return `${cardHTML(w)}${extra}${recordsHTML(w, prs)}
      <h3 class="section-title">Ejercicios</h3><div class="card list-wrap">${w.exercises.map(e => exerciseHTML(e, w)).join('')}</div>`;
  }

  /* ---------- Abrir ---------- */
  // Un entreno con recorrido (correr, bici…) abre su propia página.
  const openAny = id => (TracksStore.has(id) ? RunActivity.open(id) : openWorkoutDetail(id));
  async function openDay(iso) {
    const list = G.workouts.filter(w => localISO(w.start) === iso);
    if (list.length < 2) return list.length && openAny(list[0].id);
    const id = await actionSheet(cap(fmtD(F.wdDayMon, iso)), list.map(w => ({ label: w.title, sub: [fmtDur(w.end - w.start), wVolume(w) ? `${GymUnits.formatVolume(wVolume(w))} ${unit()}` : ''].filter(Boolean).join(' · '), value: w.id })));
    if (id) openAny(id);
  }

  async function remove(w) {
    const ok = await ask({ title: '¿Borrar este entreno?', message: `${w.title} · ${fmtWDate(w.start)}`, ok: 'Borrar', cancel: 'Cancelar', danger: true });
    if (!ok) return;
    HealthUI.forgetSession(w); await DB.del('workouts', w.id);
    G.workouts = G.workouts.filter(x => x !== w); gymDerive(); gymRenderAll(); popLayer();
    toast('Entreno borrado', { action: 'Deshacer', ms: 6000, onAction: async () => { await DB.put('workouts', w); G.workouts.push(w); gymDerive(); gymRenderAll(); toast('Entreno restaurado'); } });
  }
  function edit(w) {
    const copy = JSON.parse(JSON.stringify(w));
    copy.exercises = copy.exercises.map(e => ({ uid: uid(), exId: e.exId, notes: e.notes, rest: null, sup: e.sup || null, sets: e.sets.map(s => ({ ...s, done: true, ph: {} })) }));
    openWorkoutEditor(copy, 'edit');
  }
  const ACTS = { back: () => popLayer(), ex: (w, b) => openExercise(b.dataset.ex), repeat: w => { popLayer(); setTimeout(() => startWorkout({ from: w }), 260); }, share: w => ShareImage.workout(w), edit, del: remove };
  function act(e, w) {
    const b = e.target.closest('[data-d]');
    if (b && (w || b.dataset.d === 'back')) ACTS[b.dataset.d](w, b);      // volver funciona aunque el entreno ya no esté
  }

  return Object.freeze({ bodyHTML, act, openAny, openDay });
})();

let curDetail = null;                                        // la página abierta: se repinta si el entreno cambia
function openWorkoutDetail(id) {
  const pg = openPage();
  curDetail = pg;
  pg.onClose = () => { curDetail = null; };
  renderDetail(id);
  pg.el.addEventListener('click', e => WorkoutPage.act(e, G.workouts.find(x => x.id === pg.wid)));
}
function renderDetail(id) {
  const pg = curDetail, w = G.workouts.find(x => x.id === id);
  if (!pg || !w) return;
  pg.wid = id;
  const time = new Date(w.start).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  pg.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-d="back">${backIcon}</button>
      <div class="page-bar-title"><b>${esc(w.title)}</b><small>${cap(fmtD(F.dayMonYear, localISO(w.start)))} · ${time}</small></div>
      <button class="btn btn-small btn-ghost" data-d="edit">Editar</button></div>
    <div class="page-body">${WorkoutPage.bodyHTML(w, workoutPRs(w), HealthNote.detailHTML(w) + HevyClashUI.detailHTML(w))}
      <div class="two-btn"><button class="btn btn-secondary" data-d="share">Compartir</button><button class="btn btn-ghost" data-d="repeat">Repetir</button></div>
      ${WorkoutRoutineUI.buttonHTML(w)}<button class="btn btn-danger-ghost btn-block" data-d="del">Borrar entreno</button></div>`;
}
