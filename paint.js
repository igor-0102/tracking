/* Tracking · v3.16.0 · pintar solo lo que se ve.
   Al guardar algo, la app pide repintar todas las pestañas. Aquí se decide: si la pantalla está escondida (otra pestaña u
   otra vista de la misma), se apunta y se pinta una sola vez, al enseñarla. Así abre antes y gasta menos.
   Para añadir una pantalla: su función de pintar («función» o «Módulo.función») y su caja, en VIEWS.
   Se carga la última, con todas ya definidas. */
'use strict';

window.Paint = (() => {
  const VIEWS = {
    renderInicio: '#tab-inicio',
    renderHome: '#peso-resumen', renderAverages: '#peso-medias', renderHistory: '#peso-historial', renderMeasures: '#peso-medidas',
    renderRoutines: '#gym-rutinas', renderGymHistory: '#gym-historial', renderExList: '#gym-ejercicios', 'RunUI.render': '#gym-correr',
    renderDietTab: '#tab-dieta',
    renderSettings: '#tab-ajustes', renderGymSettings: '#tab-ajustes', renderProfileSettings: '#tab-ajustes',
  };
  const waiting = new Set(), paint = {};
  const shown = name => { const box = document.querySelector(VIEWS[name]); return !!box && !box.closest('[hidden]'); };

  // Pinta lo que esperaba y ya se ve.
  function show() {
    for (const name of [...waiting]) if (shown(name)) { waiting.delete(name); paint[name](); }
  }
  for (const name of Object.keys(VIEWS)) {
    const [key, module] = name.split('.').reverse(), owner = module ? window[module] : window;
    paint[name] = owner[key];
    owner[key] = (...args) => {
      if (!shown(name)) { waiting.add(name); return; }
      waiting.delete(name);
      paint[name](...args);
    };
  }
  for (const name of ['showTab', 'showPesoView', 'showGymView']) {
    const change = window[name];
    window[name] = (...args) => { change(...args); show(); };
  }
  return Object.freeze({ show, waiting: () => [...waiting] });
})();
