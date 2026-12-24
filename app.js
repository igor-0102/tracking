/* Tracking · registro de peso. Todo se guarda en este dispositivo (IndexedDB). */
'use strict';

const APP_VERSION = '3.19.0';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ================= Fechas ================= */
const DAY = 864e5;
const pad2 = n => String(n).padStart(2, '0');
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function isoToIdx(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY);
}
function idxToISO(i) {
  const d = new Date(i * DAY);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
const isoToDMY = iso => { const [y, m, d] = iso.split('-'); return `${d}-${m}-${y}`; };
const weekday = idx => ((idx + 4) % 7 + 7) % 7; // 0 = domingo
const dtf = (o, f = null) => ({ format: d => (f ||= new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...o })).format(d) });   // se crea al usarse
const F = {
  wdDayMon: dtf({ weekday: 'short', day: 'numeric', month: 'short' }),
  wdDay: dtf({ weekday: 'short', day: 'numeric' }),
  wd: dtf({ weekday: 'short' }),
  dayMonYear: dtf({ day: 'numeric', month: 'short', year: 'numeric' }),
  dayMon: dtf({ day: 'numeric', month: 'short' }),
  day: dtf({ day: 'numeric' }),
  monYear: dtf({ month: 'long', year: 'numeric' }),
  mon: dtf({ month: 'short' }),
  longDate: dtf({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  tip: dtf({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }),
};
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const nOf = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;   // 1 serie · 3 series
const fmtD = (f, iso) => f.format(new Date(isoToIdx(iso) * DAY)).replace(/\./g, '');
const fmtDi = (f, idx) => f.format(new Date(idx * DAY)).replace(/\./g, '');

/* ================= Números ================= */
function fmtKg(n) {
  const r = Math.round(n * 100) / 100;
  const oneDec = Math.abs(r * 10 - Math.round(r * 10)) < 1e-6;
  return (oneDec ? r.toFixed(1) : r.toFixed(2)).replace('.', ',');
}
const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
function fmtSigned(n, dec = 1) {
  const f = 10 ** dec;
  const r = Math.round(n * f) / f;
  const s = Math.abs(r).toFixed(dec).replace('.', ',');
  if (r === 0) return '±' + s;
  return (r > 0 ? '+' : '−') + s;
}
function parseKg(str) {
  const s = String(str).trim().replace(/\s+/g, '').replace(',', '.');
  if (!/^\d{1,3}(\.\d{0,2})?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100) / 100;
}

/* ================= Base de datos ================= */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('tracking', 4);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'date' });
        if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
        for (const st of ['exercises', 'routines', 'workouts', 'diets', 'foods', 'templates', 'measures']) {
          if (!db.objectStoreNames.contains(st)) db.createObjectStore(st, { keyPath: 'id' });
        }
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  run(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode);
      let req;
      try { req = fn(t.objectStore(store)); } catch (e) { rej(e); return; }
      t.oncomplete = () => {
        if (mode === 'readwrite' && typeof scheduleAutoBackup === 'function') scheduleAutoBackup();
        res(req && 'result' in req ? req.result : undefined);
      };
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  },
  allEntries() { return this.run('entries', 'readonly', s => s.getAll()); },
  putEntry(e) { return this.run('entries', 'readwrite', s => s.put(e)); },
  putEntries(list) { return this.run('entries', 'readwrite', s => { list.forEach(e => s.put(e)); }); },
  delEntry(date) { return this.run('entries', 'readwrite', s => s.delete(date)); },
  replaceEntries(list) { return this.run('entries', 'readwrite', s => { s.clear(); list.forEach(e => s.put(e)); }); },
  getSettings() { return this.run('settings', 'readonly', s => s.get('app')); },
  putSettings(o) { return this.run('settings', 'readwrite', s => s.put(o, 'app')); },
  getKey(key) { return this.run('settings', 'readonly', s => s.get(key)); },
  putKey(key, v) { return this.run('settings', 'readwrite', s => (v == null ? s.delete(key) : s.put(v, key))); },
  all(store) { return this.run(store, 'readonly', s => s.getAll()); },
  put(store, v) { return this.run(store, 'readwrite', s => s.put(v)); },
  putMany(store, list) { return this.run(store, 'readwrite', s => { list.forEach(v => s.put(v)); }); },
  del(store, key) { return this.run(store, 'readwrite', s => s.delete(key)); },
  clear(store) { return this.run(store, 'readwrite', s => s.clear()); },
};

/* ================= Estado ================= */
let entries = [];                       // [{date:'AAAA-MM-DD', kg}] ordenado
const DEFAULTS = { goal: null, height: null, theme: 'dark', lastBackup: null, snoozeUntil: null, firstUse: null, range: '3m', avg: 'week', rest: 90, sound: true, bar: 20, pesoView: 'resumen', gymView: 'rutinas', gymStat: 'count',
  // Perfil y dieta
  sex: null, birth: '', age: null, activity: null, activityDetail: null, weightMode: 'auto', weightManual: null,
  goalType: 'mant', dietGoal: { train: { pct: 0, prot: 2, fat: 1 }, rest: { pct: 0, prot: 2, fat: 1 } },
  dietId: null, dayType: 'auto', favFoods: [], recentFoods: [], usdaSearch: false, getOverride: null, restMode: 'timer', reminder: { on: false, time: '08:00' }, notifAsked: false };
let S = { ...DEFAULTS };
let D = { idx: [], trend: [] };          // datos derivados

const sortEntries = () => entries.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
const saveSettings = () => DB.putSettings({ ...S }).catch(() => {});

function derive() {
  const n = entries.length;
  const idx = entries.map(e => isoToIdx(e.date));
  const trend = new Array(n);
  let j = 0, sum = 0;
  for (let i = 0; i < n; i++) {
    sum += entries[i].kg;
    while (idx[j] <= idx[i] - 7) { sum -= entries[j].kg; j++; }
    trend[i] = sum / (i - j + 1);     // media de los últimos 7 días naturales
  }
  D = { idx, trend };
}

async function upsert(e) {
  await DB.putEntry(e);
  const i = entries.findIndex(x => x.date === e.date);
  if (i >= 0) entries[i] = e; else { entries.push(e); sortEntries(); }
}
async function removeEntry(date) {
  HealthUI.forgetWeight(date);                                 // si vino de Health Connect, que no vuelva
  await DB.delEntry(date);
  entries = entries.filter(e => e.date !== date);
}

/* ================= Cálculos ================= */
// Dirección "buena": bajar, salvo que haya un objetivo por encima del peso actual.
function wantDown() {
  if (S.goal == null || !entries.length) return true;
  return S.goal <= D.trend[D.trend.length - 1];
}
function tone(delta) {
  if (Math.abs(delta) < 0.05) return 'neutral';
  return (delta < 0) === wantDown() ? 'good' : 'bad';
}

const pace = () => WeightTrend.pace(D.idx, entries.map(e => e.kg));   // C83: cálculo en weight-trend.js

function bmi(kg) {
  if (!S.height) return null;
  const m = S.height / 100;
  const v = kg / (m * m);
  const cat = v < 18.5 ? 'Bajo peso' : v < 25 ? 'Normal' : v < 30 ? 'Sobrepeso' : 'Obesidad';
  return { v, cat };
}

/* ================= Gráfico: weight-chart.js ================= */

/* ================= Capas (paneles, pantalla completa) y botón atrás ================= */
const layers = [];
function pushLayer(close) { layers.push(close); history.pushState({ layer: layers.length }, ''); }
function popLayer() { if (layers.length) history.back(); }
window.addEventListener('popstate', () => {
  if (dialogDone) { dialogDone(false); if (layers.length) history.pushState({ layer: layers.length }, ''); return; }
  const close = layers.pop();
  if (close) close();
});

const backdrop = $('#backdrop');
let openSheetEl = null;
let lockCount = 0;
const lockBody = () => { lockCount++; document.body.classList.add('locked'); };
const unlockBody = () => { lockCount = Math.max(0, lockCount - 1); if (!lockCount) document.body.classList.remove('locked'); };
function openSheet(el, onClose) {
  openSheetEl = el;
  el.hidden = false; backdrop.hidden = false;
  lockBody();
  requestAnimationFrame(() => { el.classList.add('open'); backdrop.classList.add('open'); });
  pushLayer(() => {
    el.classList.remove('open'); backdrop.classList.remove('open');
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    openSheetEl = null;
    unlockBody();
    setTimeout(() => { if (!el.classList.contains('open')) el.hidden = true; if (!openSheetEl) backdrop.hidden = true; }, 260);
    if (onClose) onClose();
  });
}
const closeSheet = () => popLayer();
backdrop.addEventListener('click', closeSheet);

/* ================= Diálogo y avisos ================= */
let dialogDone = null;
function ask({ title, message, ok = 'Aceptar', cancel = 'Cancelar', danger = false }) {
  return new Promise(res => {
    const d = $('#dialog');
    $('#dialog-title').textContent = title;
    $('#dialog-msg').textContent = message;
    const okB = $('#dialog-ok'), caB = $('#dialog-cancel');
    okB.textContent = ok;
    okB.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
    caB.textContent = cancel || '';
    caB.hidden = !cancel;
    d.hidden = false;
    requestAnimationFrame(() => d.classList.add('open'));
    const done = v => {
      dialogDone = null;
      d.classList.remove('open');
      setTimeout(() => { if (!dialogDone) d.hidden = true; }, 170);
      res(v);
    };
    dialogDone = done;
    okB.onclick = () => done(true);
    caB.onclick = () => done(false);
    setTimeout(() => okB.focus({ preventScroll: true }), 50);
  });
}

let toastTimer = 0;
function toast(text, { action = null, onAction = null, second = null, onSecond = null, ms = 2600 } = {}) {
  const t = $('#toast');
  $('#toast-text').textContent = text;
  const button = (el, label, act) => { el.hidden = !label; el.textContent = label || ''; el.onclick = () => { hide(); act && act(); }; };
  button($('#toast-action'), action, onAction);
  button($('#toast-second'), second, onSecond);
  t.hidden = false;
  requestAnimationFrame(() => t.classList.add('open'));
  clearTimeout(toastTimer);
  function hide() { t.classList.remove('open'); setTimeout(() => { if (!t.classList.contains('open')) t.hidden = true; }, 220); }
  toastTimer = setTimeout(hide, ms);
}

/* ================= Pestañas ================= */
let currentTab = 'inicio';
function showTab(name) {
  currentTab = name;
  $$('.tab').forEach(s => { s.hidden = s.id !== 'tab-' + name; });
  $$('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  $('#page-title').textContent = $('#tab-' + name).dataset.title;
  syncFab();
  window.scrollTo(0, 0);
}
const PESO_VIEWS = ['resumen', 'historial', 'medidas', 'fotos'];
function showPesoView(v) {
  S.pesoView = PESO_VIEWS.includes(v) ? v : 'resumen';         // «medias» (hasta la 3.16.0) está ahora en «Ver más datos»
  $$('#peso-seg button').forEach(b => b.classList.toggle('on', b.dataset.view === S.pesoView));
  PESO_VIEWS.forEach(k => { $('#peso-' + k).hidden = k !== S.pesoView; });
  syncFab();
}
// «＋ Añadir» apunta un peso: en Medidas y en Fotos, que tienen su propio botón, no sale.
function syncFab() { $('#fab').hidden = currentTab !== 'peso' || !['resumen', 'historial'].includes(S.pesoView); }
$$('#peso-seg button').forEach(b => b.addEventListener('click', () => { showPesoView(b.dataset.view); saveSettings(); }));
$$('#tabbar button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

/* ================= Render ================= */
let chart, fsChart;

function chartPoints() {
  return entries.map((e, i) => ({ x: D.idx[i], y: e.kg, t: D.trend[i], date: e.date }));
}

function renderAll() {
  derive();
  renderHome();
  renderHistory();
  renderSettings(); window.GymMotivation?.sync(); window.WorkoutViewUI?.sync(); window.HealthWriteUI?.later();
  if (typeof gymRenderAll === 'function') gymRenderAll();
  if (typeof dietRenderAll === 'function') dietRenderAll();
  if (typeof renderMeasures === 'function') renderMeasures();
  if (typeof nativeAfterRender === 'function') nativeAfterRender();
}

/* ================= Resumen de peso y «Ver más datos»: weight-home.js ================= */

/* ================= Historial de peso: weight-history.js ================= */

function renderSettings() {
  const gi = $('#goal-input');
  if (document.activeElement !== gi) gi.value = S.goal != null ? fmtKg(S.goal) : '';

  $$('#theme-seg button').forEach(b => b.classList.toggle('on', b.dataset.themeOpt === S.theme));
  $('#last-backup').textContent = S.lastBackup ? `Última copia: ${fmtD(F.dayMonYear, S.lastBackup)}` : 'Aún no has guardado ninguna';
  window.HevyLinkUI?.render();
  $('#version').textContent = `${isNative() ? 'Tus datos se guardan en este móvil y entran en la copia de seguridad de Android (cuenta de Google), si la tienes activada.'
    : 'Tus datos se guardan solo en este dispositivo.'} Solo el fondo de los mapas (OpenStreetMap) usa internet: tus recorridos no salen del móvil.`;
}

/* ================= Añadir / editar ================= */
const addForm = $('#sheet-add');
const kgInput = $('#add-kg');
const dateInput = $('#add-date');
let editing = null;

function setDateLabel() {
  const d = dateInput.value || todayISO();
  $('#add-date-label').textContent = d === todayISO() ? `Hoy · ${fmtD(F.wdDayMon, d)}` : cap(fmtD(F.longDate, d));
}
function showError(msg) {
  const e = $('#add-error');
  e.textContent = msg; e.hidden = !msg;
  if (msg) { const w = $('.weight-input'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake'); }
}
function openAdd() {
  editing = null;
  $('#add-title').textContent = 'Añadir peso';
  kgInput.value = '';
  dateInput.value = todayISO();
  dateInput.max = todayISO();
  dateInput.hidden = true;
  $('#add-date-btn').hidden = false;
  $('#add-delete').hidden = true;
  showError('');
  setDateLabel();
  openSheet(addForm);
  kgInput.focus();
}
function openEdit(date) {
  const e = entries.find(x => x.date === date);
  if (!e) return;
  editing = date;
  $('#add-title').textContent = 'Editar registro';
  kgInput.value = fmtKg(e.kg);
  dateInput.value = date;
  dateInput.max = todayISO();
  dateInput.hidden = false;
  $('#add-date-btn').hidden = true;
  $('#add-delete').hidden = false;
  showError('');
  setDateLabel();
  openSheet(addForm);
}
$('#fab').addEventListener('click', openAdd);
$('#add-date-btn').addEventListener('click', () => {
  dateInput.hidden = false;
  $('#add-date-btn').hidden = true;
  try { dateInput.showPicker && dateInput.showPicker(); } catch (_) { dateInput.focus(); }
});
dateInput.addEventListener('change', setDateLabel);
dateInput.addEventListener('input', setDateLabel);
kgInput.addEventListener('input', () => {
  // Solo números y un separador decimal
  const v = kgInput.value.replace(/[^\d.,]/g, '');
  if (v !== kgInput.value) kgInput.value = v;
  showError('');
});

let saving = false;
addForm.addEventListener('submit', async ev => {
  ev.preventDefault();
  if (saving) return;
  const kg = parseKg(kgInput.value);
  if (isNaN(kg)) return showError('Escribe el peso, por ejemplo 83,5');
  if (kg < 30 || kg > 300) return showError('El peso debe estar entre 30 y 300 kg');
  const date = dateInput.value || todayISO();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return showError('Fecha no válida');
  if (date > todayISO()) return showError('La fecha no puede ser futura');
  saving = true;
  try {
    const others = entries.filter(e => e.date !== editing);
    const prev = [...others].reverse().find(e => e.date < date);
    if (prev && Math.abs(kg - prev.kg) > 2) {
      const ok = await ask({
        title: '¿Seguro que es correcto?',
        message: `${fmtKg(kg)} kg es ${fmtKg(Math.abs(kg - prev.kg))} kg ${kg > prev.kg ? 'más' : 'menos'} que tu registro anterior (${fmtKg(prev.kg)} kg, ${fmtD(F.dayMonYear, prev.date)}).`,
        ok: 'Sí, guardar', cancel: 'Corregir',
      });
      if (!ok) { kgInput.focus(); kgInput.select(); return; }
    }
    const existing = others.find(e => e.date === date);
    if (existing && existing.kg !== kg) {
      const ok = await ask({
        title: date === todayISO() ? 'Ya hay un peso para hoy' : 'Ya hay un peso ese día',
        message: `El ${fmtD(F.dayMonYear, date)} tienes ${fmtKg(existing.kg)} kg. ¿Lo sustituyo por ${fmtKg(kg)} kg?`,
        ok: 'Sustituir', cancel: 'Cancelar',
      });
      if (!ok) return;
    }
    if (editing && editing !== date) await removeEntry(editing);
    const before = entries.slice();
    await upsert({ date, kg });
    navigator.vibrate?.(18);
    const wasEdit = !!editing;
    closeSheet();
    renderAll();
    weightSavedToast(kg, date, wasEdit, before);      // weight-extras.js
  } catch (err) {
    showError('No se pudo guardar. Inténtalo de nuevo.');
  } finally {
    saving = false;
  }
});

$('#add-delete').addEventListener('click', async () => {
  const date = editing;
  closeSheet();
  await deleteWithUndo(date);
});

async function deleteWithUndo(date) {
  const e = entries.find(x => x.date === date);
  if (!e) return;
  await removeEntry(date);
  renderAll();
  toast(`Borrado ${fmtKg(e.kg)} kg del ${fmtD(F.dayMon, date)}`, {
    action: 'Deshacer', ms: 6000,
    onAction: async () => { await upsert(e); renderAll(); toast('Registro restaurado'); },
  });
}


/* ================= Copias de seguridad, importar y app nativa: backup.js ================= */

/* ================= Acciones con data-* ================= */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-action]');
  if (a) {
    const act = a.dataset.action;
    if (act === 'copy') copyAll();
    else if (act === 'add-weight') openAdd();
    else if (act === 'start-workout') gymStartMenu();
    else if (act === 'export') exportFile();
    else if (act === 'import-file') fileInput.click();
    else if (act === 'import-text') openImport();
    else if (act === 'wipe') wipeAll();
  }
});      // data-goto: nav.js


/* ================= Ajustes ================= */
$('#goal-input').addEventListener('change', async e => {
  const v = e.target.value.trim();
  if (!v) { S.goal = null; await saveSettings(); renderAll(); toast('Objetivo quitado'); return; }
  const kg = parseKg(v);
  if (isNaN(kg) || kg < 30 || kg > 300) { toast('Objetivo no válido'); renderSettings(); return; }
  S.goal = kg;
  await saveSettings();
  renderAll();
  toast(`Objetivo: ${fmtKg(kg)} kg`);
});
// La altura se pinta dentro del Perfil (diet.js), así que se escucha por delegación.
document.addEventListener('change', async e => {
  if (e.target.id !== 'height-input') return;
  const v = e.target.value.trim();
  if (!v) { S.height = null; await saveSettings(); renderAll(); return; }
  const cm = Math.round(parseFloat(v.replace(',', '.')));
  if (isNaN(cm) || cm < 100 || cm > 250) { toast('La altura debe estar entre 100 y 250 cm'); renderAll(); return; }
  S.height = cm;
  await saveSettings();
  renderAll();
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('#tab-ajustes input[type="text"]')) e.target.blur(); });

const mqLight = matchMedia('(prefers-color-scheme: light)');
function applyTheme() {
  const t = S.theme === 'auto' ? (mqLight.matches ? 'light' : 'dark') : S.theme;
  document.documentElement.dataset.theme = t;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  $('meta[name="theme-color"]').setAttribute('content', bg);
  try { localStorage.setItem('tracking-theme', S.theme); } catch (error) { console.warn('No se pudo recordar el tema:', error); }
  chart && chart.request();
  fsChart && fsChart.request();
}
mqLight.addEventListener && mqLight.addEventListener('change', applyTheme);
$$('#theme-seg button').forEach(b => b.addEventListener('click', async () => {
  S.theme = b.dataset.themeOpt;
  applyTheme();
  renderSettings();
  await saveSettings();
}));

/* ================= Gráfico: filtros y pantalla completa ================= */
function openFullscreen() {
  if (!entries.length) return;
  const fs = $('#fs');
  fs.hidden = false;
  lockBody();
  fsChart.setData(chartPoints(), S.goal);
  fsChart.view = [...chart.view];
  fsRangesSync();
  fsChart.yView = null;
  fsChart.onYMode && fsChart.onYMode(true);
  fsChart.resize();
  pushLayer(() => {
    fs.hidden = true;
    unlockBody();
  });
}
$('#fs-close').addEventListener('click', () => popLayer());
$('#fs-auto').addEventListener('click', () => fsChart.setYAuto(!!fsChart.yView));

/* ================= Teclado en iOS (paneles sobre el teclado) ================= */
if (window.visualViewport) {
  const vv = window.visualViewport;
  const f = () => {
    const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty('--kb', kb + 'px');
  };
  vv.addEventListener('resize', f);
  vv.addEventListener('scroll', f);
}

/* ================= Arranque ================= */
async function init() {
  chart = new WeightChart($('#chart'), { onTap: openFullscreen });
  fsChart = new WeightChart($('#fs-canvas'), { interactive: true });
  fsChart.onYMode = auto => $('#fs-auto').classList.toggle('on', auto);
  try {
    await DB.open();
    const [list, st] = await Promise.all([DB.allEntries(), DB.getSettings()]);
    entries = (list || []).filter(e => e && e.date && typeof e.kg === 'number');
    sortEntries();
    S = { ...DEFAULTS, ...(st || {}) };
    if (!S.dietGoal || !S.dietGoal.train || !S.dietGoal.rest) S.dietGoal = DEFAULTS.dietGoal;
    S.dietGoal = JSON.parse(JSON.stringify(S.dietGoal));       // copia propia: no tocar los valores por defecto
    if (!S.firstUse) { S.firstUse = todayISO(); await saveSettings(); }
    await Promise.all([gymLoad(), dietLoad(), bodyLoad(), window.TracksStore?.load()]);   // a la vez: abre antes
    dbReady = true;
  } catch (err) {
    console.error(err);
    toast('No se puede guardar en este navegador (¿modo privado?)', { ms: 8000 });
  }
  applyTheme();
  showPesoView(S.pesoView || 'resumen');
  renderAll();
  offerAutoRestore();
  // Pide al navegador que no borre los datos para liberar espacio.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.AppUpdate?.setup({ version: APP_VERSION, getSettings: () => S, saveSettings, hasActiveWorkout: () => !!G.active, saveActive: () => saveActive(true), ask }); window.ChangelogUI?.afterInit({ version: APP_VERSION, getSettings: () => S, saveSettings });
}

// Si cambia el día con la app abierta, refresca "Hoy" y el gráfico.
let lastDay = todayISO();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && todayISO() !== lastDay) { lastDay = todayISO(); renderAll(); }
});

// Arranca cuando todos los scripts (gym.js, diet.js…) ya están cargados.
if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', init); else init();
