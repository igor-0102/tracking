/* Tracking · grabar una actividad con el GPS del móvil, con la pantalla encendida (C19d).
   Filtra puntos imprecisos y saltos imposibles, pausa (también automática), aviso cada km y recuperación si la app se cierra. */
'use strict';

window.RunRecord = (() => {
  const KEY = 'tracking-run-active';
  const MAX_ACCURACY_M = 30, AUTO_PAUSE_MS = 10000, STILL_MPS = 0.5;
  const MAX_SPEED = { run: 12, walk: 6, hike: 6, ride: 30 };     // m/s: más rápido es un salto del GPS
  let st = null, page = null, watchId = null, tick = 0, wake = null;

  const now = () => Date.now();
  const elapsed = () => st.elapsedMs + (st.running && !st.autoPaused ? now() - st.resumedAt : 0);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (error) { console.warn('No se pudo guardar la actividad en curso:', error); } };
  const pending = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (error) { return null; } };
  const clear = () => localStorage.removeItem(KEY);

  // ¿Se acepta este punto? Precisión suficiente y sin saltos imposibles desde el anterior.
  function accept(p, prev, type) {
    if (!(p.acc <= MAX_ACCURACY_M)) return false;
    if (!prev) return true;
    const dt = (p.t - prev.t) / 1000, d = Geo.distanceMeters(prev, p);
    return dt > 0 && d / dt <= (MAX_SPEED[type] || 12);
  }
  function km() {
    return st.segments.reduce((sum, seg) => sum + seg.slice(1).reduce((s, p, i) => s + Geo.distanceMeters(seg[i], p), 0), 0) / 1000;
  }
  function currentPaceSec() {
    const seg = st.segments[st.segments.length - 1] || [], last = seg[seg.length - 1];
    if (!last) return null;
    const from = seg.find(p => p.t >= last.t - 30000);
    const d = from ? Geo.distanceMeters(from, last) : 0;
    return d > 10 ? ((last.t - from.t) / 1000) / (d / 1000) : null;
  }
  function announceKm(total) {
    const whole = Math.floor(total);
    if (whole <= st.lastKm) return;
    st.lastKm = whole;
    navigator.vibrate?.([200, 100, 200]);
    if (st.voice && 'speechSynthesis' in window) {
      const pace = elapsed() / 1000 / Math.max(total, 0.01);
      const u = new SpeechSynthesisUtterance(`Kilómetro ${whole}. Ritmo medio ${Math.floor(pace / 60)} minutos ${Math.round(pace % 60)} segundos.`);
      u.lang = 'es-ES'; speechSynthesis.speak(u);
    }
  }

  function onPosition(pos) {
    if (!st || !st.running) return;
    const c = pos.coords, p = { lat: c.latitude, lon: c.longitude, t: pos.timestamp || now(), acc: c.accuracy, ...(Number.isFinite(c.altitude) ? { ele: c.altitude } : {}) };
    const seg = st.segments[st.segments.length - 1], prev = seg[seg.length - 1];
    st.gps = c.accuracy; st.gpsError = null;
    if (!accept(p, prev, st.type)) return paint();
    const speed = prev ? Geo.distanceMeters(prev, p) / Math.max(1, (p.t - prev.t) / 1000) : 0;
    autoPause(speed, p);
    if (!st.autoPaused) { delete p.acc; seg.push(p); announceKm(km()); window.RunRoutes?.check(st, p); }
    save(); paint();
  }
  function autoPause(speed, p) {
    if (!st.autoPause) return;
    if (speed < STILL_MPS) {
      st.stillSince = st.stillSince || p.t;
      if (!st.autoPaused && p.t - st.stillSince >= AUTO_PAUSE_MS) { st.elapsedMs += Math.max(0, Math.min(now(), p.t) - st.resumedAt); st.autoPaused = true; st.segments.push([]); }
    } else {
      st.stillSince = null;
      if (st.autoPaused) { st.autoPaused = false; st.resumedAt = Math.min(now(), p.t); }
    }
  }
  function onError(err) {
    st.gpsError = err.code === 1 ? 'Sin permiso de ubicación: actívalo para esta app en los ajustes del móvil.' : 'Buscando señal GPS…';
    paint();
  }

  async function lockScreen() {
    try { if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); }
    catch (error) { console.warn('No se pudo mantener la pantalla encendida:', error); }
  }
  function startGps() {
    if (!('geolocation' in navigator)) { st.gpsError = 'Este móvil o navegador no da la ubicación.'; return; }
    watchId = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    lockScreen(); window.RunNativeGps?.start();
    clearInterval(tick); tick = setInterval(paint, 1000);
  }
  function stopGps() {
    if (watchId != null) navigator.geolocation.clearWatch(watchId);
    watchId = null; clearInterval(tick); tick = 0; window.RunNativeGps?.stop();
    wake?.release?.().catch(error => console.warn('wakeLock:', error)); wake = null;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st && st.running) { lockScreen(); window.RunNativeGps?.catchUp(st, onPosition); } });

  /* ---------- Pantalla ---------- */
  const big = (label, val) => `<div class="rec-cell"><span class="label">${label}</span><b>${String(val).replace(/ (min\/\w+)$/, '<small> $1</small>')}</b></div>`;
  function bodyHTML() {
    const total = km(), u = GymUnits.unitFor('distance'), shown = u === 'mi' ? total / 1.609344 : total;
    const avg = total > 0.01 ? elapsed() / 1000 / shown : null, cur = currentPaceSec();
    const pts = st.segments.flat(), gain = pts.length > 1 ? Math.round(Geo.elevationChanges(pts).gainM || 0) : 0;
    const state = !st.started ? 'Listo para empezar' : st.autoPaused ? 'Pausa automática (parado)' : st.running ? 'Grabando' : 'En pausa';
    return `${window.RunIntervals?.boxHTML(st) || ''}${window.RunRoutes?.liveHTML(st) || ''}<p class="rec-state ${st.running && !st.autoPaused ? 'on' : ''}">${state}${st.gps ? ` · GPS ±${Math.round(st.gps)} m` : ''}</p>
      ${st.gpsError ? `<p class="fine center bad">${esc(st.gpsError)}</p>` : ''}
      <div class="rec-grid">${big('Tiempo', RunStats.fmtTime(elapsed()))}${big('Distancia', `${GymUnits.formatDistance(total) || '0'} ${u}`)}
        ${big('Ritmo actual', cur ? RunUI.fmtPace(u === 'mi' ? cur * 1.609344 : cur) : '—')}${big('Ritmo medio', RunUI.fmtPace(avg))}${big('Desnivel', `↑ ${gain} m`)}</div>
      ${!st.started ? `<div class="seg seg-small seg-block">${Gpx.TYPES.map(t => `<button data-rec-type="${t.id}" class="${t.id === st.type ? 'on' : ''}">${t.label}</button>`).join('')}</div>` : ''}
      ${window.RunIntervals?.chooserHTML(st) || ''}
      <label class="field"><span>Pausa automática al pararte</span><input type="checkbox" data-rec-opt="autoPause" ${st.autoPause ? 'checked' : ''}></label>
      <label class="field"><span>Aviso por voz cada ${u}</span><input type="checkbox" data-rec-opt="voice" ${st.voice ? 'checked' : ''}></label>
      <div class="rec-actions">${!st.started ? '<button class="btn btn-primary btn-big" data-rec="start">▶ Empezar</button>'
        : `<button class="btn btn-secondary btn-big" data-rec="pause">${st.running ? 'Ⅱ Pausar' : '▶ Seguir'}</button><button class="btn btn-primary btn-big" data-rec="finish">Terminar</button>`}</div>
      <p class="fine center">${window.RunNativeGps?.notice() || ''}</p>`;
  }
  function paint() {
    if (!page || !st) return;
    const body = page.el.querySelector('.rec-body');
    window.RunIntervals?.update(st, elapsed() / 1000, km() * 1000);
    if (body) body.innerHTML = bodyHTML();
  }
  function toggle() {
    if (st.running) { if (!st.autoPaused) st.elapsedMs += now() - st.resumedAt; st.running = false; st.autoPaused = false; }
    else { st.running = true; st.resumedAt = now(); st.segments.push([]); }
    save(); paint();
  }
  async function finish() {
    if (!(await ask({ title: '¿Terminar la actividad?', message: `${RunStats.fmtTime(elapsed())} · ${GymUnits.formatDistance(km()) || '0'} ${GymUnits.unitFor('distance')}`, ok: 'Terminar', cancel: 'Seguir' }))) return;
    if (st.running && !st.autoPaused) st.elapsedMs += now() - st.resumedAt;
    st.running = false;
    const points = st.segments.flat();
    if (points.length < 2) {
      if (await ask({ title: 'Sin recorrido', message: 'No se ha grabado ningún punto GPS válido. ¿Descartar la actividad?', ok: 'Descartar', cancel: 'Seguir', danger: true })) { done(); popLayer(); }
      return;
    }
    try {
      const id = await RunUI.saveActivity({ type: st.type, points, intervals: window.RunIntervals?.forSave(st) });
      done(); popLayer();
      if (id) setTimeout(() => RunActivity.open(id), 260);
    } catch (error) { toast(error.message || 'No se pudo guardar la actividad'); }
  }
  function done() { stopGps(); clear(); st = null; }

  function onClick(e) {
    const b = e.target.closest('[data-rec], [data-rec-type]');
    if (!b) return;
    if (b.dataset.recType) { st.type = b.dataset.recType; return paint(); }
    const a = b.dataset.rec;
    if (a === 'close') return close();
    if (a === 'intervals') return RunIntervals.choose(st).then(() => { save(); paint(); });
    if (a === 'start') { st.started = true; st.running = true; st.resumedAt = now(); startGps(); save(); paint(); }
    else if (a === 'pause') toggle();
    else if (a === 'finish') finish();
  }
  async function close() {
    if (st && st.started && !(await ask({ title: 'La actividad sigue', message: 'Si sales, la grabación se pausa y la puedes recuperar al volver a «Correr».', ok: 'Salir', cancel: 'Quedarme' }))) return;
    if (st && st.started) { if (st.running && !st.autoPaused) st.elapsedMs += now() - st.resumedAt; st.running = false; save(); }
    stopGps(); st = null; popLayer();
  }
  function open(type = 'run', resumed = null, routeId = null) {
    st = resumed || { type, segments: [[]], elapsedMs: 0, running: false, started: false, autoPause: true, voice: false, lastKm: 0, routeId };
    page = openPage('rec-page');
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-rec="close" aria-label="Salir">${backIcon}</button><div class="page-bar-title"><b>Grabar actividad</b><small>Con el GPS del móvil</small></div><span></span></div><div class="page-body rec-body"></div>`;
    page.onClose = () => { stopGps(); page = null; };
    page.el.addEventListener('click', onClick);
    page.el.addEventListener('change', e => { const k = e.target.dataset.recOpt; if (k) { st[k] = e.target.checked; save(); } });
    if (resumed && resumed.started) startGps();
    paint();
  }
  // Al abrir la app: si quedó una actividad a medias, ofrecer recuperarla.
  async function offerRecovery() {
    const p = pending();
    if (st || !p || !p.started) return;   // ya hay una grabación abierta
    const ok = await ask({ title: 'Actividad sin terminar', message: `Tienes una actividad de ${RunUI.typeOf(p.type).label.toLowerCase()} a medias. ¿Recuperarla?`, ok: 'Recuperar', cancel: 'Descartar' });
    if (!ok) return clear();
    p.running = false; p.autoPaused = false;
    open(p.type, p);
  }

  return { open, offerRecovery, accept };
})();
