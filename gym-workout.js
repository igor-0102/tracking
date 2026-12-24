/* Tracking · entreno en curso y edición de un entreno (sacado de gym.js en v3.6.0, sin cambiar lo que hace). */
'use strict';

let wkPage = null;          // página abierta del entreno
let wkMode = 'active';      // 'active' | 'edit'
let wkData = null;          // G.active o copia de un entreno para editar

function openActive() {
  if (!G.active) return;
  openWorkoutEditor(G.active, 'active');
}
function openWorkoutEditor(data, mode) {
  wkMode = mode;
  wkData = data;
  wkPage = openPage('wk-page');
  wkPage.onClose = () => { wkPage = null; renderActiveBar(); };
  renderWk();
  wkPage.el.addEventListener('click', wkClick);
  wkPage.el.addEventListener('input', wkInput);
  wkPage.el.addEventListener('change', wkChange);
  wkPage.el.addEventListener('keydown', wkKey);
  renderActiveBar();
}

function setLabel(ex, i) {
  const s = ex.sets[i];
  if (s.type !== 'normal') return SET_TYPES[s.type].short;
  let n = 0;
  for (let k = 0; k <= i; k++) if (ex.sets[k].type === 'normal') n++;
  return String(n);
}
function exCardHTML(ex, idx) {
  const prev = prevSetsFor(ex.exId, wkMode === 'edit' ? wkData.id : null) || [];
  const rows = ex.sets.map((s, i) => {
    const p = prev[i];
    return `<div class="set-row${s.done ? ' done' : ''}${s.pr ? ' pr' : ''}" data-ex="${idx}" data-set="${i}">
      <button class="set-lbl t-${s.type}" data-act="set-menu">${setLabel(ex, i)}</button>
      <button class="set-prev" data-act="use-prev">${p ? esc(fmtSet(p)) : '—'}</button>
      ${GymUnits.setInputs(ex, s, p)}
      <button class="set-chk" data-act="check" aria-label="Serie hecha">${checkIcon}</button>
    </div>`;
  }).join('');
  return `<div class="card ex-card${ex.sup ? ' sup' : ''}" data-ex="${idx}"${supAttr(ex)}>
    <div class="ex-head">
      <button class="ex-name" data-act="ex-open">${window.ExerciseThumb?.byId(ex.exId) || ''}${esc(exName(ex.exId))}</button>
      <button class="icon-btn icon-btn-sm" data-act="ex-menu" aria-label="Opciones">${dotsIcon}</button>
    </div>
    ${WorkoutView.noteVisible(ex) ? `<textarea class="ex-notes" data-act="notes" rows="1" placeholder="Notas del ejercicio">${esc(ex.notes || '')}</textarea>` : ''}
    ${exExtrasHTML(ex)}
    <div class="set-head">${GymUnits.setHeadings(ex.exId)}</div>
    ${rows}
    <button class="btn btn-ghost btn-block btn-small add-set" data-act="add-set">＋ Añadir serie</button>
  </div>`;
}
function renderWk() {
  if (!wkPage) return;
  const d = wkData;
  const isActive = wkMode === 'active';
  const done = d.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
  const vol = d.exercises.reduce((a, e) => a + e.sets.filter(s => s.done && s.type !== 'warmup').reduce((b, s) => b + setVol(s), 0), 0);
  const scroll = wkPage.el.querySelector('.page-body') ? wkPage.el.querySelector('.page-body').scrollTop : 0;
  wkPage.el.innerHTML = `
    <div class="page-bar">
      <button class="icon-btn" data-act="wk-min" aria-label="${isActive ? 'Minimizar' : 'Cancelar'}">${isActive ? downIcon : backIcon}</button>
      <div class="page-bar-title">
        <input class="wk-title" data-act="title" value="${esc(d.title)}" aria-label="Nombre del entreno">
        <small>${isActive ? `<span data-clock>${fmtClock((Date.now() - d.start) / 1000)}</span> · ` : esc(fmtWDate(d.start)) + ' · '}${GymUnits.formatVolume(vol)} ${GymUnits.unitFor('weight')} · ${done} series</small>
      </div>
      <button class="btn btn-small btn-primary" data-act="wk-finish">${isActive ? 'Terminar' : 'Guardar'}</button>
    </div>
    <div class="page-body">
      ${d.exercises.map(exCardHTML).join('')}
      <button class="btn btn-secondary btn-block" data-act="add-ex">＋ Añadir ${d.exercises.length ? 'ejercicio' : 'primer ejercicio'}</button>
      ${isActive ? '<button class="btn btn-danger-ghost btn-block" data-act="wk-discard">Descartar entreno</button>' : ''}
      <div style="height:120px"></div>
    </div>`;
  wkPage.el.querySelector('.page-body').scrollTop = scroll;
  const hide = WorkoutView.pageClasses(S);
  for (const c of ['wk-no-prev', 'wk-no-sug', 'wk-no-notes']) wkPage.el.classList.toggle(c, hide.includes(c));
}
function updateWkHeader() {
  if (!wkPage) return;
  const small = wkPage.el.querySelector('.page-bar-title small');
  const d = wkData;
  const done = d.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
  const vol = d.exercises.reduce((a, e) => a + e.sets.filter(s => s.done && s.type !== 'warmup').reduce((b, s) => b + setVol(s), 0), 0);
  if (small) small.innerHTML = `${wkMode === 'active' ? `<span data-clock>${fmtClock((Date.now() - d.start) / 1000)}</span> · ` : esc(fmtWDate(d.start)) + ' · '}${GymUnits.formatVolume(vol)} ${GymUnits.unitFor('weight')} · ${done} series`;
}
const wkChanged = () => { if (wkMode === 'active') saveActive(); };

function wkInput(e) {
  const t = e.target;
  if (t.matches('.set-in')) {
    const row = t.closest('.set-row');
    const s = wkData.exercises[+row.dataset.ex].sets[+row.dataset.set];
    GymUnits.updateSet(s, t.dataset.f, t.value);
    if (s.done) updateWkHeader();
    wkChanged();
  } else if (t.dataset.act === 'notes') {
    wkData.exercises[+t.closest('.ex-card').dataset.ex].notes = t.value;
    wkChanged();
  } else if (t.dataset.act === 'title') {
    wkData.title = t.value;
    wkChanged();
  }
}
function wkChange(e) {
  if (e.target.dataset.act === 'title') { wkData.title = e.target.value.trim() || 'Entreno'; wkChanged(); renderActiveBar(); }
}

async function wkDiscard() {
  const ok = await ask({ title: '¿Descartar el entreno?', message: 'Se perderá todo lo apuntado en este entreno.', ok: 'Descartar', cancel: 'Seguir', danger: true });
  if (!ok) return;
  G.active = null; saveActive(true); stopRest(); popLayer(); renderActiveBar(); gymRenderAll();
  toast('Entreno descartado');
}
async function wkAddExercise() {
  const ids = await pickExercises();
  if (ids && ids.length) { ids.forEach(id => wkData.exercises.push(newActiveEx(id))); wkChanged(); renderWk(); }
}
function wkAddSet(ex) {
  const last = ex.sets[ex.sets.length - 1];
  const prev = prevSetsFor(ex.exId) || [];
  const p = prev[ex.sets.length];
  ex.sets.push({ type: 'normal', kg: null, reps: null, done: wkMode === 'edit', ph: { kg: last ? (last.kg ?? last.ph?.kg ?? null) : p?.kg ?? null, reps: last ? (last.reps ?? last.ph?.reps ?? null) : p?.reps ?? null, km: last ? (last.km ?? last.ph?.km ?? null) : p?.km ?? null, sec: last ? (last.sec ?? last.ph?.sec ?? null) : p?.sec ?? null } });
  wkChanged(); renderWk();
}
async function wkExRest(ex) {
  const v = await pickRest(ex.rest ?? S.rest);
  if (v == null) return;
  ex.rest = v;
  const e2 = exById.get(ex.exId); if (e2) { e2.rest = v; DB.put('exercises', e2); }
  wkChanged(); renderWk();
}
// Menú ⋯ de un ejercicio del entreno.
async function wkExMenu(ex, card) {
  const i = +card.dataset.ex;
  const lastKg = [...ex.sets].reverse().find(s => s.kg || s.ph?.kg);
  const v = await actionSheet(exName(ex.exId), [
    ...(WorkoutView.prefs(S).notes ? [{ label: WorkoutView.noteMenuLabel(ex), value: 'notes' }] : []),
    { label: 'Calculadora de discos', value: 'plates' }, ...(window.GymWarmup?.menuItem(ex) || []),
    ...(i > 0 ? [{ label: 'Subir', value: 'up' }] : []),
    ...(i < wkData.exercises.length - 1 ? [{ label: 'Bajar', value: 'down' }] : []),
    ...supMenuItems(i), { label: 'Reemplazar ejercicio', value: 'replace' },
    { label: 'Quitar ejercicio', value: 'remove', danger: true },
  ]);
  if (v === 'notes') WorkoutView.toggleNote(ex);
  else if (v === 'plates') { plateCalc(lastKg ? (lastKg.kg || lastKg.ph.kg) : null); return; } else if (v === 'warmup') return GymWarmup.add(ex);
  else if (v === 'up' || v === 'down') { const j = v === 'up' ? i - 1 : i + 1; [wkData.exercises[i], wkData.exercises[j]] = [wkData.exercises[j], wkData.exercises[i]]; }
  else if (v === 'replace') {
    const ids = await pickExercises({ multi: false, title: 'Reemplazar por' });
    if (!ids) return;
    const n = newActiveEx(ids[0]);
    n.sets = ex.sets.map((s, k) => ({ ...n.sets[k] || n.sets[n.sets.length - 1] || { type: 'normal', ph: {} }, type: s.type, done: false, kg: null, reps: null }));
    wkData.exercises[i] = n;
  } else if (v === 'remove') {
    const ok = await ask({ title: 'Quitar ejercicio', message: `¿Quitar «${exName(ex.exId)}» de este entreno?`, ok: 'Quitar', cancel: 'Cancelar', danger: true });
    if (!ok) return;
    wkData.exercises.splice(i, 1);
  } else if (v === 'sup-link' || v === 'sup-unlink') toggleSup(i, v);
  else return;
  wkChanged(); renderWk();
}
async function wkSetMenu(ex, si, s) {
  const v = await actionSheet(`Serie ${setLabel(ex, si)}`, [
    ...Object.entries(SET_TYPES).map(([k, t]) => ({ label: t.label, value: k, on: s.type === k })),
    { label: 'Borrar serie', value: 'del', danger: true },
  ]);
  if (!v) return;
  if (v === 'del') ex.sets.splice(si, 1); else s.type = v;
  wkChanged(); renderWk(); updateWkHeader();
}
function wkUsePrev(ex, si, s) {
  const p = (prevSetsFor(ex.exId, wkMode === 'edit' ? wkData.id : null) || [])[si];
  if (!p) return;
  s.kg = p.kg ?? null; s.reps = p.reps ?? null; s.km = p.km ?? null; s.sec = p.sec ?? null;
  wkChanged(); renderWk();
}

const WK_PAGE_ACTS = { 'wk-min': () => popLayer(), 'wk-finish': () => (wkMode === 'active' ? finishWorkout() : saveEditedWorkout()), 'wk-discard': wkDiscard, 'add-ex': wkAddExercise };
async function wkClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.tagName === 'INPUT' || b.tagName === 'TEXTAREA') return;
  const act = b.dataset.act;
  if (WK_PAGE_ACTS[act]) return WK_PAGE_ACTS[act]();
  const card = b.closest('[data-ex]');
  const ex = card ? wkData.exercises[+card.dataset.ex] : null;
  if (!ex) return;
  if (act === 'ex-open') return openExercise(ex.exId);
  if (act === 'add-set') return wkAddSet(ex);
  if (act === 'ex-rest') return wkExRest(ex);
  if (act === 'ex-menu') return wkExMenu(ex, card);
  if (act === 'sug') return applySug(ex, b);
  const row = b.closest('.set-row'), si = row ? +row.dataset.set : -1;
  if (si < 0) return;
  const s = ex.sets[si];
  if (act === 'set-menu') return wkSetMenu(ex, si, s);
  if (act === 'use-prev') return wkUsePrev(ex, si, s);
  if (act === 'check') checkSet(ex, +card.dataset.ex, si, row, false);
}

async function finishWorkout() {
  const a = G.active;
  const done = a.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0);
  if (!done) {
    const ok = await ask({ title: 'No has completado ninguna serie', message: 'Marca con ✓ las series que hayas hecho. ¿Quieres descartar el entreno?', ok: 'Descartar', cancel: 'Seguir', danger: true });
    if (ok) { G.active = null; saveActive(true); stopRest(); popLayer(); renderActiveBar(); gymRenderAll(); }
    return;
  }
  const pending = a.exercises.reduce((n, e) => n + e.sets.filter(s => !s.done).length, 0);
  if (pending) {
    const ok = await ask({ title: 'Terminar entreno', message: `Hay ${pending} ${pending === 1 ? 'serie sin marcar que se descartará' : 'series sin marcar que se descartarán'}.`, ok: 'Terminar', cancel: 'Seguir' });
    if (!ok) return;
  } else {
    const ok = await ask({ title: '¿Terminar el entreno?', message: `Duración: ${fmtDur(Date.now() - a.start)}.`, ok: 'Terminar', cancel: 'Seguir' });
    if (!ok) return;
  }
  const w = {
    id: a.id, title: (a.title || '').trim() || 'Entreno', routineId: a.routineId || null, start: a.start, end: Date.now(), notes: a.notes || '',
    exercises: a.exercises.map(e => ({ exId: e.exId, notes: e.notes || '', ...(e.sup ? { sup: e.sup } : {}), sets: e.sets.filter(s => s.done).map(s => ({ type: s.type, kg: s.kg || 0, reps: s.reps || 0, ...(s.km ? { km: s.km } : {}), ...(s.sec ? { sec: s.sec } : {}) })) })).filter(e => e.sets.length),
  };
  const prs = workoutPRs(w);
  await DB.put('workouts', w);
  G.workouts.push(w);
  gymDerive();
  const restByEx = new Map(a.exercises.map(e => [e.exId, e.rest]));
  G.active = null;
  await saveActive(true);
  stopRest();
  popLayer();
  renderActiveBar();
  gymRenderAll();
  // Si el de Hevy de ese rato ya había entrado, queda uno solo (hevy-clash-ui.js).
  setTimeout(() => showSummary(w, prs, restByEx).then(() => HevyClashUI.finished(w)).catch(error => console.warn('Al terminar el entreno:', error)), 280);
}

async function showSummary(w, prs, restByEx) {
  const pg = openPage();
  pg.el.innerHTML = `
    <div class="page-bar"><span></span><div class="page-bar-title center"><b>¡Entreno completado!</b></div><button class="btn btn-small btn-primary" data-x>Hecho</button></div>
    <div class="page-body">
      <div class="summary-hero">
        <div class="trophy">${prs.length ? '🏆' : '💪'}</div>
        <h2>${esc(w.title)}</h2>
        <p class="sub">${fmtWDate(w.start)}</p>
      </div>
      <div class="stats">
        <div class="card stat"><div class="label">Duración</div><div class="val">${fmtDur(w.end - w.start)}</div></div>
        <div class="card stat"><div class="label">Volumen</div><div class="val">${GymUnits.formatVolume(wVolume(w))}<small class="val-unit"> ${GymUnits.unitFor('weight')}</small></div></div>
        <div class="card stat"><div class="label">Series</div><div class="val">${wSetCount(w)}</div></div>
      </div>${window.GymPortability?.buttonHTML(w.id) || ''}
      ${prs.length ? `<h3 class="section-title">Récords nuevos</h3><div class="card list-wrap">${prs.map(p => `<div class="pr-row"><span>🏆 ${esc(exName(p.exId))}<small>${p.label}</small></span><b>${p.value}</b></div>`).join('')}</div>` : ''}
      <h3 class="section-title">Ejercicios</h3>
      <div class="card list-wrap">${w.exercises.map(e => `<div class="pr-row"><span>${esc(exName(e.exId))}<small>${nOf(workSets(e.sets).length, 'serie')} · mejor ${esc(fmtSet(bestSet(e.sets)))}</small></span></div>`).join('')}</div>
    </div>`;
  pg.el.querySelector('[data-x]').onclick = () => popLayer();
  // ¿Actualizar la rutina?
  const r = w.routineId && G.routines.find(x => x.id === w.routineId);
  if (r) {
    const sig = list => list.map(e => `${e.exId}:${e.sets.length}`).join('|');
    if (sig(r.exercises) !== sig(w.exercises)) {
      const ok = await ask({ title: `¿Actualizar «${r.name}»?`, message: 'Has cambiado ejercicios o series respecto a la rutina. ¿Guardo estos cambios en la rutina?', ok: 'Actualizar', cancel: 'No' });
      if (ok) {
        r.exercises = w.exercises.map(e => ({ exId: e.exId, rest: restByEx.get(e.exId) ?? null, ...(e.sup ? { sup: e.sup } : {}), sets: e.sets.map(s => ({ type: s.type, kg: s.kg, reps: s.reps, ...(s.km ? { km: s.km } : {}), ...(s.sec ? { sec: s.sec } : {}) })) }));
        await DB.put('routines', r);
        gymRenderAll();
        toast('Rutina actualizada');
      }
    }
  }
}
function bestSet(sets) {
  let b = sets[0];
  for (const s of workSets(sets)) if (e1rm(s.kg, s.reps) > e1rm(b.kg, b.reps) || (b.type === 'warmup')) b = s;
  return b || { kg: 0, reps: 0 };
}

async function saveEditedWorkout() {
  const d = wkData, before = G.workouts.find(x => x.id === d.id) || {};
  const w = {
    ...before,                                                          // de dónde vino (Hevy, Health Connect…) no se pierde al editar
    id: d.id, title: (d.title || '').trim() || 'Entreno', routineId: d.routineId || null, start: d.start, end: d.end, notes: d.notes || '',
    exercises: d.exercises.map(e => ({ exId: e.exId, notes: e.notes || '', ...(e.sup ? { sup: e.sup } : {}), sets: e.sets.filter(s => s.done !== false).map(s => ({ type: s.type, kg: s.kg ?? s.ph?.kg ?? 0, reps: s.reps ?? s.ph?.reps ?? 0, ...(s.km ? { km: s.km } : {}), ...(s.sec ? { sec: s.sec } : {}) })) })).filter(e => e.sets.length),
  };
  if (!w.exercises.length) return toast('El entreno no tiene ninguna serie');
  if (w.end - w.start !== before.end - before.start) delete w.hevyEst;  // la duración ya la has puesto tú
  await DB.put('workouts', w);
  G.workouts = G.workouts.filter(x => x.id !== w.id);
  G.workouts.push(w);
  gymDerive();
  popLayer();
  gymRenderAll();
  toast('Entreno guardado');
  if (curDetail) setTimeout(() => { if (curDetail) renderDetail(w.id); }, 50);
}

