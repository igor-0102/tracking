/* Tracking · dieta: perfil (TMB/GET), objetivos, dietas, comidas, opciones, alimentos y lista de la compra.
   Los cálculos están en nutri.js; aquí solo hay interfaz y guardado. */
'use strict';

const Dt = { diets: [], foods: [], templates: [], log: {} };      // log: { 'AAAA-MM-DD': { ok, extra, kcal } }
const DEFAULT_MEALS = ['Desayuno', 'Almuerzo', 'Comida', 'Merienda', 'Cena'];
const fK = Nutri.fmtKcal, fM = Nutri.fmtMacro;
const starIcon = '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

/* ================= Carga y guardado ================= */
async function dietLoad() {
  const [d, f, t, lg] = await Promise.all([DB.all('diets'), DB.all('foods'), DB.all('templates'), DB.getKey('dietlog')]);
  Dt.log = lg || {};
  Dt.diets = d || [];
  Dt.foods = f || [];
  Dt.templates = t || [];
  dietDerive();
}
function dietDerive() {
  Dt.diets.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
  Dt.foods.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  Dt.templates.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  Foods.setCustom(Dt.foods.map(Foods.customToFood));
}
const saveDiet = d => DB.put('diets', d).catch(() => toast('No se pudo guardar la dieta'));
const curDiet = () => Dt.diets.find(d => d.id === S.dietId) || Dt.diets[0] || null;

const saveLog = () => DB.putKey('dietlog', Dt.log).catch(() => toast('No se pudo guardar'));
function dietBackupData() { return { diets: Dt.diets, customFoods: Dt.foods, templates: Dt.templates, dietLog: Dt.log }; }
async function dietImportBackup(d) {
  const ok = (arr, test) => (Array.isArray(arr) ? arr.filter(test) : []);
  const diets = ok(d.diets, x => x && x.id && Array.isArray(x.meals));
  const foods = ok(d.customFoods, x => x && x.id && x.name && x.per100);
  const tpls = ok(d.templates, x => x && x.id && Array.isArray(x.items));
  await DB.putMany('diets', diets);
  await DB.putMany('foods', foods);
  await DB.putMany('templates', tpls);
  const up = (arr, list) => { const m = new Map(arr.map(x => [x.id, x])); list.forEach(x => m.set(x.id, x)); return [...m.values()]; };
  Dt.diets = up(Dt.diets, diets);
  Dt.foods = up(Dt.foods, foods);
  Dt.templates = up(Dt.templates, tpls);
  if (d.dietLog && typeof d.dietLog === 'object') { Dt.log = { ...Dt.log, ...d.dietLog }; await saveLog(); }
  const p = d.settings || {};
  for (const k of ['sex', 'birth', 'age', 'activity', 'activityDetail', 'goalType', 'dietGoal']) if (p[k] != null && (S[k] == null || S[k] === '' || (k === 'dietGoal' && JSON.stringify(S[k]) === JSON.stringify(DEFAULTS.dietGoal)))) S[k] = JSON.parse(JSON.stringify(p[k]));   // dietGoal: siempre tiene uno por defecto
  dietDerive();
}
async function dietWipe() {
  await Promise.all(['diets', 'foods', 'templates'].map(s => DB.clear(s)));
  Dt.diets = []; Dt.foods = []; Dt.templates = []; Dt.log = {};
  await DB.putKey('dietlog', null);
  dietDerive();
}

/* ================= Perfil y objetivo ================= */
function profileWeight() {
  if (S.weightMode === 'manual' && S.weightManual) return { kg: S.weightManual, auto: false };
  if (entries.length) return { kg: D.trend[entries.length - 1], auto: true };
  return { kg: S.weightManual || null, auto: false };
}
function dayType() {
  if (S.dayType === 'train' || S.dayType === 'rest') return S.dayType;
  const today = todayISO();
  const trained = !!G.active || G.workouts.some(w => localISO(w.start) === today);
  return trained ? 'train' : 'rest';
}
function profileCalc() {
  const w = profileWeight();
  const age = Nutri.profileAge({ birth: S.birth, age: S.age }, todayISO());
  const bmr = Nutri.bmr({ sex: S.sex, kg: w.kg, cm: S.height, age });
  const getFormula = Nutri.tdee(bmr, S.activity, S.activityDetail);
  const realGet = getFormula != null && S.getOverride > 0;      // gasto real estimado, si el usuario lo ha aceptado
  const get = realGet ? S.getOverride : getFormula;
  const type = dayType();
  const cfg = (S.dietGoal && S.dietGoal[type]) || { pct: 0, prot: 2, fat: 1 };
  const target = Nutri.goalTargets({ tdee: get, pct: cfg.pct, kg: w.kg, protGkg: cfg.prot, fatGkg: cfg.fat });
  const missing = [];
  if (!S.sex) missing.push('sexo');
  if (age == null) missing.push('edad');
  if (!S.height) missing.push('altura');
  if (!w.kg) missing.push('peso');
  if (!Nutri.activityInfo(S.activity, S.activityDetail)) missing.push('nivel de actividad');
  return { kg: w.kg, autoKg: w.auto, age, bmr, get, getFormula, realGet, type, cfg, target, missing };
}

function renderProfileSettings() {
  const box = $('#profile-box');
  if (!box) return;
  const pc = profileCalc();
  const act = Nutri.activityInfo(S.activity, S.activityDetail);
  const hasBirth = !!S.birth;
  const active = document.activeElement && document.activeElement.id;
  box.innerHTML = `
    <div class="field"><span>Sexo</span>
      <div class="seg seg-small" id="pf-sex"><button data-sex="h" class="${S.sex === 'h' ? 'on' : ''}">Hombre</button><button data-sex="m" class="${S.sex === 'm' ? 'on' : ''}">Mujer</button></div>
    </div>
    <label class="field"><span>Fecha de nacimiento</span>
      <input type="date" id="pf-birth" class="date-inline" value="${S.birth || ''}" max="${todayISO()}">
    </label>
    <label class="field"><span>Edad${hasBirth ? ' (calculada)' : ''}</span>
      <span class="input-unit"><input id="pf-age" type="text" inputmode="numeric" placeholder="—" value="${pc.age != null ? pc.age : ''}" ${hasBirth ? 'disabled' : ''}><em>años</em></span>
    </label>
    <label class="field"><span>Altura</span>
      <span class="input-unit"><input id="height-input" type="text" inputmode="numeric" placeholder="—" autocomplete="off" value="${S.height != null ? S.height : ''}"><em>cm</em></span>
    </label>
    <div class="field"><span>Peso</span>
      <button class="pill-btn" id="pf-weight">${pc.kg ? `${fmt1(pc.kg)} kg · ${pc.autoKg ? 'automático' : 'manual'}` : 'Indicar peso'}</button>
    </div>
    <div class="field"><span>Actividad semanal</span>
      <button class="pill-btn" id="pf-act">${act ? `${act.label} (×${String(act.factor).replace('.', ',')})` : 'Elegir'}</button>
    </div>
    ${act ? `<p class="fine pf-note">${act.desc}.</p>` : ''}
    <div class="pf-result">${pc.bmr != null
      ? `<div><span class="label">Metabolismo basal (TMB)</span><b>${fK(pc.bmr)} kcal</b></div><div><span class="label">Gasto total (GET)${pc.realGet ? ' · real' : ''}</span><b>${pc.get != null ? fK(pc.get) + ' kcal' : '—'}</b></div>${pc.realGet ? `<p class="fine">Usando tu gasto real estimado. Con la fórmula serían ${fK(pc.getFormula)} kcal. <button class="link" style="padding:0" data-dt-global="formula">Volver a la fórmula</button></p>` : ''}`
      : `<p class="fine">Para calcular tu metabolismo falta: ${pc.missing.join(', ')}.</p>`}</div>`;
  if (active && active !== 'pf-birth' && $('#' + active)) $('#' + active).focus();

  const g = $('#goal-box');
  const day = goalEditDay;
  const cfg = S.dietGoal[day];
  const t = Nutri.goalTargets({ tdee: pc.get, pct: cfg.pct, kg: pc.kg, protGkg: cfg.prot, fatGkg: cfg.fat });
  g.innerHTML = `
    <div class="seg seg-block" id="goal-type">${Nutri.GOAL_TYPES.map(x => `<button data-gt="${x.id}" class="${S.goalType === x.id ? 'on' : ''}">${x.label}</button>`).join('')}</div>
    <div class="seg seg-small seg-block" id="goal-day" style="margin-top:10px"><button data-gd="train" class="${day === 'train' ? 'on' : ''}">Día de entreno</button><button data-gd="rest" class="${day === 'rest' ? 'on' : ''}">Día de descanso</button></div>
    <label class="field"><span>Ajuste sobre el GET</span><span class="input-unit"><input data-goal="pct" type="text" inputmode="text" value="${String(cfg.pct).replace('.', ',')}"><em>%</em></span></label>
    <label class="field"><span>Proteína</span><span class="input-unit"><input data-goal="prot" type="text" inputmode="decimal" value="${String(cfg.prot).replace('.', ',')}"><em>g/kg</em></span></label>
    <label class="field"><span>Grasa</span><span class="input-unit"><input data-goal="fat" type="text" inputmode="decimal" value="${String(cfg.fat).replace('.', ',')}"><em>g/kg</em></span></label>
    <div class="pf-result">${t
      ? `<div><span class="label">Objetivo · ${day === 'train' ? 'entreno' : 'descanso'}</span><b>${fK(t.kcal)} kcal</b></div><div><span class="label">Proteína · Carbohidratos · Grasa</span><b>${fK(t.p)} · ${fK(t.c)} · ${fK(t.f)} g</b></div>${t.over ? '<p class="fine bad">La proteína y la grasa ya superan las calorías del objetivo: baja los g/kg o sube el ajuste.</p>' : ''}`
      : '<p class="fine">Completa el perfil para ver tu objetivo.</p>'}</div>`;
}
let goalEditDay = 'train';

async function saveProfile(msg) {
  await saveSettings();
  renderAll();
  if (msg) toast(msg);
}
document.addEventListener('click', async e => {
  const t = e.target;
  const sex = t.closest('#pf-sex [data-sex]');
  if (sex) { S.sex = sex.dataset.sex; return saveProfile(); }
  if (t.closest('#pf-act')) return window.ActivityUI.pick();   // activity-ui.js
  if (t.closest('#pf-weight')) {
    const last = entries.length ? D.trend[entries.length - 1] : null;
    const v = await actionSheet('Peso para los cálculos', [
      { label: 'Automático', sub: last ? `Tu media de 7 días de la pestaña Peso (${fmt1(last)} kg). Se actualiza sola.` : 'Usará tus registros de la pestaña Peso cuando los tengas.', value: 'auto', on: S.weightMode !== 'manual' },
      { label: 'Escribirlo a mano', sub: S.weightManual ? `Ahora: ${fmt1(S.weightManual)} kg` : '', value: 'manual', on: S.weightMode === 'manual' },
    ]);
    if (v === 'auto') { S.weightMode = 'auto'; saveProfile(); }
    else if (v === 'manual') {
      const txt = await promptText('Peso (kg)', S.weightManual ? fmtKg(S.weightManual) : '');
      if (txt == null) return;
      const kg = parseKg(txt);
      const err = Nutri.validateProfile({ kg: isNaN(kg) ? -1 : kg });
      if (err.length) return toast(err[0]);
      S.weightManual = kg; S.weightMode = 'manual'; saveProfile();
    }
    return;
  }
  const gt = t.closest('#goal-type [data-gt]');
  if (gt) {
    const type = Nutri.GOAL_TYPES.find(x => x.id === gt.dataset.gt);
    S.goalType = type.id;
    S.dietGoal.train.pct = type.pct; S.dietGoal.rest.pct = type.pct;
    return saveProfile();
  }
  const gd = t.closest('#goal-day [data-gd]');
  if (gd) { goalEditDay = gd.dataset.gd; renderProfileSettings(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'pf-birth') {
    birthChanged(t);
  } else if (t.id === 'pf-age') {
    const v = t.value.trim();
    if (!v) { S.age = null; return saveProfile(); }
    const age = parseInt(v, 10);
    const err = Nutri.validateProfile({ age: isNaN(age) ? -1 : age });
    if (err.length) { toast(err[0]); renderProfileSettings(); return; }
    S.age = age; saveProfile();
  } else if (t.dataset && t.dataset.goal) {
    const k = t.dataset.goal;
    const v = parseFloat(t.value.replace(',', '.').replace('−', '-'));
    const lim = { pct: [-50, 50], prot: [0.5, 4], fat: [0.3, 2.5] }[k];
    if (isNaN(v) || v < lim[0] || v > lim[1]) { toast(`Valor entre ${lim[0]} y ${lim[1]}`.replace(/\./g, ',')); renderProfileSettings(); return; }
    S.dietGoal[goalEditDay][k] = v;
    saveProfile();
  }
});

/* ================= Pestaña Dieta ================= */
const macroLine = m => `${fK(m.kcal)} kcal · P ${fM(m.p)} · C ${fM(m.c)} · G ${fM(m.f)}`;
const itemQtyText = it => (it.unit === 'portion' ? `${fmtN(it.qty)} × ${it.portionName} (${Nutri.fmtGrams(Nutri.itemGrams(it))})` : `${fmtN(it.qty)} g`);
const selectedOptions = d => d.meals.map(m => m.options.find(o => o.id === d.sel[m.id]) || null);

function dietRenderAll() {
  renderProfileSettings();
  renderDietTab();
  DietTab.refresh();
}

function barHTML(label, val, target, unit, cls = '') {
  const pct = target > 0 ? Math.min(100, val / target * 100) : 0;
  const over = target > 0 && val > target * 1.05;
  return `<div class="mbar ${cls}"><div class="mbar-top"><span>${label}</span><b>${unit === 'kcal' ? fK(val) : fM(val)}${target > 0 ? ` <small>/ ${unit === 'kcal' ? fK(target) : fK(target)} ${unit}</small>` : ` <small>${unit}</small>`}</b></div>${target > 0 ? `<div class="mbar-track"><div class="${over ? 'over' : ''}" style="width:${pct.toFixed(1)}%"></div></div>` : ''}</div>`;
}

/* Lo que se ve en la pestaña y sus páginas: diet-tab.js */
/* ----- Dieta cumplida, peso teórico y gasto real ----- */
let logDate = todayISO();
const dietKcalNow = () => { const d = curDiet(); return d ? Nutri.dayMacros(selectedOptions(d)).kcal : 0; };
const recentLogs = (days = 28) => {
  const t = isoToIdx(todayISO());
  return Object.entries(Dt.log).map(([date, l]) => ({ ...l, date, x: isoToIdx(date) })).filter(l => l.x > t - days && l.x <= t);
};
function theoryCardHTML(dietKcal, pc) {
  const wk = Nutri.weeklyChangeKg(dietKcal, pc.get);
  if (wk == null) return '';
  const diff = dietKcal - pc.get;
  const flat = Math.abs(wk) < 0.02;
  return `<div class="card theory-card"><div class="label">Con esta dieta, a rajatabla</div>
    <div class="theory-val ${flat ? '' : tone(wk)}">${flat ? 'Peso estable' : `${fmtSigned(wk, 2)} kg/semana`}</div>
    <div class="sub">${flat ? 'Comes lo mismo que gastas.' : `${diff < 0 ? 'Déficit' : 'Superávit'} de ${fK(Math.abs(diff))} kcal al día respecto a tu gasto (${fK(pc.get)} kcal).`}</div></div>`;
}
function realTdeeEstimate() {
  const logs = recentLogs();
  const weights = entries.map((e, i) => ({ x: D.idx[i], kg: e.kg }));
  return Nutri.estimateRealTdee({ logs, weights });
}
function adjustCardHTML(pc) {
  if (pc.getFormula == null) return '';
  const r = realTdeeEstimate();
  let body;
  if (r.ok) {
    const real = Math.round(r.tdee / 10) * 10;
    const d = real - pc.getFormula;
    body = `<div class="theory-val">${fK(real)} kcal</div>
      <div class="sub">Con ${r.strict} días cumplidos a rajatabla (${fK(r.avgKcal)} kcal de media) tu peso ha cambiado ${fmtSigned(r.kgPerWeek, 2)} kg/semana. La fórmula daba ${fK(pc.getFormula)} kcal (${d >= 0 ? '+' : '−'}${fK(Math.abs(d))}).</div>
      ${S.getOverride === real ? '<p class="fine" style="margin:8px 0 0">Ya estás usando este gasto real para tu objetivo.</p>'
        : `<button class="btn btn-secondary btn-block btn-small" style="margin-top:10px" data-dt="use-real" data-real="${real}">Usar mi gasto real en el objetivo</button>`}`;
  } else {
    const why = {
      few_strict: `Necesito al menos ${r.need} días cumplidos a rajatabla en las últimas 4 semanas (llevas ${r.strict}).`,
      short: `Necesito al menos ${r.need} días entre el primer y el último día marcado (llevas ${r.span}).`,
      low_ratio: `En el periodo marcado solo has cumplido ${fK((r.ratio || 0) * 100)} % de los días. Hace falta al menos un ${fK((r.need || 0) * 100)} %: los días no cumplidos también mueven el peso y falsearían el cálculo.`,
      few_weights: `Necesito al menos ${r.need} pesajes en ese periodo (hay ${r.weighIns || 0}).`,
    }[r.reason];
    body = `<div class="sub" style="margin-top:4px">${why}</div>`;
  }
  return `<div class="card theory-card"><div class="label">Tu gasto real estimado <button class="info-btn" data-info="get" aria-label="Cómo se calcula tu gasto real">i</button></div>${body}
    ${S.getOverride > 0 ? '<button class="link" style="padding:8px 0 0" data-dt="formula">Volver a la fórmula</button>' : ''}</div>`;
}
// Línea para la pestaña Peso: fecha teórica del objetivo siguiendo la dieta.
function dietTheoryLine(currentKg, goalKg) {
  if (goalKg == null || !currentKg) return '';
  const pc = profileCalc();
  const wk = Nutri.weeklyChangeKg(dietKcalNow(), pc.get);
  if (wk == null) return '';
  const days = Nutri.daysToGoal(currentKg, goalKg, wk);
  let txt;
  if (days === 0) return '';
  if (days == null) txt = `tu dieta actual (${fmtSigned(wk, 2)} kg/semana) no te lleva hacia el objetivo.`;
  else if (days > 3 * 365) txt = `tardarías más de 3 años (${fmtSigned(wk, 2)} kg/semana).`;
  else txt = `lo alcanzarías hacia el <b>${fmtDi(F.dayMonYear, Math.round(isoToIdx(todayISO()) + days))}</b> (${fmtSigned(wk, 2)} kg/semana).`;
  return `<p class="projection theory-line">Siguiendo la dieta a rajatabla, ${txt}</p>`;
}
async function setLog(date, val) {
  if (val) Dt.log[date] = val; else delete Dt.log[date];
  await saveLog();
  renderAll();
}
async function askExtra(cur) {
  const txt = await promptText('Calorías extra estimadas', cur ? String(cur) : '');
  if (txt == null) return null;
  const v = txt.trim() === '' ? 0 : parseInt(txt.replace(/[^\d-−]/g, '').replace('−', '-'), 10);
  if (isNaN(v) || Math.abs(v) > 10000) { toast('Escribe un número de calorías, por ejemplo 400'); return null; }
  return v;
}
document.addEventListener('click', async e => {
  if (e.target.closest('[data-dt-global="formula"]')) { S.getOverride = null; await saveSettings(); renderAll(); toast('Vuelves a usar la fórmula'); }
});

const dayTypeAuto = () => { const keep = S.dayType; S.dayType = 'auto'; const t = dayType(); S.dayType = keep; return t; };

function newDiet(name) {
  const meals = DEFAULT_MEALS.map(n => ({ id: uid(), name: n, options: [{ id: uid(), name: 'A', items: [] }] }));
  const sel = {};
  meals.forEach(m => { sel[m.id] = m.options[0].id; });
  return { id: uid(), name, order: Dt.diets.length, meals, sel };
}
function nextOptionName(meal) {
  for (let i = 0; i < 26; i++) { const n = String.fromCharCode(65 + i); if (!meal.options.some(o => o.name === n)) return n; }
  return 'Opción ' + (meal.options.length + 1);
}
// Copia una dieta/opción con identificadores nuevos
function cloneOption(o) { return { id: uid(), name: o.name, items: o.items.map(it => ({ ...it, id: uid(), per100: { ...it.per100 } })) }; }
function cloneDiet(d, name) {
  const sel = {};
  const meals = d.meals.map(m => {
    const nm = { id: uid(), name: m.name, options: m.options.map(cloneOption) };
    const i = m.options.findIndex(o => o.id === d.sel[m.id]);
    if (i >= 0) sel[nm.id] = nm.options[i].id;
    return nm;
  });
  return { id: uid(), name, order: Dt.diets.length, meals, sel };
}

/* ----- Acciones de la pestaña Dieta ----- */
async function dietCreate() {
  const name = await promptText('Nombre de la dieta', Dt.diets.length ? '' : 'Mi dieta');
  if (!name || !name.trim()) return;
  const nd = newDiet(name.trim());
  Dt.diets.push(nd); S.dietId = nd.id;
  await saveDiet(nd); await saveSettings(); dietDerive(); dietRenderAll();
}
async function dietPick(d) {
  const v = await actionSheet('Mis dietas', [...Dt.diets.map(x => ({ label: x.name, sub: `${x.meals.length} comidas`, value: x.id, on: x.id === d.id })), { label: '＋ Nueva dieta', value: '__new' }]);
  if (v === '__new') { const name = await promptText('Nombre de la dieta', ''); if (!name || !name.trim()) return; const nd = newDiet(name.trim()); Dt.diets.push(nd); S.dietId = nd.id; await saveDiet(nd); }
  else if (v) S.dietId = v;
  else return;
  await saveSettings(); dietDerive(); dietRenderAll();
}
async function dietRemove(d) {
  const ok = await ask({ title: `¿Borrar «${d.name}»?`, message: 'Se borrarán sus comidas y opciones.', ok: 'Borrar', cancel: 'Cancelar', danger: true });
  if (!ok) return;
  Dt.diets = Dt.diets.filter(x => x !== d);
  await DB.del('diets', d.id);
  S.dietId = Dt.diets[0] ? Dt.diets[0].id : null;
  await saveSettings(); dietRenderAll();
  toast('Dieta borrada', { action: 'Deshacer', ms: 6000, onAction: async () => { Dt.diets.push(d); S.dietId = d.id; await saveDiet(d); await saveSettings(); dietDerive(); dietRenderAll(); } });
}
async function dietMenu(d) {
  const v = await actionSheet(d.name, [{ label: 'Editar comidas', sub: 'Añadir, quitar, ordenar o cambiar el nombre', value: 'meals' }, { label: 'Renombrar', value: 'ren' }, { label: 'Duplicar', value: 'dup' }, { label: 'Borrar dieta', value: 'del', danger: true }]);
  if (v === 'ren') {
    const name = await promptText('Renombrar dieta', d.name);
    if (name && name.trim()) { d.name = name.trim(); await saveDiet(d); dietRenderAll(); }
  } else if (v === 'dup') {
    const c = cloneDiet(d, d.name + ' (copia)');
    Dt.diets.push(c); S.dietId = c.id;
    await saveDiet(c); await saveSettings(); dietDerive(); dietRenderAll(); toast('Dieta duplicada');
  } else if (v === 'meals') editMeals(d);
  else if (v === 'del') await dietRemove(d);
}
// ✓ y ✗ del día elegido. Con ✗ se pregunta cuánto te has pasado: una comida trampa (lo que más repites) u otra cantidad.
async function dietDone(act) {
  const cur = Dt.log[logDate];
  const kcal = Math.round(dietKcalNow());
  if (!kcal) return toast('Primero añade ingredientes a tus comidas');
  if (act === 'done-ok') return setLog(logDate, cur && cur.ok ? null : { ok: true, extra: 0, kcal });
  if (act === 'done-no' && cur && !cur.ok) return setLog(logDate, null);
  const cheat = commonExtraCalories(), now = cur && !cur.ok ? cur.extra : 0;
  const v = await actionSheet('¿Cuánto te has pasado?', [
    { label: `🍰 Comida trampa · ${fK(cheat)} kcal`, value: cheat },
    { label: 'Otra cantidad', sub: 'Escribe las kcal de más que calcules', value: 'ask' },
    { label: 'No lo sé', sub: 'Solo marca el día como no cumplido', value: 0 },
  ]);
  const extra = v === 'ask' ? await askExtra(now) : v;
  if (extra != null) setLog(logDate, { ok: false, extra, kcal: cur ? cur.kcal || kcal : kcal });
}
// Elegir, añadir o editar la opción de una comida.
async function dietMealAction(act, b, d, meal) {
  if (act === 'sel') {
    const id = b.dataset.opt;
    if (d.sel[meal.id] === id) delete d.sel[meal.id]; else d.sel[meal.id] = id;
    await saveDiet(d); dietRenderAll();
  } else if (act === 'add-opt') {
    const o = { id: uid(), name: nextOptionName(meal), items: [] };
    meal.options.push(o); d.sel[meal.id] = o.id;
    await saveDiet(d); dietRenderAll();
    editOption(d, meal, o);
  } else if (act === 'edit-opt') {
    const o = meal.options.find(x => x.id === b.dataset.opt);
    if (o) editOption(d, meal, o);
  }
}
const DONE_ACTS = ['done-ok', 'done-no', 'done-extra'];
// Los botones de la pestaña y de sus páginas (diet-tab.js).
async function dietClick(e) {
  const ld = e.target.closest('[data-logday]');
  if (ld) { logDate = ld.dataset.logday; renderDietTab(); return; }
  const day = e.target.closest('#day-seg [data-day]');
  if (day) { S.dayType = day.dataset.day; await saveSettings(); dietRenderAll(); return; }
  const b = e.target.closest('[data-dt]');
  if (!b) return;
  const act = b.dataset.dt, d = curDiet();
  const meal = d && d.meals.find(m => m.id === (b.closest('[data-meal]') || {}).dataset?.meal);
  if (act === 'new-diet') return dietCreate();
  if (act === 'pick-diet') return dietPick(d);
  if (act === 'diet-menu') return dietMenu(d);
  if (act === 'edit-meals') return editMeals(d);
  if (DONE_ACTS.includes(act)) return dietDone(act);
  if (act === 'use-real') { S.getOverride = +b.dataset.real; await saveSettings(); renderAll(); return toast('Objetivo recalculado con tu gasto real'); }
  if (act === 'formula') { S.getOverride = null; await saveSettings(); renderAll(); return toast('Vuelves a usar la fórmula'); }
  if (act === 'shopping') return DietTab.openShopping();
  if (act === 'more') return DietTab.openMore();
  if (meal && act === 'open-meal') return DietTab.openMeal(meal.id);
  if (meal) return dietMealAction(act, b, d, meal);
}
$('#tab-dieta').addEventListener('click', dietClick);

/* ================= Editor de comidas ================= */
function editMeals(d) {
  const pg = openPage();
  pg.onClose = () => dietRenderAll();
  const draw = () => {
    pg.el.innerHTML = `
      <div class="page-bar"><button class="icon-btn" data-m="back">${backIcon}</button><div class="page-bar-title"><b>Comidas</b><small>${esc(d.name)}</small></div><span></span></div>
      <div class="page-body">
        ${d.meals.map((m, i) => `<div class="card r-ex" data-i="${i}"><div class="ex-head">
          <input class="meal-name" value="${esc(m.name)}" aria-label="Nombre de la comida">
          <span class="r-tools"><button class="icon-btn icon-btn-sm" data-m="up" aria-label="Subir" ${i ? '' : 'disabled'}>↑</button><button class="icon-btn icon-btn-sm" data-m="down" aria-label="Bajar" ${i < d.meals.length - 1 ? '' : 'disabled'}>↓</button><button class="icon-btn icon-btn-sm danger" data-m="del" aria-label="Borrar comida">✕</button></span>
        </div><small class="sub">${m.options.length} ${m.options.length === 1 ? 'opción' : 'opciones'}</small></div>`).join('')}
        <button class="btn btn-secondary btn-block" data-m="add">＋ Añadir comida</button>
        <div style="height:60px"></div>
      </div>`;
  };
  draw();
  pg.el.addEventListener('change', e => {
    if (!e.target.classList.contains('meal-name')) return;
    const m = d.meals[+e.target.closest('[data-i]').dataset.i];
    m.name = e.target.value.trim() || m.name;
    saveDiet(d);
  });
  pg.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const a = b.dataset.m;
    const i = +((b.closest('[data-i]') || {}).dataset?.i ?? -1);
    if (a === 'back') return popLayer();
    if (a === 'add') {
      const name = await promptText('Nombre de la comida', '');
      if (!name || !name.trim()) return;
      const o = { id: uid(), name: 'A', items: [] };
      const m = { id: uid(), name: name.trim(), options: [o] };
      d.meals.push(m); d.sel[m.id] = o.id;
    } else if (a === 'up' || a === 'down') {
      const j = a === 'up' ? i - 1 : i + 1;
      [d.meals[i], d.meals[j]] = [d.meals[j], d.meals[i]];
    } else if (a === 'del') {
      const m = d.meals[i];
      const n = m.options.reduce((x, o) => x + o.items.length, 0);
      if (n) {
        const ok = await ask({ title: `¿Quitar «${m.name}»?`, message: `Se borrarán sus ${m.options.length} opciones.`, ok: 'Quitar', cancel: 'Cancelar', danger: true });
        if (!ok) return;
      }
      d.meals.splice(i, 1); delete d.sel[m.id];
    } else return;
    await saveDiet(d);
    draw();
  });
}

/* ================= Editor de una opción: diet-option-editor.js · Alimentos: diet-foods.js ================= */

/* ================= Lista de la compra: diet-shopping.js ================= */
