/* Tracking · importar entrenos en CSV: Hevy (se lee aquí) y, desde v3.14.0, Strong y FitNotes (workout-csv.js).
   Propone unir nombres de ejercicio parecidos y crear rutinas, y guarda los entrenos que no estaban. Los que coinciden en hora con
   otro tuyo (hevy-clash.js) o con el que trajo Health Connect sin series no se repiten (v3.18.0). */
'use strict';

(function () {
  const MONTHS = { ene: 0, jan: 0, feb: 1, mar: 2, abr: 3, apr: 3, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11, dec: 11 };
  const month = t => MONTHS[norm(t).replace(/\./g, '').slice(0, 3)];
  function parseHevyDate(s) {
    s = String(s || '').trim().replace(/\sde\s/gi, ' ');
    let m = s.match(/^(\d{1,2})\s+([^\s\d,]+)\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);
    if (m) return month(m[2]) == null ? NaN : new Date(+m[3], month(m[2]), +m[1], +m[4], +m[5]).getTime();
    m = s.match(/^([^\s\d,]+)\s+(\d{1,2}),?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})/);
    if (m) return month(m[1]) == null ? NaN : new Date(+m[3], month(m[1]), +m[2], +m[4], +m[5]).getTime();
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime();
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})/);
    if (m) return new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]).getTime();
    return Date.parse(s);
  }
  const num = v => { const n = parseFloat(String(v || '').replace(',', '.')); return isNaN(n) ? 0 : n; };
  function nameKey(name) {
    return norm(name).replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(Boolean)
      .map(w => (w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w))
      .filter(w => !['de', 'con', 'en', 'la', 'el', 'a', 'al'].includes(w)).join(' ');
  }
  const wid = s => s.id || 'hevy-' + HevyText.hidOf(s.title, s.start);

  /* ---------- Leer el CSV ---------- */
  function columns(head) {
    const col = k => head.indexOf(k);
    return { title: col('title'), start: col('start_time'), end: col('end_time'), desc: col('description'), ex: col('exercise_title'), notes: col('exercise_notes'), idx: col('set_index'), type: col('set_type'), kg: col('weight_kg'), lbs: col('weight_lbs'), reps: col('reps'), km: col('distance_km'), sec: col('duration_seconds'), sup: col('superset_id') };
  }
  function setOf(r, C) {
    let kg = C.kg >= 0 ? num(r[C.kg]) : 0;
    if (!kg && C.lbs >= 0 && num(r[C.lbs])) kg = Math.round(num(r[C.lbs]) * 0.45359237 * 100) / 100;
    const type = (r[C.type] || 'normal').trim().toLowerCase().replace(/[^a-z]/g, '');
    const set = { i: num(r[C.idx]), type: SET_TYPES[type] ? type : type === 'drop' ? 'dropset' : 'normal', kg, reps: Math.round(num(r[C.reps])) };
    if (C.km >= 0 && num(r[C.km])) set.km = num(r[C.km]);
    if (C.sec >= 0 && num(r[C.sec])) set.sec = num(r[C.sec]);
    return set;
  }
  // Filas → sesiones { title, start, end, notes, ex: Map(nombre → {name, notes, sup, sets}) } y recuento por nombre.
  function readRows(rows, C) {
    const sessions = new Map(), nameCount = new Map();
    let bad = 0;
    for (const r of rows) {
      const title = (r[C.title] || 'Entreno').trim(), st = parseHevyDate(r[C.start]), exn = (r[C.ex] || '').trim();
      if (isNaN(st) || !exn) { bad++; continue; }
      const key = `${title}|${r[C.start]}`;
      if (!sessions.has(key)) {
        let en = parseHevyDate(r[C.end]);
        if (isNaN(en) || en < st) en = st + 60 * 60000;
        sessions.set(key, { title, start: st, end: en, notes: C.desc >= 0 ? (r[C.desc] || '') : '', ex: new Map() });
      }
      const s = sessions.get(key);
      if (!s.ex.has(exn)) s.ex.set(exn, { name: exn, notes: C.notes >= 0 ? (r[C.notes] || '') : '', sup: C.sup >= 0 ? (r[C.sup] || '').trim() : '', sets: [] });
      s.ex.get(exn).sets.push(setOf(r, C));
      nameCount.set(exn, (nameCount.get(exn) || 0) + 1);
    }
    return { list: [...sessions.values()], nameCount, bad };
  }
  // Grupos de nombres parecidos (se propone unirlos con el nombre más usado).
  function mergeGroups(nameCount) {
    const groups = new Map();
    for (const [n, c] of nameCount) { const k = nameKey(n); if (!groups.has(k)) groups.set(k, []); groups.get(k).push({ n, c }); }
    const accents = n => (n.match(/[áéíóúñü]/gi) || []).length;
    return [...groups.values()].filter(g => g.length > 1).map(g => { g.sort((a, b) => b.c - a.c || accents(b.n) - accents(a.n)); return { names: g, target: g[0].n, on: true }; });
  }
  // Una rutina por título, a partir del último entreno con ese título. Salen marcadas las que no tienes, ni con ese nombre ni con esos ejercicios.
  function routineOptions(list) {
    const titles = new Map(), have = [...G.routines], names = new Map(G.exercises.map(e => [norm(e.name), e.id])), map = (S.hevy || {}).map || {};
    const idOf = name => { const id = map[HevyText.tidOf(name)]; return exById.has(id) ? id : names.get(norm(name)) || norm(name); };
    for (const s of list) { const t = titles.get(s.title) || { n: 0, last: null }; t.n++; if (!t.last || s.start > t.last.start) t.last = s; titles.set(s.title, t); }
    return [...titles].sort((a, b) => b[1].n - a[1].n).map(([title, v]) => {
      const exercises = [...v.last.ex.keys()].map(name => ({ exId: idOf(name) })), on = !WorkoutRoutine.find({ title, exercises }, have);
      if (on) have.push({ name: title, exercises });
      return { title, n: v.n, last: v.last, on };
    });
  }

  /* ---------- Contra lo que ya hay ---------- */
  /* Los que faltan → [{ s, stub, mine }]. stub: el de Health Connect sin series, que se sustituye; mine: los tuyos de ese rato.
     Si ya dijiste que se queda el tuyo («Volver al tuyo»), no falta. */
  function missing(app, list) {
    const all = HevyClashUI.workouts(), byId = new Map(G.workouts.map(w => [w.id, w]));
    if (app === 'FitNotes') return list.filter(s => !byId.has(wid(s))).map(s => ({ s, stub: null, mine: [] }));       // no da la hora
    // El de aquí que ya es este: el mismo id, otro de Hevy que empieza en ese minuto (por ejemplo, pegado como texto) o uno tuyo igual.
    const here = s => {
      const w = byId.get(wid(s)) || HevyText.already(s, all);
      return w && (w.id === wid(s) || HevyClash.fromHevy(w) || HevyClash.sameSets(w, { exercises: [...s.ex.values()] })) ? w : null;
    };
    const pairs = list.map(s => [s, here(s)]), known = new Set(pairs.map(p => p[1])), take = HevyClash.taker(all.filter(w => !known.has(w)));
    return pairs.filter(p => !p[1]).map(([s]) => ({ s, stub: HevyApi.stubOf(s, all), mine: take(s) })).filter(x => !x.mine.some(w => w.hevyKeep));
  }

  /* ---------- Pantalla ---------- */
  function pageHTML(x) {
    const { app, list, nameCount, bad, merges, routineOpts, fresh } = x, newCount = fresh.length, clash = fresh.filter(f => HevyClash.undecided(f.mine)).length;
    const totalSets = list.reduce((a, s) => a + [...s.ex.values()].reduce((b, e) => b + e.sets.length, 0), 0);
    const dates = list.map(s => s.start).sort((a, b) => a - b);
    return `<div class="page-bar"><button class="icon-btn" data-h="back">${backIcon}</button>
        <div class="page-bar-title"><b>Importar de ${app}</b><small>Se guarda solo en este móvil</small></div><span></span></div>
      <div class="page-body">
        <div class="card"><div class="quick-val">${nOf(list.length, 'entreno')}</div>
          <p class="sub" style="margin:4px 0 0">${nOf(totalSets, 'serie')} · ${nOf(nameCount.size, 'ejercicio')} · ${fmtWDate(dates[0])} → ${fmtWDate(dates[dates.length - 1])}</p>
          ${newCount < list.length ? `<p class="sub">${list.length - newCount} ya estaban importados y se saltarán.</p>` : ''}
          ${app === 'FitNotes' ? '<p class="sub">FitNotes no guarda la hora ni la duración: se pone cada entreno a las 12:00 y de una hora.</p>' : ''}
          ${bad ? `<p class="sub bad">${bad} filas no se han entendido y se ignorarán.</p>` : ''}</div>
        ${clash ? HevyClashUI.cardHTML([], HevyClashUI.mode(), { app, many: clash }) : ''}
        ${merges.length ? `<h3 class="section-title">Unificar nombres duplicados</h3>
        <p class="fine">Estos nombres parecen el mismo ejercicio. Marca los que quieras unir; se usará el nombre más usado.</p>
        <div class="card list-wrap">${merges.map((m, i) => `<label class="check-row"><input type="checkbox" class="switch" data-merge="${i}" ${m.on ? 'checked' : ''}>
          <span>${m.names.map(n => `${esc(n.n)} <small class="sub">(${n.c})</small>`).join('<br>')}<small class="accent">→ ${esc(m.target)}</small></span></label>`).join('')}</div>` : ''}
        <h3 class="section-title">Crear rutinas</h3>
        <p class="fine">A partir del último entreno de cada tipo. Desmarca las que no quieras.</p>
        <div class="card list-wrap">${routineOpts.map((r, i) => `<label class="check-row"><input type="checkbox" class="switch" data-rt="${i}" ${r.on ? 'checked' : ''}>
          <span>${esc(r.title)}<small class="sub">${nOf(r.n, 'entreno')} · último ${fmtWDate(r.last.start)}</small></span></label>`).join('')}</div>
        <button class="btn btn-primary btn-block btn-big" data-h="go" style="margin-top:18px">Importar ${nOf(newCount, 'entreno')}</button>
        <div style="height:40px"></div></div>`;
  }

  /* ---------- Guardar ---------- */
  /* map (S.hevy.map): qué ejercicio tuyo es cada nombre, decidido aquí o al pegar. Se apunta también lo que se decida ahora. */
  function workoutMaker(merges, map) {
    const rename = new Map(), find = HevyLinkUI.finder(map), { tidOf } = HevyText;
    merges.filter(m => m.on).forEach(m => m.names.forEach(n => rename.set(n.n, m.target)));
    const idFor = n => { const name = rename.get(n) || n; return (map[tidOf(n)] = find({ tid: tidOf(name), name })); };
    return s => {
      const exs = [];
      for (const e of s.ex.values()) {
        const id = idFor(e.name), sets = e.sets.sort((a, b) => a.i - b.i).map(({ i, ...rest }) => rest), prev = exs.find(x => x.exId === id);
        if (prev) prev.sets.push(...sets); else exs.push({ exId: id, notes: e.notes, ...(e.sup ? { sup: 'h' + HevyText.hash(s.title + s.start + e.sup) } : {}), sets });
      }
      return { id: wid(s), title: s.title, routineId: null, start: s.start, end: s.end, notes: s.notes, exercises: exs };
    };
  }
  /* mode: con cuáles quedarse si coinciden con otros tuyos. → cuántos entran. */
  async function saveWorkouts(x, toWorkout, mode) {
    const list = [], gone = [];
    for (const { s, stub, mine } of missing(x.app, x.list)) {
      const how = HevyClash.pick(mode, mine);
      if (how === 'mine') continue;
      const w = toWorkout(HevyLinkUI.joinNotes(s, stub));
      w.routineId = HevyLinkUI.routineOf(w);
      if (x.app === 'Hevy') w.hevySig = HevyClash.sig(w);                // así llegó: si luego cambia aquí, se nota
      const r = HevyClash.settle(how, w, mine);
      if (x.app !== 'Hevy') delete r.save.hevySig;
      list.push(r.save); gone.push(...r.drop, ...(stub ? [stub] : []));
    }
    await HevyLinkUI.store(list, gone);
    return list.length;
  }
  async function save(x, mode) {
    const map = { ...((S.hevy || {}).map || {}) }, toWorkout = workoutMaker(x.merges, map), order = G.routines.length;
    const routines = x.routineOpts.filter(o => o.on).map((o, i) => WorkoutRoutine.make(toWorkout(o.last), { id: uid(), order: order + i }));
    G.routines.push(...routines);
    await DB.putMany('routines', routines);
    const n = await saveWorkouts(x, toWorkout, mode);
    S.hevy = { ...(S.hevy || {}), map };
    await saveSettings();
    popLayer();
    showTab('entreno');
    showGymView('rutinas');
    toast(`Importados ${nOf(n, 'entreno')}${routines.length ? ` y ${nOf(routines.length, 'rutina')}` : ''}`, { ms: 4000 });
  }

  function gymHevyImport(text) {
    const rows = WorkoutCsv.parse(text, ',');
    if (rows.length < 2) return toast('El CSV está vacío');
    const C = columns(rows[0].map(h => h.trim().toLowerCase()));
    if (C.start < 0 || C.ex < 0) return toast('Este CSV no parece de Hevy');
    return openReview('Hevy', readRows(rows.slice(1), C));
  }
  // CSV de Strong o FitNotes. Si el archivo no dice si el peso va en kilos o libras, se pregunta.
  async function gymCsvImport(text) {
    const app = { strong: 'Strong', fitnotes: 'FitNotes' }[WorkoutCsv.detect(text)];
    if (!app) return toast('Este CSV no parece de Strong ni de FitNotes');
    let unit = 'kg';
    if (WorkoutCsv.needsUnit(text)) {
      unit = await actionSheet(`¿En qué unidad están los pesos de ${app}?`, [{ label: 'Kilos (kg)', value: 'kg' }, { label: 'Libras (lb)', sub: 'Se pasan a kilos', value: 'lb' }]);
      if (!unit) return null;
    }
    return openReview(app, WorkoutCsv.read(text, { unit }));
  }
  function openReview(app, read) {
    if (!read.list.length) return toast('No he encontrado entrenos en el CSV');
    const x = { app, ...read, fresh: missing(app, read.list), merges: mergeGroups(read.nameCount), routineOpts: routineOptions(read.list).map(r => ({ ...r, on: r.on && app !== 'FitNotes' })) };
    const pg = openPage();
    pg.el.innerHTML = pageHTML(x);
    pg.el.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.merge != null) x.merges[+t.dataset.merge].on = t.checked;
      if (t.dataset.rt != null) x.routineOpts[+t.dataset.rt].on = t.checked;
    });
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-h]');
      if (!b) return;
      if (b.dataset.h === 'back') return popLayer();
      b.disabled = true; b.textContent = 'Importando…';
      const mode = HevyClashUI.picked(pg.el) || 'hevy';
      HealthUI.alone(() => save(x, mode)).catch(error => { toast('No se pudo importar el CSV'); console.warn('Importar entrenos:', error); });
    });
    return pg;
  }

  window.gymHevyImport = gymHevyImport;
  window.gymCsvImport = gymCsvImport;
})();
