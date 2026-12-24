/* Tracking · búsqueda manual de actualizaciones y aviso compartido con la barra. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AppUpdate = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  function statusMessage(state, version) {
    if (state === 'checking') return 'Buscando…';
    if (state === 'offline') return 'Sin conexión, prueba más tarde';
    if (state === 'available') return 'Hay una versión nueva';
    if (state === 'current') return `Ya tienes la última versión (${version})`;
    return 'No se pudo buscar, prueba más tarde';
  }

  let deps = null, registrationPromise = null, registrationError = null;
  let pendingWorker = null, checking = false, applying = false, refreshing = false;
  let statusEl = null, timeEl = null, checkBtn = null, applyBtn = null;

  function setStatus(state) {
    statusEl.textContent = statusMessage(state, deps.version);
    applyBtn.hidden = state !== 'available';
  }
  function renderLastCheck() {
    const value = deps.getSettings().updateCheckAt;
    timeEl.textContent = value ? `Última búsqueda: ${new Date(value).toLocaleString('es-ES')}` : 'Aún no has buscado actualizaciones.';
  }
  async function saveCheckTime() {
    deps.getSettings().updateCheckAt = new Date().toISOString();
    await deps.saveSettings();
    renderLastCheck();
  }
  function showBanner(worker) {
    pendingWorker = worker;
    document.querySelector('#update-banner').hidden = false;
    const button = document.querySelector('#update-btn');
    button.textContent = 'Actualizar';
    button.onclick = () => applyUpdate(worker, button);
  }
  function waitForInstall(reg, previous, timeout = 15000) {
    if (reg.waiting && reg.waiting !== previous) return Promise.resolve(reg.waiting);
    const worker = reg.installing;
    if (!worker) return Promise.resolve(null);
    return new Promise(resolve => {
      let done = false;
      const finish = value => { if (done) return; done = true; clearTimeout(timer); resolve(value); };
      const check = () => {
        if (worker.state === 'installed' && reg.waiting) finish(reg.waiting);
        else if (worker.state === 'redundant') finish(null);
      };
      const timer = setTimeout(() => finish(reg.waiting && reg.waiting !== previous ? reg.waiting : null), timeout);
      worker.addEventListener('statechange', check);
      check();
    });
  }
  async function applyUpdate(worker, button) {
    if (!worker || applying) return;
    if (deps.hasActiveWorkout()) {
      const ok = await deps.ask({ title: 'Entreno en curso', message: 'Al actualizar, la app se volverá a abrir. El entreno se guarda para que puedas continuarlo después.', ok: 'Actualizar ahora', cancel: 'Seguir entrenando' });
      if (!ok) return;
      await deps.saveActive();
    }
    applying = true;
    if (button) button.textContent = 'Actualizando…';
    worker.postMessage('skipWaiting');
  }
  async function checkUpdates() {
    if (checking) return;
    checking = true;
    checkBtn.disabled = true;
    pendingWorker = null;
    applyBtn.hidden = true;
    setStatus('checking');
    try {
      if (!navigator.onLine) { setStatus('offline'); return; }
      const reg = await registrationPromise;
      if (!reg) { setStatus(registrationError && !navigator.onLine ? 'offline' : 'error'); return; }
      const previous = reg.waiting;
      if (previous) { pendingWorker = previous; setStatus('available'); return; }
      await reg.update();
      pendingWorker = await waitForInstall(reg, previous);
      setStatus(pendingWorker ? 'available' : (reg.installing ? 'error' : 'current'));
    } catch (error) {
      registrationError = error;
      setStatus(!navigator.onLine ? 'offline' : 'error');
    } finally {
      await saveCheckTime();
      checkBtn.disabled = false;
      checking = false;
    }
  }
  function watchRegistration(reg) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing || !(applying || (hadController && pendingWorker))) return;
      refreshing = true;
      location.reload();
    });
    if (reg.waiting && navigator.serviceWorker.controller) showBanner(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) showBanner(worker);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(error => { registrationError = error; });
    });
  }
  function setup(options) {
    deps = options;
    statusEl = document.querySelector('#update-check-status');
    timeEl = document.querySelector('#update-check-time');
    checkBtn = document.querySelector('#check-updates');
    applyBtn = document.querySelector('#update-check-apply');
    const title = document.querySelector('#app-version');
    if (title) title.textContent = `Tracking ${deps.version}`;
    renderLastCheck();
    checkBtn.addEventListener('click', checkUpdates);
    applyBtn.addEventListener('click', () => applyUpdate(pendingWorker, applyBtn));
    if (!('serviceWorker' in navigator)) return;
    registrationPromise = navigator.serviceWorker.register('./sw.js').then(reg => { watchRegistration(reg); return reg; })
      .catch(error => { registrationError = error; return null; });
    // v3.16.0: las fotos de ejercicios se guardan con la app ya abierta; si se cortó la última vez, sigue por donde iba.
    setTimeout(() => navigator.serviceWorker.ready.then(reg => reg.active.postMessage('fotos')), 8000);
  }

  return { statusMessage, setup };
});
