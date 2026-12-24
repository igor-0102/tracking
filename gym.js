/* Tracking · entrenamiento: rutinas, entreno en curso, historial, ejercicios e importación de Hevy. */
'use strict';

/* ================= Estado y utilidades ================= */
const G = { exercises: [], routines: [], workouts: [], active: null };
let exById = new Map();
let exHist = new Map();          // exId -> [{ w, ex }] del más reciente al más antiguo

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const SET_TYPES = {
  normal: { label: 'Normal', short: '' },
  warmup: { label: 'Calentamiento', short: 'C' },
  failure: { label: 'Al fallo', short: 'F' },
  dropset: { label: 'Drop set', short: 'D' },
};
const MUSCLES = ['Pecho', 'Espalda', 'Hombros', 'Bíceps', 'Tríceps', 'Piernas', 'Glúteos', 'Core', 'Cardio', 'Otro'];
const REST_OPTIONS = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300];
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

function guessMuscle(name) {
  const n = norm(name);
  if (/peso muerto|sentadilla|pierna|prensa|aduccion|abduccion|zancada|bulgara|gemelo|femoral|cuadriceps|hack|leg /.test(n)) return 'Piernas';
  if (/hip thrust|gluteo|patada/.test(n)) return 'Glúteos';
  if (/tricep|fondos|frances|press cerrado/.test(n)) return 'Tríceps';
  if (/curl|bicep/.test(n)) return 'Bíceps';
  if (/hombro|lateral|militar|face pull|pajaro|posterior|arnold|frontal/.test(n)) return 'Hombros';
  if (/banca|pecho|apertura|cruce|pec deck|fly|flexion/.test(n)) return 'Pecho';
  if (/remo|jalon|pulldown|dominada|pull|espalda|lumbar|encogimiento/.test(n)) return 'Espalda';
  if (/abdominal|crunch|plancha|core|rueda/.test(n)) return 'Core';
  if (/correr|cinta|bici|eliptica|cardio/.test(n)) return 'Cardio';
  return 'Otro';
}

const fmtN = n => (n == null || isNaN(n) ? '' : String(Math.round(n * 100) / 100).replace('.', ','));
const fmtInt = n => Math.round(n).toLocaleString('es-ES');
const e1rm = (kg, reps) => GymCalc.e1rm(kg, reps);
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}
function fmtDur(ms) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${pad2(min % 60)} min`;
}
const fmtRest = s => (!s ? 'Sin descanso' : s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${pad2(s % 60)}`);
const localISO = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const fmtWDate = ms => cap(fmtD(F.wdDayMon, localISO(ms))) + (new Date(ms).getFullYear() !== new Date().getFullYear() ? ' ' + new Date(ms).getFullYear() : '');
const exName = id => (exById.get(id) || { name: 'Ejercicio borrado' }).name;
const workSets = sets => sets.filter(s => s.type !== 'warmup');
const setVol = s => (s.kg || 0) * (s.reps || 0);
const wVolume = w => w.exercises.reduce((a, e) => a + workSets(e.sets).reduce((b, s) => b + setVol(s), 0), 0);
const wSetCount = w => w.exercises.reduce((a, e) => a + workSets(e.sets).length, 0);
const fmtSet = s => {
  return GymUnits.fmtSet(s);
};

/* ================= Carga y guardado ================= */
async function gymLoad() {
  const [ex, ro, wo, act] = await Promise.all([DB.all('exercises'), DB.all('routines'), DB.all('workouts'), DB.getKey('active')]);
  G.exercises = ex || [];
  G.routines = ro || [];
  G.workouts = wo || [];
  G.active = act || null;
  gymDerive();
}
function gymDerive() {
  exById = new Map(G.exercises.map(e => [e.id, e]));
  G.workouts.sort((a, b) => b.start - a.start);
  G.routines.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  exHist = new Map();
  for (const w of G.workouts) for (const ex of w.exercises) {
    if (!exHist.has(ex.exId)) exHist.set(ex.exId, []);
    exHist.get(ex.exId).push({ w, ex });
  }
}
let activeSaveTimer = 0;
function saveActive(now = false) {
  clearTimeout(activeSaveTimer);
  const run = () => DB.putKey('active', G.active ? JSON.parse(JSON.stringify(G.active)) : null).catch(() => {});
  if (now) return run();
  activeSaveTimer = setTimeout(run, 250);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && G.active) saveActive(true); });

function findOrCreateExercise(name) {
  const n = norm(name);
  let e = G.exercises.find(x => norm(x.name) === n);
  if (!e) {
    e = { id: uid(), name: name.trim(), muscle: guessMuscle(name), rest: null };
    G.exercises.push(e);
    exById.set(e.id, e);
    DB.put('exercises', e);
  }
  return e;
}

/* ================= Récords ================= */
function bests(exId, before = Infinity, excludeId = null) {
  const b = { kg: 0, e1: 0, vol: 0, reps: 0, n: 0 };
  for (const { w, ex } of exHist.get(exId) || []) {
    if (w.start >= before || w.id === excludeId) continue;
    b.n++;
    for (const s of workSets(ex.sets)) {
      b.kg = Math.max(b.kg, s.kg || 0);
      b.e1 = Math.max(b.e1, e1rm(s.kg, s.reps));
      b.vol = Math.max(b.vol, setVol(s));
      b.reps = Math.max(b.reps, s.reps || 0);
    }
  }
  return b;
}
function workoutPRs(w) {
  const out = [];
  for (const ex of w.exercises) {
    const prev = bests(ex.exId, w.start, w.id);
    if (!prev.n) continue;
    let kg = 0, e1 = 0, vol = 0;
    for (const s of workSets(ex.sets)) { kg = Math.max(kg, s.kg || 0); e1 = Math.max(e1, e1rm(s.kg, s.reps)); vol = Math.max(vol, setVol(s)); }
    if (kg > prev.kg && prev.kg > 0) out.push({ exId: ex.exId, label: 'Peso máximo', value: `${GymUnits.formatWeight(kg)} ${GymUnits.unitFor('weight')}` });
    if (e1 > prev.e1 + 0.01 && prev.e1 > 0) out.push({ exId: ex.exId, label: '1RM estimado', value: `${GymUnits.formatWeight(Math.round(e1 * 10) / 10)} ${GymUnits.unitFor('weight')}` });
    else if (vol > prev.vol && prev.vol > 0) out.push({ exId: ex.exId, label: 'Mejor serie (volumen)', value: `${GymUnits.formatWeight(vol)} ${GymUnits.unitFor('weight')}` });
  }
  return out;
}

/* ================= Páginas a pantalla completa ================= */
let pageCount = 0;
function openPage(cls = '') {
  const el = document.createElement('div');
  el.className = 'page ' + cls;
  document.body.appendChild(el);
  lockBody();
  pageCount++;
  document.body.classList.add('page-open');
  requestAnimationFrame(() => el.classList.add('open'));
  const page = { el, onClose: null };
  pushLayer(() => {
    el.classList.remove('open');
    unlockBody();
    pageCount = Math.max(0, pageCount - 1);
    if (!pageCount) document.body.classList.remove('page-open');
    setTimeout(() => el.remove(), 230);
    if (page.onClose) page.onClose();
  });
  return page;
}
const backIcon = '<span class="sr-only">Volver</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const downIcon = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const dotsIcon = '<span class="sr-only">Más opciones</span><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/></svg>';
const checkIcon = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const chevIcon = '<svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* ================= Panel genérico: menús y selectores ================= */
const genSheet = $('#sheet-gen');
function actionSheet(title, items) {
  return new Promise(res => {
    let result = null;
    genSheet.innerHTML = `<div class="grabber"></div>${title ? `<h2>${esc(title)}</h2>` : ''}<div class="action-list">${items.map((it, i) =>
      `<button class="action-item${it.danger ? ' danger' : ''}${it.on ? ' on' : ''}" data-i="${i}">${esc(it.label)}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('')}</div>`;
    genSheet.onclick = e => {
      const b = e.target.closest('[data-i]');
      if (!b) return;
      result = items[+b.dataset.i].value;
      closeSheet();
    };
    openSheet(genSheet, () => { genSheet.onclick = null; res(result); });
  });
}

// Buscador de ejercicios (tus ejercicios + catálogo): gym-exercise-picker.js
function pickExercises(opts) { return window.GymExercisePicker.pickExercises(opts); }

async function pickRest(current) {
  const v = await actionSheet('Descanso', REST_OPTIONS.map(s => ({ label: fmtRest(s), value: s, on: s === current })));
  return v;
}

function plateCalc(initial) {
  genSheet.innerHTML = `<div class="grabber"></div><h2>Calculadora de discos</h2>
    <div class="weight-input"><input id="pc-kg" type="text" inputmode="decimal" placeholder="0" value="${initial ? GymUnits.formatWeight(initial) : ''}"><span>${GymUnits.unitFor('weight')}</span></div>
    <div class="seg seg-block" id="pc-bar" style="margin-top:12px">${[20, 15, 10, 0].map(b => `<button data-bar="${b}" class="${S.bar === b ? 'on' : ''}">${b ? `Barra ${GymUnits.formatWeight(b)} ${GymUnits.unitFor('weight')}` : 'Sin barra'}</button>`).join('')}</div>
    <div id="pc-out" class="plates-out"></div>`;
  const out = $('#pc-out', genSheet), inp = $('#pc-kg', genSheet);
  const calc = () => {
    const total = GymUnits.parseWeight(inp.value);
    if (isNaN(total) || total <= 0) { out.innerHTML = '<p class="fine center">Escribe el peso total.</p>'; return; }
    let side = (total - S.bar) / 2;
    if (side < 0) { out.innerHTML = `<p class="fine center">Menos que la barra (${GymUnits.formatWeight(S.bar)} ${GymUnits.unitFor('weight')}).</p>`; return; }
    const used = [];
    for (const p of PLATES) while (side >= p - 1e-9) { used.push(p); side = Math.round((side - p) * 1000) / 1000; }
    out.innerHTML = `<div class="label center">En cada lado</div><div class="plates">${used.length ? used.map(p => `<span class="plate p${String(p).replace('.', '_')}">${GymUnits.formatWeight(p)}</span>`).join('') : '<span class="fine">Solo la barra</span>'}</div>
      ${side > 0 ? `<p class="fine center">Sobran ${GymUnits.formatWeight(side * 2)} ${GymUnits.unitFor('weight')} que no salen con discos normales.</p>` : ''}`;
  };
  inp.addEventListener('input', calc);
  $('#pc-bar', genSheet).onclick = e => {
    const b = e.target.closest('[data-bar]');
    if (!b) return;
    S.bar = +b.dataset.bar; saveSettings();
    $$('#pc-bar button', genSheet).forEach(x => x.classList.toggle('on', x === b));
    calc(); renderGymSettings();
  };
  genSheet.onclick = null;
  calc();
  openSheet(genSheet);
}

/* ================= Empezar entreno ================= */
function prevSetsFor(exId, excludeId) {
  for (const { w, ex } of exHist.get(exId) || []) if (w.id !== excludeId) return ex.sets;
  return null;
}
function newActiveEx(exId, templateSets) {
  const prev = prevSetsFor(exId) || [];
  const base = templateSets && templateSets.length ? templateSets : (prev.length ? prev : [{ type: 'normal' }, { type: 'normal' }, { type: 'normal' }]);
  return {
    uid: uid(), exId, notes: '', rest: (exById.get(exId) || {}).rest ?? null,
    sets: base.map((s, i) => ({ type: s.type || 'normal', kg: null, reps: null, done: false, ph: { kg: (prev[i] || s).kg ?? null, reps: (prev[i] || s).reps ?? null, km: (prev[i] || s).km ?? null, sec: (prev[i] || s).sec ?? null } })),
  };
}
async function startWorkout({ routine = null, from = null } = {}) {
  if (G.active) {
    const ok = await ask({ title: 'Ya tienes un entreno en curso', message: `«${G.active.title}» sigue abierto. ¿Quieres continuarlo?`, ok: 'Continuar', cancel: 'Cancelar' });
    if (ok) openActive();
    return;
  }
  const src = routine || from;
  G.active = {
    id: uid(), title: src ? (routine ? routine.name : from.title) : 'Entreno', routineId: routine ? routine.id : (from && from.routineId) || null,
    start: Date.now(), notes: '', restEnd: 0, restTotal: 0,
    exercises: src ? src.exercises.filter(e => exById.has(e.exId)).map(e => {
      const a = newActiveEx(e.exId, e.sets);
      if (e.rest != null) a.rest = e.rest; if (e.sup) a.sup = e.sup;
      return a;
    }) : [],
  };
  saveActive(true);
  renderActiveBar();
  openActive();
}
async function gymStartMenu() {
  if (G.active) return openActive();
  const items = G.routines.map(r => ({ label: r.name, sub: nOf(r.exercises.length, 'ejercicio'), value: { routine: r } }));
  const last = G.workouts[0];
  if (last) items.push({ label: 'Repetir último entreno', sub: `${last.title} · ${fmtWDate(last.start)}`, value: { from: last } });
  items.push({ label: 'Entreno vacío', sub: 'Añade los ejercicios sobre la marcha', value: {} });
  const v = await actionSheet('Empezar entrenamiento', items);
  if (v) startWorkout(v);
}

/* Entreno en curso / edición: gym-workout.js */

/* ================= Descanso ================= */
let audioCtx = null;
function beep() {
  if (!S.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    [0, 0.25, 0.5].forEach((d, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2);
      o.connect(g).connect(audioCtx.destination);
      o.start(t + d); o.stop(t + d + 0.22);
    });
  } catch (_) {}
}
// startRest, stopRest y tick están en gym-plus.js (temporizador o cronómetro).

function renderActiveBar() {
  const bar = $('#active-bar');
  const show = !!G.active && !wkPage;
  bar.hidden = !show;
  document.body.classList.toggle('has-active', show);
  if (G.active) $('#ab-title').textContent = G.active.title || 'Entreno';
  const t = $('#ba-gym-title'), sub = $('#ba-gym-sub');
  if (t) {
    if (G.active) { t.textContent = 'Continuar entrenamiento'; sub.innerHTML = `${esc(G.active.title)} · <span data-clock></span>`; }
    else { t.textContent = 'Empezar entrenamiento'; sub.textContent = G.routines.length ? 'Elige una rutina o empieza vacío' : 'Empieza vacío o crea una rutina'; }
  }
  tick();
}
$('#active-bar').addEventListener('click', openActive);

/* ================= Pestaña Entreno ================= */
function gymRenderAll() {
  renderRoutines(); window.HealthWriteUI?.later();
  renderGymHistory();
  renderExList();
  renderInicio();
  renderGymSettings();
  renderActiveBar();
  showGymView(['historial', 'ejercicios', 'correr'].includes(S.gymView) ? S.gymView : 'rutinas', false);
}
function showGymView(v, save = true) {
  S.gymView = v;
  $$('#gym-seg button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  ['rutinas', 'historial', 'ejercicios', 'buscar', 'correr'].forEach(k => { $('#gym-' + k).hidden = k !== v; }); if (v === 'correr') window.RunUI?.render();
  if (save) saveSettings();
}
$$('#gym-seg button').forEach(b => b.addEventListener('click', () => showGymView(b.dataset.view)));

function renderRoutines() {
  const box = $('#gym-rutinas');
  const last = G.workouts[0];
  let html = `<div class="gym-actions">
    <button class="btn btn-primary btn-block" data-g="empty">Entrenar sin rutina</button>
    ${last ? `<button class="btn btn-ghost btn-block" data-g="repeat"><span>Repetir último: <b>${esc(last.title)}</b> · ${fmtWDate(last.start)}</span></button>` : ''}${window.HevyTextUI?.buttonHTML() || ''}
  </div>${window.DeloadUI?.html() || ''}
  <div class="card-head" style="margin-top:20px"><h2>Mis rutinas</h2><button class="link" data-g="new">＋ Nueva</button></div>${window.RoutineTemplatesUI?.buttonHTML() || ''}`;
  if (!G.routines.length) html += `<div class="card empty-card"><p>Aún no tienes rutinas. Una rutina guarda tus ejercicios y series para repetirlos con un toque.</p><button class="btn btn-secondary btn-block" data-g="new">Crear rutina</button><button class="btn btn-ghost btn-block" data-action="import-file">Importar CSV de Hevy</button></div>`;
  html += G.routines.map(r => {
    const sets = r.exercises.reduce((a, e) => a + e.sets.length, 0);
    const lastR = G.workouts.find(w => w.routineId === r.id);
    return `<div class="card routine" data-rid="${r.id}">
      <div class="routine-head"><div><h3>${esc(r.name)}</h3><small class="sub">${nOf(r.exercises.length, 'ejercicio')} · ${nOf(sets, 'serie')}${lastR ? ` · último ${fmtD(F.dayMon, localISO(lastR.start))}` : ''}${window.RoutineDuration ? ` · ${RoutineDuration.text(RoutineDuration.estimate(G.workouts, r.id))}`.replace(/ · $/, '') : ''}</small></div>
      <button class="icon-btn icon-btn-sm" data-g="rmenu">${dotsIcon}</button></div>
      <p class="routine-ex">${r.exercises.map(e => esc(exName(e.exId))).join(' · ')}</p>
      <button class="btn btn-secondary btn-block btn-small" data-g="start">Empezar</button>
    </div>`;
  }).join('');
  box.innerHTML = html;
}
$('#gym-rutinas').addEventListener('click', async e => {
  const b = e.target.closest('[data-g]');
  if (!b) return;
  const g = b.dataset.g;
  const r = G.routines.find(x => x.id === (b.closest('[data-rid]') || {}).dataset?.rid);
  if (g === 'empty') startWorkout();
  else if (g === 'repeat') startWorkout({ from: G.workouts[0] });
  else if (g === 'new') editRoutine(null);
  else if (g === 'start' && r) startWorkout({ routine: r });
  else if (g === 'rmenu' && r) {
    const v = await actionSheet(r.name, [
      { label: 'Editar', value: 'edit' }, { label: 'Duplicar', value: 'dup' },
      ...(G.routines.indexOf(r) > 0 ? [{ label: 'Subir', value: 'up' }] : []),
      { label: 'Borrar', value: 'del', danger: true },
    ]);
    if (v === 'edit') editRoutine(r);
    else if (v === 'dup') { const c = JSON.parse(JSON.stringify(r)); c.id = uid(); c.name += ' (copia)'; c.order = G.routines.length; G.routines.push(c); await DB.put('routines', c); gymDerive(); gymRenderAll(); }
    else if (v === 'up') {
      const i = G.routines.indexOf(r);
      [G.routines[i - 1], G.routines[i]] = [G.routines[i], G.routines[i - 1]];
      G.routines.forEach((x, k) => { x.order = k; });
      await DB.putMany('routines', G.routines); gymDerive(); gymRenderAll();
    } else if (v === 'del') {
      const ok = await ask({ title: `¿Borrar «${r.name}»?`, message: 'Los entrenos ya hechos con esta rutina no se borran.', ok: 'Borrar', cancel: 'Cancelar', danger: true });
      if (!ok) return;
      G.routines = G.routines.filter(x => x !== r); await DB.del('routines', r.id); gymDerive(); gymRenderAll(); toast('Rutina borrada');
    }
  }
});

/* --- Editor de rutinas --- */
function routineExHTML(e, i, n) {
  return `<div class="card r-ex" data-i="${i}">
    <div class="ex-head"><b>${esc(exName(e.exId))}</b>
      <span class="r-tools">
        <button class="icon-btn icon-btn-sm" data-r="up" aria-label="Subir ejercicio" ${i ? '' : 'disabled'}>↑</button>
        <button class="icon-btn icon-btn-sm" data-r="down" aria-label="Bajar ejercicio" ${i < n - 1 ? '' : 'disabled'}>↓</button>
        <button class="icon-btn icon-btn-sm danger" data-r="del" aria-label="Quitar ejercicio">✕</button>
      </span></div>
    <div class="r-row"><span>Series</span><span class="stepper"><button data-r="minus" aria-label="Una serie menos">−</button><b>${e.sets.length}</b><button data-r="plus" aria-label="Una serie más">＋</button></span></div>
    <div class="r-row"><span>Descanso</span><button class="pill-btn" data-r="rest">${fmtRest(e.rest ?? (exById.get(e.exId) || {}).rest ?? S.rest)}</button></div>
  </div>`;
}
async function routineSave(data) {
  data.name = data.name.trim();
  if (!data.name) return toast('Ponle un nombre a la rutina');
  if (!data.exercises.length) return toast('Añade al menos un ejercicio');
  G.routines = G.routines.filter(x => x.id !== data.id);
  G.routines.push(data);
  await DB.put('routines', data);
  gymDerive(); gymRenderAll(); popLayer(); toast('Rutina guardada');
}
async function routineAddExercises(data) {
  const ids = await pickExercises();
  if (!ids) return false;
  const blank = () => ({ type: 'normal', kg: null, reps: null });
  ids.forEach(id => {
    const prev = prevSetsFor(id);
    data.exercises.push({ exId: id, rest: null, sets: prev ? prev.map(s => ({ type: s.type, kg: s.kg, reps: s.reps })) : [blank(), blank(), blank()] });
  });
  return true;
}
// Botones de un ejercicio de la rutina; devuelve true si hay que redibujar.
async function routineExAction(a, data, i) {
  const ex = data.exercises[i];
  if (!ex) return false;
  if (a === 'up' || a === 'down') { const j = a === 'up' ? i - 1 : i + 1; [data.exercises[i], data.exercises[j]] = [data.exercises[j], data.exercises[i]]; }
  else if (a === 'del') data.exercises.splice(i, 1);
  else if (a === 'plus') ex.sets.push({ ...(ex.sets[ex.sets.length - 1] || { type: 'normal', kg: null, reps: null }) });
  else if (a === 'minus') { if (ex.sets.length > 1) ex.sets.pop(); }
  else if (a === 'rest') { const v = await pickRest(ex.rest ?? S.rest); if (v == null) return false; ex.rest = v; }
  else return false;
  return true;
}
function editRoutine(r) {
  const data = r ? JSON.parse(JSON.stringify(r)) : { id: uid(), name: '', order: G.routines.length, exercises: [] };
  const pg = openPage();
  const draw = () => {
    pg.el.innerHTML = `
      <div class="page-bar">
        <button class="icon-btn" data-r="cancel">${backIcon}</button>
        <div class="page-bar-title"><b>${r ? 'Editar rutina' : 'Nueva rutina'}</b></div>
        <button class="btn btn-small btn-primary" data-r="save">Guardar</button>
      </div>
      <div class="page-body">
        <input class="big-name" id="r-name" placeholder="Nombre de la rutina" value="${esc(data.name)}">
        ${data.exercises.map((e, i) => routineExHTML(e, i, data.exercises.length)).join('')}
        <button class="btn btn-secondary btn-block" data-r="add">＋ Añadir ejercicios</button>
        <div style="height:60px"></div>
      </div>`;
  };
  draw();
  pg.el.addEventListener('input', e => { if (e.target.id === 'r-name') data.name = e.target.value; });
  pg.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    const a = b.dataset.r, i = +((b.closest('[data-i]') || {}).dataset?.i ?? -1);
    if (a === 'cancel') return popLayer();
    if (a === 'save') return routineSave(data);
    if (a === 'add' ? await routineAddExercises(data) : await routineExAction(a, data, i)) draw();
  });
}

/* --- Historial y estadísticas --- */
let histLimit = 30;
function weekStartMs(ms) {
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}
function renderGymHistory() {
  const box = $('#gym-hist-list');
  if (!G.workouts.length) { box.innerHTML = '<p class="fine center" style="margin-top:30px">Aún no hay entrenos. ¡Empieza el primero!</p>'; return; }
  // Últimas 12 semanas
  const nowW = weekStartMs(Date.now());
  const weeks = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(nowW); d.setDate(d.getDate() - i * 7); weeks.push({ t: d.getTime(), n: 0, vol: 0, dur: 0 }); }
  for (const w of G.workouts) {
    const ws = weekStartMs(w.start);
    const k = weeks.find(x => x.t === ws);
    if (k) { k.n++; k.vol += wVolume(w); k.dur += (w.end - w.start) / 60000; }
    if (ws < weeks[0].t) break;
  }
  const metric = S.gymStat || 'count';
  const val = x => (metric === 'count' ? x.n : metric === 'vol' ? x.vol : x.dur);
  const max = Math.max(1, ...weeks.map(val));
  const fmtV = v => (metric === 'count' ? String(v) : metric === 'vol' ? GymUnits.compactWeight(v) : (v >= 60 ? `${Math.floor(v / 60)}h${pad2(Math.round(v % 60))}` : `${Math.round(v)}m`));
  const thisW = weeks[weeks.length - 1];
  let html = `<div class="card">
    <div class="card-head"><h2>Últimas 12 semanas</h2></div>
    <div class="seg seg-small seg-block" id="stat-seg"><button data-st="count" class="${metric === 'count' ? 'on' : ''}">Entrenos</button><button data-st="vol" class="${metric === 'vol' ? 'on' : ''}">Volumen</button><button data-st="dur" class="${metric === 'dur' ? 'on' : ''}">Tiempo</button></div>
    <div class="bars">${weeks.map(x => `<div class="bar-col"><small>${val(x) ? fmtV(val(x)) : ''}</small><div class="bar" style="height:${(val(x) / max * 100).toFixed(1)}%"></div><span>${new Date(x.t).getDate()}/${new Date(x.t).getMonth() + 1}</span></div>`).join('')}</div>
    <p class="fine center">Esta semana: <b>${thisW.n}</b> ${thisW.n === 1 ? 'entreno' : 'entrenos'} · ${GymUnits.formatWeight(thisW.vol)} ${GymUnits.unitFor('weight')}</p>
  </div>`;
  html += calendarHTML() + muscleHTML();
  let month = '';
  const list = G.workouts.slice(0, histLimit);
  for (const w of list) {
    const m = localISO(w.start).slice(0, 7);
    if (m !== month) { html += `<div class="month-head"><span>${cap(fmtD(F.monYear, m + '-01'))}</span></div>`; month = m; }
    html += `<button class="card wk-item" data-wid="${w.id}">
      <div class="wk-item-head"><b>${esc(w.title)}</b><small>${fmtWDate(w.start)}</small></div>
      <div class="wk-item-stats"><span>⏱ ${fmtDur(w.end - w.start)}</span><span>🏋️ ${GymUnits.formatWeight(wVolume(w))} ${GymUnits.unitFor('weight')}</span><span>${nOf(wSetCount(w), 'serie')}</span></div>
      <div class="wk-item-ex">${w.exercises.slice(0, 4).map(e => `${workSets(e.sets).length}× ${esc(exName(e.exId))}`).join('<br>')}${w.exercises.length > 4 ? `<br><span class="sub">+${w.exercises.length - 4} más</span>` : ''}</div>
    </button>`;
  }
  if (G.workouts.length > histLimit) html += `<button class="btn btn-ghost btn-block" data-more>Ver más (${G.workouts.length - histLimit})</button>`;
  box.innerHTML = html;
}
$('#gym-historial').addEventListener('click', e => {
  const st = e.target.closest('[data-st]');
  if (st) { S.gymStat = st.dataset.st; saveSettings(); renderGymHistory(); return; }
  if (e.target.closest('[data-more]')) { histLimit += 50; renderGymHistory(); return; }
  const it = e.target.closest('[data-wid]');
  if (it) openWorkoutDetail(it.dataset.wid);
});

/* --- Detalle de un entreno --- */
let curDetail = null;
function openWorkoutDetail(id) {
  const pg = openPage();
  curDetail = pg;
  pg.onClose = () => { curDetail = null; };
  renderDetail(id);
  pg.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const w = G.workouts.find(x => x.id === pg.wid);
    if (!w) return;
    const a = b.dataset.d;
    if (a === 'back') popLayer();
    else if (a === 'ex') openExercise(b.dataset.ex);
    else if (a === 'repeat') { popLayer(); setTimeout(() => startWorkout({ from: w }), 260); }
    else if (a === 'edit') {
      const copy = JSON.parse(JSON.stringify(w));
      copy.exercises = copy.exercises.map(e => ({ uid: uid(), exId: e.exId, notes: e.notes, rest: null, sup: e.sup || null, sets: e.sets.map(s => ({ ...s, done: true, ph: {} })) }));
      openWorkoutEditor(copy, 'edit');
    } else if (a === 'del') {
      const ok = await ask({ title: '¿Borrar este entreno?', message: `${w.title} · ${fmtWDate(w.start)}`, ok: 'Borrar', cancel: 'Cancelar', danger: true });
      if (!ok) return;
      await DB.del('workouts', w.id);
      G.workouts = G.workouts.filter(x => x !== w); gymDerive(); gymRenderAll(); popLayer();
      toast('Entreno borrado', { action: 'Deshacer', ms: 6000, onAction: async () => { await DB.put('workouts', w); G.workouts.push(w); gymDerive(); gymRenderAll(); toast('Entreno restaurado'); } });
    }
  });
}
function renderDetail(id) {
  const pg = curDetail;
  const w = G.workouts.find(x => x.id === id);
  if (!pg || !w) return;
  pg.wid = id;
  const prs = workoutPRs(w);
  const prSet = new Set(prs.map(p => p.exId));
  pg.el.innerHTML = `
    <div class="page-bar">
      <button class="icon-btn" data-d="back">${backIcon}</button>
      <div class="page-bar-title"><b>${esc(w.title)}</b><small>${cap(fmtD(F.dayMonYear, localISO(w.start)))} · ${new Date(w.start).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}</small></div>
      <button class="btn btn-small btn-ghost" data-d="edit">Editar</button>
    </div>
    <div class="page-body">
      <div class="stats">
        <div class="card stat"><div class="label">Duración</div><div class="val">${fmtDur(w.end - w.start)}</div></div>
        <div class="card stat"><div class="label">Volumen</div><div class="val">${GymUnits.formatWeight(wVolume(w))}<small class="val-unit"> ${GymUnits.unitFor('weight')}</small></div></div>
        <div class="card stat"><div class="label">Récords</div><div class="val">${prs.length ? '🏆 ' + prs.length : '—'}</div></div>
      </div>${window.HealthNote?.detailHTML(w) || ''}
      ${w.exercises.map(e => `<div class="card ex-detail">
        <button class="ex-name" data-d="ex" data-ex="${e.exId}">${esc(exName(e.exId))}${prSet.has(e.exId) ? ' 🏆' : ''}</button>
        ${e.notes ? `<p class="sub">${esc(e.notes)}</p>` : ''}
        ${e.sets.map((s, i) => `<div class="det-set"><span class="set-lbl t-${s.type}">${setLabel(e, i)}</span><span>${esc(fmtSet(s))}</span>${s.type !== 'warmup' && s.kg && s.reps ? `<small class="sub">1RM ≈ ${GymUnits.formatWeight(Math.round(e1rm(s.kg, s.reps)))} ${GymUnits.unitFor('weight')}</small>` : '<small></small>'}</div>`).join('')}
      </div>`).join('')}
      ${window.GymPortability?.buttonHTML(w.id) || ''}<button class="btn btn-secondary btn-block" data-d="repeat">Repetir este entreno</button>
      <button class="btn btn-danger-ghost btn-block" data-d="del">Borrar entreno</button>
      <div style="height:40px"></div>
    </div>`;
}

/* --- Ejercicios --- */
function renderExList() {
  const box = $('#ex-list');
  const q = norm($('#ex-search').value || '');
  const items = G.exercises.filter(e => !q || norm(e.name).includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  if (!G.exercises.length) { box.innerHTML = '<p class="fine center" style="margin-top:30px">Aún no hay ejercicios. Se crean al hacer entrenos o al importar de Hevy.</p>'; return; }
  box.innerHTML = `<div class="card list-wrap">${items.map(e => {
    const h = exHist.get(e.id) || [];
    return `<button class="hist-row" data-exid="${e.id}">${window.ExerciseThumb?.byId(e.id) || ''}<span class="hist-date">${esc(e.name)}<small>${esc(window.ExerciseMuscleGuess?.label(e) ?? e.muscle ?? '')}</small></span><span class="sub">${h.length ? `${h.length} ${h.length === 1 ? 'vez' : 'veces'}` : ''}</span>${chevIcon}</button>`;
  }).join('') || '<p class="fine center">Nada coincide.</p>'}</div>
  <button class="btn btn-ghost btn-block" data-newex style="margin-top:12px">＋ Crear ejercicio</button>`;
}
$('#ex-search').addEventListener('input', renderExList);
$('#ex-list').addEventListener('click', async e => {
  if (e.target.closest('[data-newex]')) {
    const ids = await pickExercises({ multi: false, title: 'Crear ejercicio' });
    if (ids) { renderExList(); openExercise(ids[0]); }
    return;
  }
  const b = e.target.closest('[data-exid]');
  if (b) openExercise(b.dataset.exid);
});

// Ficha de un ejercicio (openExercise): gym-exercise-page.js

function promptText(title, value = '') {
  return new Promise(res => {
    let result = null;
    genSheet.innerHTML = `<div class="grabber"></div><h2>${esc(title)}</h2>
      <input class="big-name" id="pt-in" value="${esc(value)}">
      <button class="btn btn-primary btn-block" id="pt-ok">Guardar</button>`;
    genSheet.onclick = null;
    $('#pt-ok', genSheet).onclick = () => { result = $('#pt-in', genSheet).value; closeSheet(); };
    openSheet(genSheet, () => res(result));
    setTimeout(() => $('#pt-in', genSheet).focus(), 50);
  });
}

async function mergeExercises(fromId, toId) {
  const touched = [];
  for (const w of G.workouts) {
    let ch = false;
    const out = [];
    for (const e of w.exercises) {
      if (e.exId === fromId) { e.exId = toId; ch = true; }
      const prevSame = out.find(o => o.exId === e.exId);
      if (prevSame && e.exId === toId) { prevSame.sets.push(...e.sets); ch = true; } else out.push(e);
    }
    if (ch) { w.exercises = out; touched.push(w); }
  }
  for (const r of G.routines) r.exercises.forEach(e => { if (e.exId === fromId) e.exId = toId; });
  if (G.active) G.active.exercises.forEach(e => { if (e.exId === fromId) e.exId = toId; });
  await DB.putMany('workouts', touched);
  await DB.putMany('routines', G.routines);
  await DB.del('exercises', fromId);
  G.exercises = G.exercises.filter(e => e.id !== fromId);
  gymDerive(); gymRenderAll();
}
async function deleteExercise(id) {
  const touched = [];
  for (const w of G.workouts) if (w.exercises.some(e => e.exId === id)) { w.exercises = w.exercises.filter(e => e.exId !== id); touched.push(w); }
  const empty = touched.filter(w => !w.exercises.length);
  for (const w of empty) await DB.del('workouts', w.id);
  G.workouts = G.workouts.filter(w => w.exercises.length);
  await DB.putMany('workouts', touched.filter(w => w.exercises.length));
  for (const r of G.routines) r.exercises = r.exercises.filter(e => e.exId !== id);
  await DB.putMany('routines', G.routines);
  await DB.del('exercises', id);
  G.exercises = G.exercises.filter(e => e.id !== id);
  gymDerive(); gymRenderAll();
}

/* Inicio: home.js (renderInicio) */

/* ================= Ajustes de entreno ================= */
function renderGymSettings() {
  $('#set-rest').textContent = fmtRest(S.rest);
  $('#set-sound').checked = S.sound !== false;
  $('#set-bar').textContent = S.bar ? `${GymUnits.formatWeight(S.bar)} ${GymUnits.unitFor('weight')}` : 'Sin barra';
  renderRestModeSetting(); GymUnits.updateControls(); window.ExerciseBankPicker?.renderSetting();
}
$('#set-rest').addEventListener('click', async () => { const v = await pickRest(S.rest); if (v != null) { S.rest = v; saveSettings(); renderGymSettings(); } });
$('#set-sound').addEventListener('change', e => { S.sound = e.target.checked; saveSettings(); if (S.sound) beep(); });
$('#set-bar').addEventListener('click', async () => {
  const v = await actionSheet('Barra', [20, 15, 10, 0].map(b => ({ label: b ? `${GymUnits.formatWeight(b)} ${GymUnits.unitFor('weight')}` : 'Sin barra', value: b, on: S.bar === b })));
  if (v != null) { S.bar = v; saveSettings(); renderGymSettings(); }
});

/* ================= Copias de seguridad ================= */
function gymBackupData() {
  return { exercises: G.exercises, routines: G.routines, workouts: G.workouts };
}
async function gymImportBackup(d) {
  const ex = (d.exercises || []).filter(e => e && e.id && e.name);
  const ro = (d.routines || []).filter(r => r && r.id && Array.isArray(r.exercises));
  const wo = (d.workouts || []).filter(w => w && w.id && Array.isArray(w.exercises) && w.start);
  await DB.putMany('exercises', ex);
  await DB.putMany('routines', ro);
  await DB.putMany('workouts', wo);
  const up = (arr, list) => { const m = new Map(arr.map(x => [x.id, x])); list.forEach(x => m.set(x.id, x)); return [...m.values()]; };
  G.exercises = up(G.exercises, ex);
  G.routines = up(G.routines, ro);
  G.workouts = up(G.workouts, wo);
  gymDerive();
}
async function gymWipe() {
  await Promise.all(['exercises', 'routines', 'workouts'].map(s => DB.clear(s)));
  await DB.putKey('active', null);
  G.exercises = []; G.routines = []; G.workouts = []; G.active = null;
  stopRest();
  gymDerive();
}

/* Importar CSV de Hevy: gym-hevy.js */
