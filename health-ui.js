/* Tracking · Ajustes → Health Connect (C22) y pasos de hoy en Inicio. Solo lectura; solo en la app Android.
   Configuración en S.health = { weight, steps, sessions, last, lastSummary, steps: {date, count} }. */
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
      ${connected ? `<button class="row-btn" data-health="sync"><span>${busy ? 'Trayendo…' : 'Traer ahora'}</span><small>${c.last ? `Última vez: ${esc(fmtD(F.dayMonYear, localISO(c.last)))} · ${esc(c.lastSummary || '')}` : 'Todavía no has traído nada'}</small></button>` : ''}`;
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
  async function sync({ quiet = false } = {}) {
    if (busy || !available()) return;
    busy = true; refresh();
    const c = cfg(), since = c.last ? c.last - 2 * 24 * HOUR : Date.now() - 30 * 24 * HOUR, counts = {};
    try {
      const r = await call('read', { since, types: { weight: c.weight, steps: c.steps, sessions: c.sessions } }) || {};
      if (c.weight) counts.weight = await addWeights(HealthImport.newWeights(entries, r.weights));
      if (c.sessions) await addSessions(HealthImport.newSessions(G.workouts, r.sessions), counts);
      const today = todayISO();
      const patch = { last: Date.now(), lastSummary: HealthImport.summary(counts) };
      if (c.steps && r.steps) patch.stepsToday = { date: today, count: HealthImport.stepsOn(r.steps, today) };
      setCfg(patch);
      renderAll();
      if (!quiet || Object.values(counts).some(n => n > 0)) toast(`Health Connect: ${patch.lastSummary}`);
    } catch (error) { if (!quiet) toast('No se pudo leer Health Connect'); console.warn('Health Connect:', error); }
    busy = false; refresh();
  }
  async function connect() {
    try { status = { ...status, ...(await call('connect')) }; }
    catch (error) { toast('No se pudo abrir Health Connect'); console.warn('Health Connect:', error); }
    await refresh();
    if (status && status.granted && status.granted.length) sync();
  }

  function renderSteps() {
    const el = document.getElementById('home-steps');
    if (!el) return;
    const s = cfg().stepsToday, show = available() && cfg().steps && s && s.date === todayISO();
    el.innerHTML = show ? `<div class="card health-steps"><span>👟 Pasos de hoy</span><b>${Number(s.count).toLocaleString('es-ES')}</b></div>` : '';
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-health]');
    if (b) return b.dataset.health === 'connect' ? connect() : sync();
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
  window.HealthUI = { available, refresh, sync };
})();
