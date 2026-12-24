/* Tracking · Ajustes → Health Connect (C22) y pasos en Inicio. Solo en la app Android. Leer aquí;
   mandar pesos y entrenos en health-write-ui.js (v3.13.0).
   Configuración en S.health = { weight, steps, sessions, last, lastSummary, stepsToday: {date, count}, fullDone, dates, … }
   (dates: 1 desde que Android entiende la fecha de lectura; from: por dónde seguir si Android cortó la lectura; seen: periodo
   que ya se leyó, para no traer lo que borraste; v3.16.0).
   (pending, gone y richDone son de health-runs-ui.js; goneDays y goneStarts, lo que borraste aquí y no debe volver, v3.17.0).
   Pasos de cada día en S.stepsLog (v3.6.0). «Traer todo el historial» pide el permiso de historial y lee desde 2010. */
(function () {
  'use strict';

  const P = 'HealthBridge', HOUR = 3600e3;
  const mock = () => window.__healthMock;                 // simulación para probar en el navegador
  const available = () => !!mock() || (typeof hasPlugin === 'function' && hasPlugin(P));
  const call = (method, opts = {}) => mock() ? Promise.resolve(mock()[method](opts)) : nativeCall(P, method, opts);
  const cfg = () => ({ weight: true, steps: true, sessions: true, ...(S.health || {}) });
  const setCfg = patch => { S.health = { ...cfg(), ...patch }; saveSettings(); };
  let status = null, busy = false, turn = Promise.resolve();
  /* v3.18.0 · Health Connect y Hevy guardan de uno en uno: si no, el mismo entreno podría entrar dos veces. */
  const alone = fn => (turn = turn.then(fn, fn));

  const OPTS = [['weight', 'Pesos', 'De la báscula o de otras apps'], ['steps', 'Pasos', 'Los ves en Inicio'], ['sessions', 'Actividades', 'Correr, andar, bici… con mapa, pulso y ritmo']];
  const connected = () => !!(status && status.available && status.granted && status.granted.length);
  const canLink = () => available() && !connected() && !cfg().last;      // se puede vincular y aún no se ha hecho
  const day = ms => (localISO(ms) === todayISO() ? 'hoy' : fmtD(F.dayMonYear, localISO(ms)));
  const row = (act, title, sub) => `<button class="row-btn" data-health="${act}"><span>${title}</span><small>${sub}</small></button>`;
  const GUIDE = '<button class="row-btn" data-links-guide><span>¿Cómo lo activo en mi app?</span><small>Samsung Health, Garmin, Fitbit, Google Fit, Mi Fitness…</small></button>';
  // Sin conectar: qué es, un botón y cómo se activa. Conectado: traer, qué se trae y, detrás de «Más opciones», lo demás.
  function boxHTML() {
    if (!available()) return '<p class="fine">Health Connect es de Android: en la app de Tracking para Android puedes traer tus pesos, pasos y actividades de otras apps (báscula, reloj…).</p>';
    if (!status || !status.available) return `<p class="fine">${status && status.needsUpdate ? 'Actualiza Health Connect desde Google Play para usarlo.' : 'Este móvil no tiene Health Connect.'}</p>`;
    if (!connected()) return `<p class="fine">Samsung Health, tu reloj y tu báscula dejan aquí sus datos. Conéctalo y tus pesos, pasos y carreras llegarán solos.</p>
      <button class="btn btn-primary btn-block" data-health="connect">Conectar</button>${GUIDE}`;
    const c = cfg(), missing = status.all ? '' : row('connect', 'Faltan permisos', 'Toca para darlos en Health Connect');
    return `${missing}${row('sync', busy ? 'Trayendo…' : 'Traer ahora', c.last ? ['Última vez: ' + day(c.last), esc(c.lastSummary || '')].filter(Boolean).join(' · ') : 'Todavía no has traído nada')}
      ${OPTS.map(([k, label, sub]) => `<label class="field"><span>${label}<small>${sub}</small></span><input type="checkbox" class="switch" data-health-opt="${k}" ${c[k] ? 'checked' : ''}></label>`).join('')}
      ${c.sessions ? HealthRunsUI.boxHTML(status) : ''}
      <details class="more-box"><summary>Más opciones</summary>
        ${row('full', 'Traer todo el historial', c.fullDone ? `Hecho el ${esc(fmtD(F.dayMonYear, localISO(c.fullDone)))} · puedes repetirlo` : 'Pesos, pasos y actividades de todos los años')}
        ${goneCount() ? row('back', `Recuperar lo que borré (${goneCount()})`, 'Vuelve a traer los pesos y actividades que quitaste aquí') : ''}
        ${window.HealthWriteUI ? HealthWriteUI.html(status) : ''}${status.all ? row('connect', 'Permisos', 'Todo permitido') : ''}${widgetHTML()}${GUIDE}</details>`;
  }
  /* v3.17.0 · Lo que borras en Tracking no vuelve en la próxima lectura. En Samsung Health y Health Connect no se toca nada.
     No hace falta avisar al deshacer: lo que ya está en la app nunca se trae otra vez. */
  const forgetWeight = date => { if (cfg().last) setCfg({ goneDays: HealthImport.forgetDay(cfg().goneDays, date) }); };
  const forgetSession = w => { if (cfg().last && w.source === 'health') setCfg({ goneStarts: HealthImport.forgetStart(cfg().goneStarts, w.start) }); };
  const goneCount = () => HealthImport.goneCount(cfg(), entries, G.workouts) + HealthRunsUI.goneCount();
  async function bringBack() {
    if (!(await ask({ title: '¿Volver a traer lo que borraste?', message: 'Se vuelve a leer todo tu historial de Health Connect. Lo demás se queda como está.', ok: 'Traer', cancel: 'Cancelar' }))) return;
    await HealthRunsUI.bringBack();
    setCfg({ goneDays: {}, goneStarts: [] });
    full();
  }
  // v3.7.0 · widget de pasos: para que se actualice con la app cerrada hace falta el permiso «en segundo plano».
  function widgetHTML() {
    if (status.background == null && !mock()) return '';
    return `${row('background', 'Widget de pasos', status.background ? 'Se actualiza solo cada ~30 minutos' : 'Toca para dejar que se actualice solo (permiso «en segundo plano»)')}
      <p class="fine">Para ponerlo: mantén pulsado el fondo de la pantalla de inicio → Widgets → Tracking.</p><p class="fine" id="hc-origin"></p>`;
  }
  // La línea pequeña del bloque de Ajustes: si está conectado se sabe sin abrirlo.
  function stateText() {
    if (!connected()) return 'Samsung Health, tu reloj o tu báscula';
    return cfg().last ? `Conectado · última vez ${day(cfg().last)}` : 'Conectado';
  }
  async function refresh() {
    if (available()) {
      try { status = await call('status'); }
      catch (error) { console.warn('Health Connect:', error); status = null; }
    }
    for (const [d, r] of hoursCache) if (!r) hoursCache.delete(d);   // C66: tras conectar o cambiar permisos, se vuelven a pedir
    const box = document.getElementById('health-box');
    if (box) {
      const open = !!box.querySelector('.more-box[open]');
      box.innerHTML = boxHTML();
      if (open) box.querySelector('.more-box')?.setAttribute('open', '');
      showOrigin();
      document.getElementById('health-state').textContent = stateText();
    }
    renderSteps();
  }

  // De qué apps vienen hoy los pasos (Samsung Health con el reloj, Google Fit…).
  async function showOrigin() {
    const el = document.getElementById('hc-origin');
    const r = el && window.StepsHours ? await hours(todayISO()) : null;
    const names = r ? StepsHours.origins(r.origins) : [];
    if (el && names.length) el.innerHTML = `Tus pasos de hoy vienen de: <b>${names.map(esc).join(', ')}</b>. <button class="link-btn" data-st-origin-help>¿Y mi reloj?</button>`;
  }
  async function addWeights(list) {
    for (const e of list) await upsert(e);
    return list.length;
  }
  async function addSessions(found, counts) {
    for (const s of found.add) {
      try { if (await RunUI.saveActivity({ type: s.type, name: s.name, points: s.points })) counts[s.type] = (counts[s.type] || 0) + 1; }
      catch (error) { console.warn('Actividad de Health Connect no guardada:', error); }
    }
  }
  // Actividades sin recorrido: un entreno con un ejercicio de cardio (tiempo y distancia).
  async function addPlain(list, counts) {
    for (const p of list) {
      const before = G.exercises.length, ex = findOrCreateExercise(p.exercise);
      if (G.exercises.length > before) { ex.muscle = 'Cardio'; await DB.put('exercises', ex); }
      const w = { id: uid(), title: p.title, routineId: null, start: p.start, end: p.end, notes: p.note, source: 'health',
        exercises: [{ exId: ex.id, notes: '', sets: [{ type: 'normal', kg: 0, reps: 0, km: p.km, sec: p.sec }] }] };
      await DB.put('workouts', w);
      G.workouts.push(w);
      counts.plain = (counts.plain || 0) + 1;
    }
    if (list.length) { gymDerive(); gymRenderAll(); }
  }
  // Con el APK 3.14.0, correr, andar, montaña y bici llegan enteras (health-runs-ui.js); el resto, como siempre.
  async function addActivities(sessions, counts, full) {
    const gone = cfg().goneStarts || [];
    if (await HealthRunsUI.take(sessions, counts, { full })) return addPlain(HealthImport.plainSessions(G.workouts, (sessions || []).filter(s => !HealthRuns.isRich(s)), gone), counts);
    const found = HealthImport.newSessions([...G.workouts, ...gone.map(start => ({ start }))], sessions);
    await addSessions(found, counts);
    return addPlain(HealthImport.plainSessions(G.workouts, sessions, [...gone, ...found.add.map(s => s.start)]), counts);
  }
  async function addAll(c, r, counts, full) {
    if (c.weight) counts.weight = await addWeights(HealthImport.newWeights(entries, r.weights, cfg().goneDays));
    if (c.sessions) await addActivities(r.sessions, counts, full);
    if (c.steps && r.steps) {
      const before = Object.keys(S.stepsLog || {}).length;
      S.stepsLog = HealthImport.mergeSteps(S.stepsLog, r.steps);
      counts.steps = Object.keys(S.stepsLog).length - before;
    }
  }
  async function sync({ quiet = false, full = false } = {}) {
    if (busy || !available()) return;
    busy = true; refresh();
    if (full) toast('Trayendo todo el historial: puede tardar un poco');
    const c = cfg(), counts = {};
    const again = !full && HealthImport.redo(c, status && status.history).full, seen = full ? null : again ? HealthImport.seenSpan(c) : c.seen || null;
    full = full || again;
    const since = HealthImport.readSince({ last: c.last, full, from: c.from });
    try {
      const all = await call('read', { since, types: { weight: c.weight, steps: c.steps, sessions: c.sessions } }) || {}, r = HealthImport.unseen(all, seen);
      await alone(async () => {
        await addAll(c, r, counts, full);
        await HevyTextUI.fromHealth(r.sessions);         // v3.15.0: Hevy manda aquí la hora y la duración, no las series
      });
      const today = todayISO();
      const patch = { last: Date.now(), dates: 1, seen, from: HealthImport.cutAt(all.sessions), lastSummary: HealthImport.summary(counts), ...(full ? { fullDone: Date.now() } : {}) };
      if (c.steps && r.steps) patch.stepsToday = { date: today, count: HealthImport.stepsOn(r.steps, today) };
      setCfg(patch);
      renderAll();
      pushWidget();
      if (!quiet || (!Nav.asking() && Object.entries(counts).some(([k, n]) => k !== 'steps' && n > 0))) toast(`Health Connect: ${patch.lastSummary}`);
    } catch (error) { if (!quiet) toast('No se pudo leer Health Connect'); console.warn('Health Connect:', error); }
    busy = false; refresh();
  }
  async function connectBackground() {
    try { status = { ...status, ...(await call('connectBackground')) }; }
    catch (error) { toast('No se pudo pedir el permiso'); console.warn('Health Connect, segundo plano:', error); }
    if (status && !status.background) toast('Sin ese permiso, el widget se actualiza al abrir la app');
    await refresh();
    pushWidget();
  }
  // v3.13.0 · pasos de los 7 días anteriores a hoy para el widget grande de la semana.
  const lastDays = () => Object.fromEntries(Object.entries(S.stepsLog || {}).filter(([d]) => d >= IsoDate.addDays(todayISO(), -7) && d < todayISO()));
  // Pasa al widget los pasos de hoy, el objetivo y el último peso (para las kcal). Solo en la app Android.
  function pushWidget() {
    if (mock() || !available()) return;
    const s = steps();
    nativeCall(P, 'widgetSync', { count: s.today || 0, goal: Steps.goalOf(S.stepsGoal), kg: entries.length ? entries[entries.length - 1].kg : 0, days: lastDays() })
      .catch(error => console.warn('Widget de pasos (necesita el APK 3.7.0):', error));
  }
  async function connect() {
    try { status = { ...status, ...(await call('connect')) }; }
    catch (error) { toast('No se pudo abrir Health Connect'); console.warn('Health Connect:', error); }
    await refresh();
    if (status && status.granted && status.granted.length) sync({ full: !cfg().fullDone });
  }
  // Todo el historial: primero el permiso de historial (si el móvil lo tiene); sin él Android da solo ~30 días antes de conectar.
  async function full() {
    if (status && !status.history) {
      try { status = { ...status, ...(await call('connectHistory')) }; }
      catch (error) { console.warn('Health Connect, permiso de historial:', error); }
      if (!status.history) toast('Tu móvil solo deja traer los 30 días anteriores a conectar');
    }
    await sync({ full: true });
  }

  function renderSteps() {
    if (window.Home) Home.renderSteps();
  }
  // Para Inicio: pasos de hoy y si se pueden mostrar.
  function steps() {
    const c = cfg(), s = c.stepsToday;
    return { available: available() && !!(status ? status.available !== false : true), enabled: c.steps, connected: !!(status && status.granted && status.granted.length),
      today: s && s.date === todayISO() ? s.count : null };
  }

  // v3.7.0 · pasos de un día hora a hora y de qué apps vienen (APK 3.7.0). null si no se puede.
  // C66 · Los días pasados se recuerdan hasta volver a abrir la app, también los que dieron null (sin APK 3.7.0 o
  // sin datos): así no se vuelven a pedir cada vez que se pinta Inicio. Hoy siempre se pide de nuevo.
  const hoursCache = new Map();
  async function hours(date) {
    const st = steps();
    if (!st.available || !st.connected || !st.enabled) return null;
    const past = date !== todayISO();
    if (past && hoursCache.has(date)) return hoursCache.get(date);
    let out = null;
    try {
      const r = await call('hours', { date });
      if (r && Array.isArray(r.hours)) out = r;
    } catch (error) { console.warn('Health Connect, pasos por horas (necesita el APK 3.7.0):', error); }
    if (past) hoursCache.set(date, out);
    return out;
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-health]');
    if (!b) return;
    const act = b.dataset.health;
    return act === 'connect' ? connect() : act === 'full' ? full() : act === 'background' ? connectBackground() : act === 'back' ? bringBack() : sync();
  });
  document.addEventListener('change', e => {
    const i = e.target.closest('[data-health-opt]');
    if (i) { setCfg({ [i.dataset.healthOpt]: i.checked }); renderSteps(); }
  });
  // v3.9.0 · Solo los pasos de hoy (una lectura rápida): al abrir la app y al volver a ella, para que Inicio, la página
  // de pasos y el widget no enseñen pasos de hace una hora ni 0 al pasar la medianoche.
  let todayBusy = false;
  async function syncToday() {
    const c = cfg();
    if (todayBusy || busy || !c.steps || !steps().connected) return;
    todayBusy = true;
    try {
      const today = todayISO(), since = new Date(`${today}T00:00:00`).getTime();
      const r = await call('read', { since, types: { weight: false, steps: true, sessions: false } }) || {};
      if (Array.isArray(r.steps)) {
        S.stepsLog = HealthImport.mergeSteps(S.stepsLog, r.steps);
        setCfg({ stepsToday: { date: today, count: HealthImport.stepsOn(r.steps, today) } });
        renderSteps();
        window.StepsPage?.refresh();
        pushWidget();
      }
    } catch (error) { console.warn('Health Connect, pasos de hoy:', error); }
    todayBusy = false;
  }
  // Al abrir la app y al volver a ella: los pasos de hoy siempre; el resto, como mucho una vez cada hora.
  async function auto() {
    await refresh();
    if (!(status && status.granted && status.granted.length)) return;
    if (Date.now() - (cfg().last || 0) > HOUR) sync({ quiet: true });
    else syncToday();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') auto(); });
  setTimeout(auto, 1500);
  window.HealthUI = { available, canLink, refresh, sync, alone, steps, connect, hours, pushWidget, call, forgetWeight, forgetSession, status: () => status };
})();
