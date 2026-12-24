/* Tracking · copias de seguridad (exportar, importar, copia automática en Android) y puente con la app nativa.
   Sacado de app.js (deuda técnica). Se carga justo después de app.js; init() arranca cuando ya están todos los scripts. */
'use strict';

/* ================= Copias de seguridad ================= */
const backupText = () => entries.map(e => `${isoToDMY(e.date)} ${fmtKg(e.kg)}`).join('\n');

async function markBackup() {
  S.lastBackup = todayISO();
  S.snoozeUntil = null;
  await saveSettings();
  renderSettings();
  if (typeof renderInicio === 'function') renderInicio();   // quita el aviso de copia de Inicio (C80)
}

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (error) { console.warn('No se pudo copiar al portapapeles:', error); }
  ta.remove();
  return ok;
}

async function copyAll() {
  if (!entries.length) return toast('No hay registros que copiar');
  const text = backupText();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (_) { ok = legacyCopy(text); }
  if (ok) { toast(`Copiado · ${entries.length} registros`); markBackup(); }
  else toast('No se pudo copiar');
}

/* ----- App nativa (Android con Capacitor) ----- */
const isNative = () => !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
const nativeCall = (plugin, method, opts) => window.Capacitor.nativePromise(plugin, method, Num.forAndroid(opts));
const AUTO_FILE = 'tracking-auto.json', AUTO_MARK = 'tracking-auto-huella', AUTO_WAIT = 180000;
let autoTimer = 0;
let dbReady = false;

function backupData() {
  const gym = typeof gymBackupData === 'function' ? gymBackupData() : {};
  const diet = typeof dietBackupData === 'function' ? dietBackupData() : {};
  return {
    app: 'tracking', version: 3, exported: new Date().toISOString(),
    entries, activeWorkout: window.GymActiveBackup?.capture(G.active) ?? null,
    settings: { goal: S.goal, height: S.height, rest: S.rest, bar: S.bar, sex: S.sex, birth: S.birth, age: S.age, activity: S.activity, activityDetail: S.activityDetail, goalType: S.goalType, dietGoal: S.dietGoal, shoes: S.shoes, runIntervals: S.runIntervals, exImgPick: S.exImgPick, stepsGoal: S.stepsGoal, stepsLog: S.stepsLog,
      waterLog: S.waterLog, shopDone: S.shopDone, deloadHideUntil: S.deloadHideUntil, backupNudgeHide: S.backupNudgeHide },
    ...gym, ...diet, ...(typeof bodyBackupData === 'function' ? bodyBackupData() : {}), ...(window.TracksStore?.backupData() ?? {}),
  };
}
const hasData = d => !!(d.entries.length || d.activeWorkout || (d.workouts && d.workouts.length) || (d.routines && d.routines.length) || (d.diets && d.diets.length) || (d.customFoods && d.customFoods.length) || (d.measures && d.measures.length));

// Copia automática: en la app nativa se guarda un archivo con todo en la carpeta privada de la app.
// Android incluye esa carpeta en la copia de seguridad de la cuenta de Google del móvil.
// v3.16.0 · Se escribe al salir de la app o, si sigues dentro, como mucho cada 3 minutos, y solo si algo ha cambiado. Antes se
// escribía el archivo entero a los 4 segundos de cada cambio: con cada serie del entreno, por ejemplo.
function scheduleAutoBackup() {
  if (!isNative() || !dbReady || autoTimer) return;
  autoTimer = setTimeout(writeAutoBackup, AUTO_WAIT);
}
async function writeAutoBackup() {
  clearTimeout(autoTimer); autoTimer = 0;
  if (!isNative() || !dbReady) return;
  try {
    const d = backupData();
    if (!hasData(d)) return;
    const text = JSON.stringify({ ...d, exported: '' }), mark = BackupSummary.fingerprint(text);
    if (localStorage.getItem(AUTO_MARK) === mark) return;
    await nativeCall('Filesystem', 'writeFile', { path: AUTO_FILE, data: text.replace('"exported":""', `"exported":"${d.exported}"`), directory: 'DATA', encoding: 'utf8' });
    localStorage.setItem(AUTO_MARK, mark);
  } catch (e) { console.warn('Copia automática:', e); }
}
async function offerAutoRestore() {
  if (!isNative() || hasData(backupData())) return;
  try {
    const r = await nativeCall('Filesystem', 'readFile', { path: AUTO_FILE, directory: 'DATA', encoding: 'utf8' });
    if (r && r.data) await importJSON(r.data, 'He encontrado una copia automática de tus datos. ');
  } catch (_) { /* no hay copia */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && autoTimer) writeAutoBackup(); });

async function exportFile() {
  const data = backupData();
  if (!hasData(data)) return toast('No hay datos que exportar');
  const name = `tracking-${todayISO()}.json`;
  const text = JSON.stringify(data);
  if (isNative()) {
    try {
      const w = await nativeCall('Filesystem', 'writeFile', { path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      await nativeCall('Share', 'share', { title: 'Copia de Tracking', dialogTitle: 'Guardar o enviar la copia', files: [w.uri] });
      toast('Copia exportada');
      markBackup();
    } catch (e) {
      if (!/cancel/i.test(String((e && e.message) || e))) toast('No se pudo exportar la copia');
    }
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      await navigator.share({ files: [file], title: 'Copia de Tracking' });
      toast('Copia exportada');
      markBackup();
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  downloadBlob(blob, name);
  toast('Archivo descargado');
  markBackup();
}

function parseBackup(text) {
  const map = new Map();
  const errors = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const l = line.trim();
    if (!l) return;
    const m = l.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})[\s;,\t]+(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:kg)?$/i);
    if (!m) { errors.push({ n: i + 1, l }); return; }
    const iso = `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
    const kg = parseKg(m[4]);
    const valid = +m[2] >= 1 && +m[2] <= 12 && idxToISO(isoToIdx(iso)) === iso;
    if (!valid || isNaN(kg) || kg < 30 || kg > 300) { errors.push({ n: i + 1, l }); return; }
    map.set(iso, kg);
  });
  const items = [...map].map(([date, kg]) => ({ date, kg })).sort((a, b) => (a.date < b.date ? -1 : 1));
  return { items, errors };
}

let pendingImport = null;

function openImport(text = '') {
  $('#import-text').value = text;
  $('#import-preview').hidden = true;
  $('#import-actions-check').hidden = false;
  $('#import-actions-apply').hidden = true;
  pendingImport = null;
  openSheet($('#sheet-import'));
  if (text) checkImport();
  else setTimeout(() => $('#import-text').focus(), 280);
}

function checkImport() {
  const { items, errors } = parseBackup($('#import-text').value);
  const prev = $('#import-preview');
  prev.hidden = false;
  if (!items.length) {
    prev.innerHTML = `<b class="err">No he encontrado ningún registro válido.</b><div class="sub">Cada línea debe ser como: 21-02-2026 88,8</div>`;
    $('#import-actions-apply').hidden = true;
    $('#import-actions-check').hidden = false;
    pendingImport = null;
    return;
  }
  const cur = new Map(entries.map(e => [e.date, e.kg]));
  let nuevos = 0, iguales = 0, distintos = 0;
  items.forEach(it => { if (!cur.has(it.date)) nuevos++; else if (cur.get(it.date) === it.kg) iguales++; else distintos++; });
  let html = `<b>${items.length} registros válidos</b> (${fmtD(F.dayMonYear, items[0].date)} → ${fmtD(F.dayMonYear, items[items.length - 1].date)})<ul>`;
  html += `<li>${nuevos} nuevos</li>`;
  if (entries.length) html += `<li>${iguales} ya los tenías</li><li>${distintos} con un peso distinto al tuyo${distintos ? ' (se usará el importado)' : ''}</li>`;
  html += '</ul>';
  if (errors.length) {
    html += `<div class="err" style="margin-top:8px">${errors.length} ${errors.length === 1 ? 'línea no se entiende y se ignorará' : 'líneas no se entienden y se ignorarán'}:</div><ul class="err">`;
    errors.slice(0, 3).forEach(e => { html += `<li>Línea ${e.n}: «${esc(e.l.slice(0, 40))}»</li>`; });
    html += '</ul>';
  }
  prev.innerHTML = html;
  pendingImport = items;
  $('#import-actions-check').hidden = true;
  $('#import-actions-apply').hidden = false;
  $('#import-merge').textContent = entries.length ? 'Combinar con mis datos' : `Importar ${items.length} registros`;
  $('#import-replace').hidden = !entries.length;
  document.activeElement && document.activeElement.blur && document.activeElement.blur();
}

$('#import-check').addEventListener('click', checkImport);
$('#import-text').addEventListener('input', () => {
  if (pendingImport) {
    pendingImport = null;
    $('#import-preview').hidden = true;
    $('#import-actions-check').hidden = false;
    $('#import-actions-apply').hidden = true;
  }
});
$('#import-merge').addEventListener('click', async () => {
  if (!pendingImport) return;
  const items = pendingImport;
  await DB.putEntries(items);
  const map = new Map(entries.map(e => [e.date, e]));
  items.forEach(it => map.set(it.date, it));
  entries = [...map.values()];
  sortEntries();
  closeSheet();
  renderAll();
  showTab('peso'); showPesoView('resumen');
  toast(`Importados ${items.length} registros`);
});
$('#import-replace').addEventListener('click', async () => {
  if (!pendingImport) return;
  const items = pendingImport;
  const ok = await ask({
    title: '¿Reemplazar todos tus datos?',
    message: `Se borrarán tus ${entries.length} registros actuales y se quedarán solo los ${items.length} importados.`,
    ok: 'Reemplazar', cancel: 'Cancelar', danger: true,
  });
  if (!ok) return;
  await DB.replaceEntries(items);
  entries = items.slice();
  sortEntries();
  closeSheet();
  renderAll();
  showTab('peso'); showPesoView('resumen');
  toast(`Datos reemplazados · ${items.length} registros`);
});

const fileInput = $('#file-input');
fileInput.addEventListener('change', async () => {
  const f = fileInput.files && fileInput.files[0];
  fileInput.value = '';
  if (!f) return;
  try {
    await importText(await f.text());
  } catch (error) { console.warn('Importar archivo:', error); toast('No se pudo leer el archivo'); }
});
// Reconoce lo que trae el archivo: copia de Tracking, entrenos de otra app o lista de pesos.
async function importText(text) {
  const head = text.trimStart();
  if (head.startsWith('{')) await importJSON(text);
  else if (/exercise_title/i.test(head.split(/\r?\n/, 1)[0])) gymHevyImport(text);
  else if (WorkoutCsv.detect(text)) await gymCsvImport(text);
  else openImport(text);
}

async function importJSON(text, intro = '') {
  let d;
  try { d = JSON.parse(text); } catch (_) { return toast('El archivo no es una copia válida'); }
  if (!d || d.app !== 'tracking') return toast('El archivo no es una copia de Tracking');
  const ents = (d.entries || []).filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.kg === 'number');
  const ok = await ask({
    title: 'Importar copia',
    message: `${intro}${BackupSummary.text(BackupSummary.count(d), iso => fmtD(F.dayMonYear, iso))}${d.activeWorkout ? ' Si ya hay otro entreno en curso, se conserva ese.' : ''}`,
    ok: 'Importar', cancel: 'Cancelar',
  });
  if (!ok) return;
  await DB.putEntries(ents);
  const map = new Map(entries.map(e => [e.date, e]));
  ents.forEach(e => map.set(e.date, e));
  entries = [...map.values()];
  sortEntries();
  const st = d.settings || {};
  if (S.goal == null && st.goal != null) S.goal = st.goal;
  if (S.height == null && st.height != null) S.height = st.height;
  if (st.rest) S.rest = st.rest;
  if (st.bar) S.bar = st.bar; if (Array.isArray(st.shoes) && !(S.shoes || []).length) S.shoes = st.shoes; if (Array.isArray(st.runIntervals) && !(S.runIntervals || []).length) S.runIntervals = st.runIntervals;
  if (st.exImgPick) S.exImgPick = { ...st.exImgPick, ...(S.exImgPick || {}) }; if (st.stepsLog) S.stepsLog = { ...st.stepsLog, ...(S.stepsLog || {}) }; if (st.stepsGoal && !S.stepsGoal) S.stepsGoal = st.stepsGoal;
  importNewSettings(st);
  await saveSettings();
  if (typeof gymImportBackup === 'function') { await gymImportBackup(d); await window.GymActiveBackup?.restore(d.activeWorkout); }
  if (typeof dietImportBackup === 'function') await dietImportBackup(d);
  if (typeof bodyImportBackup === 'function') await bodyImportBackup(d); await window.TracksStore?.importBackup(d);
  await saveSettings();
  renderAll();
  toast('Copia importada');
}

// v3.12.0 · Ajustes nuevos (agua C68, compra C69, descarga C74, aviso de copia C80): se suman sin pisar lo de este móvil.
function importNewSettings(st) {
  if (st.waterLog && typeof st.waterLog === 'object') S.waterLog = { ...st.waterLog, ...(S.waterLog || {}) };
  if (st.shopDone && typeof st.shopDone === 'object') S.shopDone = { ...st.shopDone, ...(S.shopDone || {}) };
  for (const k of ['deloadHideUntil', 'backupNudgeHide']) if (st[k] && !S[k]) S[k] = st[k];
}

async function wipeAll() {
  const ok1 = await ask({ title: '¿Borrar todos los datos?', message: `Se borrarán tus pesos, entrenos, rutinas, ejercicios y ajustes de este móvil.`, ok: 'Continuar', cancel: 'Cancelar', danger: true });
  if (!ok1) return;
  const ok2 = await ask({ title: '¿Seguro del todo?', message: 'Esto no se puede deshacer. Si no tienes copia, perderás tu historial.', ok: 'Borrar todo', cancel: 'No, volver', danger: true });
  if (!ok2) return;
  await DB.replaceEntries([]);
  entries = [];
  if (typeof gymWipe === 'function') await gymWipe();
  if (typeof dietWipe === 'function') await dietWipe();
  if (typeof bodyWipe === 'function') await bodyWipe(); await window.TracksStore?.wipe();
  if (isNative()) { clearTimeout(autoTimer); autoTimer = 0; localStorage.removeItem(AUTO_MARK); try { await nativeCall('Filesystem', 'deleteFile', { path: AUTO_FILE, directory: 'DATA' }); } catch (error) { console.warn('No había copia automática que borrar:', error); } }
  S = { ...DEFAULTS, theme: S.theme, firstUse: todayISO() };
  S.dietGoal = JSON.parse(JSON.stringify(DEFAULTS.dietGoal));
  await saveSettings();
  renderAll();
  showTab('inicio');
  toast('Datos borrados');
}
