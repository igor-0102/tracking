/* Tracking · ficha de un ejercicio: récords, gráfico, historial y menú ⋯ (sacado de gym.js en v3.6.0, sin cambiar
   lo que hace). Las pestañas y la imagen de arriba las pone exercise-tabs.js. */
'use strict';

function exBestSets(ss) {
  let maxReps = null, bestE1 = null;
  for (const { ex: e } of ss) for (const s of workSets(e.sets)) {
    if (!maxReps || (s.reps || 0) > maxReps.reps) maxReps = s;
    if (!bestE1 || e1rm(s.kg, s.reps) > e1rm(bestE1.kg, bestE1.reps)) bestE1 = s;
  }
  return { maxReps, bestE1 };
}
function exStatsHTML(id, ss) {
  const b = bests(id), { maxReps, bestE1 } = exBestSets(ss), u = GymUnits.unitFor('weight');
  return `<div class="stats stats-2">
      <div class="card stat"><div class="label">Peso máximo</div><div class="val">${GymUnits.formatWeight(b.kg)} ${u}</div></div>
      <div class="card stat"><div class="label">1RM estimado</div><div class="val">${GymUnits.formatWeight(Math.round(b.e1 * 10) / 10)} ${u}</div><div class="sub">${bestE1 ? esc(fmtSet(bestE1)) : ''}</div></div>
      <div class="card stat"><div class="label">Mejor serie</div><div class="val">${GymUnits.formatWeight(b.vol)} ${u}</div><div class="sub">volumen (${u} × reps)</div></div>
      <div class="card stat"><div class="label">Máx. reps</div><div class="val">${b.reps}</div><div class="sub">${maxReps ? esc(fmtSet(maxReps)) : ''}</div></div>
    </div>`;
}
// Pocas sesiones a la vista (eran 40 de golpe, una pantalla larguísima); «Ver más» añade de 20 en 20.
const EX_FIRST = 5, EX_MORE = 20;
function exSessionHTML({ w, ex }) {
  const u = GymUnits.unitFor('weight');
  return `<div class="card ex-detail"><div class="wk-item-head"><b>${esc(w.title)}</b><small>${fmtWDate(w.start)}</small></div>
    ${ex.sets.map((s, i) => `<div class="det-set"><span class="set-lbl t-${s.type}">${setLabel(ex, i)}</span><span>${esc(fmtSet(s))}</span><small class="sub">${
      s.type !== 'warmup' && s.kg && s.reps ? `1RM ≈ ${GymUnits.formatWeight(Math.round(e1rm(s.kg, s.reps)))} ${u}` : ''}</small></div>`).join('')}</div>`;
}
function exHistoryHTML(id, ss) {
  return `<h3 class="section-title">Historial</h3>${ss.slice(0, EX_FIRST).map(exSessionHTML).join('')}
    ${ss.length > EX_FIRST ? `<button class="btn btn-ghost btn-block" data-ex-more="${esc(id)}" data-shown="${EX_FIRST}">Ver más sesiones (${ss.length - EX_FIRST})</button>` : ''}`;
}
function exShowMore(button) {
  const all = exHist.get(button.dataset.exMore) || [], shown = Number(button.dataset.shown) || 0, next = shown + EX_MORE;
  button.insertAdjacentHTML('beforebegin', all.slice(shown, next).map(exSessionHTML).join(''));
  // Las sesiones nuevas van en la misma pestaña de la ficha que el botón (exercise-tabs.js).
  if (button.dataset.exSec) for (let el = button.previousElementSibling; el && !el.dataset.exSec; el = el.previousElementSibling) el.dataset.exSec = button.dataset.exSec;
  if (next >= all.length) { button.remove(); return; }
  button.dataset.shown = String(next);
  button.textContent = `Ver más sesiones (${all.length - next})`;
}
// C41 · si el grupo muscular sale del banco de fotos, ofrecer guardarlo (o elegir otro).
function muscleGuessHTML(ex) {
  const g = window.ExerciseMuscleGuess?.forEx(ex);
  if (!g || !g.guessed) return '';
  return `<div class="card muscle-guess"><span>¿Es de <b>${esc(g.muscle)}</b>? Lo hemos deducido por el nombre.</span>
    <span class="muscle-guess-btns"><button class="btn btn-small" data-x="muscle-ok">Sí</button><button class="btn btn-small btn-ghost" data-x="muscle">Cambiar</button></span></div>`;
}
function exPageHTML(ex, ss, metric, range) {
  const id = ex.id;
  return `<div class="page-bar">
      <button class="icon-btn" data-x="back">${backIcon}</button>
      <div class="page-bar-title"><b>${esc(ex.name)}</b><small>${esc(window.ExerciseMuscleGuess ? ExerciseMuscleGuess.label(ex) : ex.muscle || '')} · ${ss.length} ${ss.length === 1 ? 'sesión' : 'sesiones'}</small></div>
      <button class="icon-btn" data-x="menu">${dotsIcon}</button>
    </div>
    <div class="page-body">${muscleGuessHTML(ex)}
      ${typeof exerciseGuideHTML === 'function' ? exerciseGuideHTML(ex, true) : ''}${window.GymRoutinePage?.exerciseAnalysisHTML(id) || ''}
      ${ss.length ? `${exStatsHTML(id, ss)}${exChartHTML(metric, range)}${exHistoryHTML(id, ss)}` : '<p class="fine center" style="margin-top:30px">Aún no has hecho este ejercicio.</p>'}
      <div style="height:40px"></div>
    </div>`;
}

/* ---------- Menú ⋯ ---------- */
async function exMerge(ex) {
  const ids = await pickExercises({ multi: false, title: `Fusionar «${ex.name}» con…` });
  if (!ids || ids[0] === ex.id) return;
  const target = exById.get(ids[0]);
  const ok = await ask({ title: 'Fusionar ejercicios', message: `Todo el historial de «${ex.name}» pasará a «${target.name}» y «${ex.name}» desaparecerá.`, ok: 'Fusionar', cancel: 'Cancelar' });
  if (!ok) return;
  await mergeExercises(ex.id, target.id);
  popLayer();
  setTimeout(() => openExercise(target.id), 260);
  toast('Ejercicios fusionados');
}
async function exDelete(ex, used) {
  const ok = await ask({ title: `¿Borrar «${ex.name}»?`, message: used ? `Se quitará de ${nOf(used, 'entreno')} y de tus rutinas. Si es un duplicado, mejor usa «Fusionar».` : 'Se quitará también de tus rutinas.', ok: 'Borrar', cancel: 'Cancelar', danger: true });
  if (!ok) return;
  await deleteExercise(ex.id);
  popLayer();
  toast('Ejercicio borrado');
}
// Grupo muscular elegido por el usuario (desde el menú o la tarjeta de C41): ya no se adivina más.
async function exMuscle(ex, how, draw) {
  const shown = window.ExerciseMuscleGuess ? ExerciseMuscleGuess.label(ex) : ex.muscle;
  const mm = how === 'muscle-ok' ? shown : await actionSheet('Grupo muscular', MUSCLES.map(x => ({ label: x, value: x, on: x === shown })));
  if (!mm) return;
  ex.muscle = mm; ex.muscleByUser = true;
  await DB.put('exercises', ex); gymRenderAll(); draw();
}
async function exMenu(ex, used, draw) {
  const v = await actionSheet(ex.name, [
    { label: 'Renombrar', value: 'rename' },
    { label: `Grupo muscular: ${window.ExerciseMuscleGuess ? ExerciseMuscleGuess.label(ex) : ex.muscle || 'Otro'}`, value: 'muscle' },
    { label: `Descanso: ${fmtRest(ex.rest ?? S.rest)}`, value: 'rest' },
    { label: 'Fusionar con otro ejercicio', sub: 'Une sus historiales (para nombres duplicados)', value: 'merge' },
    { label: 'Borrar ejercicio', value: 'del', danger: true },
  ]);
  if (v === 'rename') {
    const name = await promptText('Renombrar ejercicio', ex.name);
    if (name && name.trim()) { ex.name = name.trim(); await DB.put('exercises', ex); gymDerive(); gymRenderAll(); draw(); }
  } else if (v === 'muscle') await exMuscle(ex, 'muscle', draw);
  else if (v === 'rest') {
    const r = await pickRest(ex.rest ?? S.rest);
    if (r != null) { ex.rest = r; await DB.put('exercises', ex); draw(); }
  } else if (v === 'merge') await exMerge(ex);
  else if (v === 'del') await exDelete(ex, used);
}

function openExercise(id) {
  const ex = exById.get(id);
  if (!ex) return;
  const pg = openPage();
  let metric = 'e1', range = 'all';
  const sessions = () => (exHist.get(id) || []);
  const draw = () => {
    const ss = sessions();
    pg.el.innerHTML = exPageHTML(ex, ss, metric, range);
    exChartMount(pg.el, ss, metric, range, ex.name); window.ExerciseTabs?.apply(pg, id);
  };
  draw();
  pg.el.addEventListener('click', async e => {
    const more = e.target.closest('[data-ex-more]');
    if (more) { exShowMore(more); return; }
    const m = e.target.closest('[data-m]'), xr = e.target.closest('[data-xr]');
    if (m || xr) { if (m) metric = m.dataset.m; else range = xr.dataset.xr; draw(); return; }
    const b = e.target.closest('[data-x]');
    if (!b) return;
    if (b.dataset.x === 'back') popLayer();
    else if (b.dataset.x === 'menu') await exMenu(ex, sessions().length, draw);
    else if (b.dataset.x === 'muscle' || b.dataset.x === 'muscle-ok') await exMuscle(ex, b.dataset.x, draw);
  });
}
