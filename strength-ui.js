/* Tracking · v3.19.0 · «Tus músculos» → Fuerza: una medalla por músculo (Bronce, Plata, Oro, Platino, Diamante), cuánto
   falta para la siguiente y, al tocar un grupo, la de cada ejercicio con sus kilos. Cálculos: strength-levels.js.
   ups(entreno) dice qué músculos suben de medalla con él (lo enseña la página del entreno). */
'use strict';

window.StrengthUI = (() => {
  const VARS = ['--l1', '--l2', '--l3', '--l4', '--l5'];
  const unit = () => GymUnits.unitFor('weight');
  const kg = v => `${GymUnits.formatWeight(Math.round(v * 2) / 2)} ${unit()}`;

  /* ---------- Datos ---------- */
  // Tu peso el día de cada marca: el registro más cercano (están ordenados por fecha).
  function weightAt(ms) {
    const day = isoToIdx(localISO(ms)), idx = D.idx;
    if (!idx.length) return null;
    let lo = 0, hi = idx.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (idx[mid] < day) lo = mid + 1; else hi = mid; }
    const near = lo > 0 && day - idx[lo - 1] < Math.abs(idx[lo] - day) ? lo - 1 : lo;
    return D.trend[near];
  }
  const me = () => ({ sex: S.sex, kg: entries.length ? D.trend[D.trend.length - 1] : S.weightManual || null, kgAt: weightAt });
  const ready = who => (who.sex === 'h' || who.sex === 'm') && who.kg > 0;
  /* Nivel de cada ejercicio con historial. only: grupos que interesan (todos si no se dice) · counts: qué sesiones cuentan. */
  function levels(who, only = null, counts = () => true) {
    const list = [];
    for (const [id, sessions] of exHist) {
      const ex = exById.get(id), regions = ex && StrengthLevels.find(ex.name) ? MusclesUI.regionsOf(id).primary : [], groups = MuscleMap.groupsOf(regions);
      if (!groups.length || (only && !groups.some(g => only.has(g)))) continue;
      const level = StrengthLevels.ofExercise(ex.name, sessions.filter(counts).map(h => ({ start: h.w.start, sets: h.ex.sets })), who);
      if (level) list.push({ ...level, id, name: ex.name, regions, groups });
    }
    return list;
  }

  /* ---------- Piezas ---------- */
  const medal = level => `<svg class="medal" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l14.700 8.500v17L20 37 5.300 28.500v-17z" style="--c:var(${VARS[level - 1]})"/><text x="20" y="26" text-anchor="middle">${level}</text></svg>`;
  const title = x => StrengthLevels.NAMES[x.level - 1];
  function needText(x) {
    if (x.need == null) return 'Has llegado a la última';
    return `${x.unit === 'reps' ? nOf(x.need, 'rep.', 'reps') : kg(x.need)} para <b>${StrengthLevels.NAMES[x.level]}</b>`;
  }
  function rowHTML(name, x, attr, small) {
    return `<button class="lv-row" ${attr}>${medal(x.level)}<b>${esc(name)} <small>${title(x)}</small></b>
      <span class="progress"><i style="--c:var(${VARS[x.level - 1]});width:${Math.max(3, Math.round(x.part * 100))}%"></i></span>
      <span class="lv-foot"><span>${small}</span><span>${needText(x)}</span></span>${chevIcon}</button>`;
  }

  /* ---------- Pestaña Fuerza ---------- */
  const askHTML = (text, goto, button) => `<div class="card empty-card"><p>${text}</p><button class="btn btn-primary btn-block" data-goto="${goto}">${button}</button></div>`;
  function html() {
    const who = me();
    if (!who.kg) return askHTML('Tu nivel depende de lo que pesas. Apunta tu peso y aquí saldrán tus medallas.', 'peso/resumen', 'Ir a Peso');
    if (!ready(who)) return askHTML('Los niveles son distintos para hombres y mujeres. Dinos tu sexo en tu perfil y aquí saldrán tus medallas.', 'ajustes:profile', 'Abrir mi perfil');
    const { zones, groups } = StrengthLevels.summary(levels(who)), none = MuscleMap.GROUPS.filter(g => !groups.some(x => x.name === g));
    if (!groups.length) return '<div class="card empty-card"><p>Aquí saldrá una medalla por cada músculo cuando hagas ejercicios con peso: press de banca, sentadilla, remo, curl…</p></div>';
    return `<div class="lv"><section class="card mm-card">${MusclesUI.pair(zones)}${MusclesUI.nameList}${MusclesUI.legend(StrengthLevels.NAMES, VARS)}</section>
      <h3 class="section-title">Tu mejor ejercicio de cada músculo</h3>
      <div class="card list-wrap">${groups.map(g => rowHTML(g.name, g.best, `data-mu-group="${g.name}"`, `${esc(g.best.name)}: ${shown(g.best).replace(/ /g, '\u00a0')}`)).join('')}</div>
      ${none.length ? `<p class="fine">Sin medalla todavía: ${MuscleMap.names(none, 8)}. Sale al hacer un ejercicio con peso de los habituales.</p>` : ''}${noteHTML()}</div>`;
  }
  const shown = x => (x.unit === 'reps' ? (x.reps ? nOf(x.reps, 'rep.', 'reps') : 'con ayuda') : kg(x.kg));
  const noteHTML = () => `<p class="fine">Los kilos son tu 1RM estimado: lo que podrías levantar una vez. Cuenta tu mejor marca de siempre, con tu peso y tu sexo, así que no baja si dejas un ejercicio. Es orientativo: banca, sentadilla y peso muerto usan datos publicados; los demás, una aproximación a partir de ellos.</p>`;

  /* ---------- Un grupo: la medalla de cada ejercicio ---------- */
  // Lo que pide cada medalla con tu peso de hoy; las que ya tienes, resaltadas.
  function limitsHTML(x) {
    const cell = (v, i) => `<span${x.level >= i + 2 ? ' class="got"' : ''}><small>${StrengthLevels.NAMES[i + 1]}</small>${x.unit === 'reps' ? nOf(v, 'rep.', 'reps') : `${GymUnits.formatWeight(Math.round(v))} ${unit()}`}</span>`;
    return `<p class="lv-limits">${x.limits.map(cell).join('')}</p>`;
  }
  function openGroup(name) {
    const list = levels(me()).filter(x => x.groups.includes(name)).sort((a, b) => b.score - a.score);
    const pg = Nav.page({ title: name, sub: 'Fuerza', body: () => `<div class="lv"><div class="card list-wrap">${list.map(x => rowHTML(x.name, x, `data-lv-ex="${esc(x.id)}"`, shown(x))
      + limitsHTML(x)).join('')}</div>${noteHTML()}</div>` });
    pg.el.addEventListener('click', e => { const b = e.target.closest('[data-lv-ex]'); if (b) openExercise(b.dataset.lvEx); });
  }

  /* ---------- ¿Subió alguna medalla con este entreno? ---------- */
  // Compara lo que había justo antes con lo que hay contándolo. La primera medalla de un músculo no es una subida.
  function ups(w) {
    const who = me(), groups = new Set(w.exercises.flatMap(e => MuscleMap.groupsOf(MusclesUI.regionsOf(e.exId).primary)));
    if (!ready(who) || !groups.size) return [];
    const at = counts => StrengthLevels.summary(levels(who, groups, counts)).groups;
    const before = new Map(at(h => h.w.start < w.start).map(g => [g.name, g.best.level])), after = at(h => h.w.start <= w.start);
    return after.filter(g => groups.has(g.name) && g.best.level > (before.get(g.name) ?? 5))
      .map(g => ({ name: g.name, level: g.best.level, title: title(g.best), exercise: g.best.name }));
  }

  return Object.freeze({ html, openGroup, ups, medal, levels: () => levels(me()) });
})();
