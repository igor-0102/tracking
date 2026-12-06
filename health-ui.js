/* Tracking · Ajustes → Health Connect (C22) y pasos en Inicio. Solo lectura; solo en la app Android.
   Configuración en S.health = { weight, steps, sessions, last, lastSummary, stepsToday: {date, count}, fullDone }.
   Pasos de cada día en S.stepsLog (v3.6.0). «Traer todo el historial» pide el permiso de historial y lee desde 2010. */
(function () {
  'use strict';

  const P = 'HealthBridge', HOUR = 3600e3;
  const mock = () => window.__healthMock;                 // simulación para probar en el navegador
  const available = () => !!mock() || (typeof hasPlugin === 'function' && hasPlugin(P));
  const call = (method, opts = {}) => mock() ? Promise.resolve(mock()[method](opts)) : nativeCall(P, method, opts);
  const cfg = () => ({ weight: true, steps: true, sessions: true, ...(S.health || {}) });
  const setCfg = patch => { S.health = { ...cfg(), ...patch }; saveSettings(); };
  let status = null, busy = false;

  const OPTS = [['weight', 'Pesos', 'De la báscula o de otras apps'], ['steps', 'Pasos', 'Se ven en Inicio'], ['sessions', 'Actividades con recorrido', 'Correr, andar, montaña y bici']];
  function boxHTML() {
    if (!available()) return '<p class="fine">Health Connect es de Android: en la app de Tracking para Android puedes traer tus pesos, pasos y actividades de otras apps (báscula, reloj…).</p>';
    if (!status || !status.available) return `<p class="fine">${status && status.needsUpdate ? 'Actualiza Health Connect desde Google Play para usarlo.' : 'Este móvil no tiene Health Connect.'}</p>`;
    const c = cfg(), connected = status.granted && status.granted.length;
    return `${OPTS.map(([k, label, sub]) => `<label class="field"><span>${label}<small class="fine"> · ${sub}</small></span><input type="checkbox" data-health-opt="${k}" ${c[k] ? 'checked' : ''}></label>`).join('')}
      <button class="row-btn" data-health="connect"><span>${connected ? 'Permisos de Health Connect' : 'Conectar con Health Connect'}</span><small>${connected ? (status.all ? 'Todo permitido' : 'Faltan algunos permisos') : 'Solo lectura: Tracking no escribe nada'}</small></button>
      ${connected ? `<button class="row-btn" data-health="sync"><span>${busy ? 'Trayendo…' : 'Traer ahora'}</span><small>${c.last ? `Última vez: ${esc(fmtD(F.dayMonYear, localISO(c.last)))} · ${esc(c.lastSummary || '')}` : 'Todavía no has traído nada'}</small></button>
      <button class="row-btn" data-steps-goal><span>Objetivo de pasos</span><small>${Steps.fmt(Steps.goalOf(S.stepsGoal))} al día · velocímetro de Inicio</small></button>
      <button class="row-btn" data-health="full"><span>Traer todo el historial</span><small>${c.fullDone ? `Hecho el ${esc(fmtD(F.dayMonYear, localISO(c.fullDone)))} · puedes repetirlo` : 'Pesos, pasos y actividades de todos los años'}</small></button>` : ''}`;
  }
  async function refresh() {
    if (available()) {
      try { status = await call('status'); }
      catch (error) { console.warn('Health Connect:', error); status = null; }
    }
    const box = document.getElementById('health-box');
    if (box) box.innerHTML = boxHTML();
    renderSteps();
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
  async function addAll(c, r, counts) {
    if (c.weight) counts.weight = await addWeights(HealthImport.newWeights(entries, r.weights));
    if (c.sessions) {
      const found = HealthImport.newSessions(G.workouts, r.sessions);
      await addSessions(found, counts);
      await addPlain(HealthImport.plainSessions(G.workouts, r.sessions, found.add.map(s => s.start)), counts);
    }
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
    const since = full ? Date.UTC(2010, 0, 1) : c.last ? c.last - 2 * 24 * HOUR : Date.now() - 30 * 24 * HOUR;
    try {
      const r = await call('read', { since, types: { weight: c.weight, steps: c.steps, sessions: c.sessions } }) || {};
      await addAll(c, r, counts);
      const today = todayISO();
      const patch = { last: Date.now(), lastSummary: HealthImport.summary(counts), ...(full ? { fullDone: Date.now() } : {}) };
      if (c.steps && r.steps) patch.stepsToday = { date: today, count: HealthImport.stepsOn(r.steps, today) };
      setCfg(patch);
      renderAll();
      if (!quiet || Object.entries(counts).some(([k, n]) => k !== 'steps' && n > 0)) toast(`Health Connect: ${patch.lastSummary}`);
    } catch (error) { if (!quiet) toast('No se pudo leer Health Connect'); console.warn('Health Connect:', error); }
    busy = false; refresh();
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

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-health]');
    if (!b) return;
    const act = b.dataset.health;
    return act === 'connect' ? connect() : act === 'full' ? full() : sync();
  });
  document.addEventListener('change', e => {
    const i = e.target.closest('[data-health-opt]');
    if (i) { setCfg({ [i.dataset.healthOpt]: i.checked }); renderSteps(); }
  });
  // Al abrir la app y al volver a ella: trae lo nuevo como mucho una vez cada hora, si ya diste permiso.
  async function auto() {
    await refresh();
    if (status && status.granted && status.granted.length && Date.now() - (cfg().last || 0) > HOUR) sync({ quiet: true });
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') auto(); });
  setTimeout(auto, 1500);
  window.HealthUI = { available, refresh, sync, steps, connect };
})();
