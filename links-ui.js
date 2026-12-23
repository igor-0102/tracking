/* Tracking · Ajustes → Vinculaciones: todo lo que conecta la app con otras apps o con el móvil.
   - Health Connect: lo pinta health-ui.js en #health-box.
   - Hevy (v3.14.0): lo pinta hevy-link-ui.js en #hevy-box.
   - Carpeta de fotos del móvil: la pinta photo-folder.js en #links-folder (la misma tarjeta que en Peso → Fotos).
   - Otras apps: importar entrenos en CSV (Hevy, Strong, FitNotes) y actividades GPX/TCX (Strava, Garmin…), exportar a Strava y el mapa. */
(function () {
  'use strict';

  function appsHTML() {
    return `<button class="row-btn" data-links-guide><span>Apps compatibles</span><small>Samsung Health, Google Fit, Fitbit, Garmin, Zepp, Mi Fitness… a través de Health Connect</small></button>
      <button class="row-btn" data-action="import-file"><span>Importar entrenos</span><small>El archivo CSV que exportas desde Hevy, Strong o FitNotes</small></button>
      <button class="row-btn" data-run-import><span>Importar una actividad</span><small>Archivo GPX o TCX de Strava, Garmin, Polar, relojes…</small></button>
      <p class="fine">Para llevar una actividad a Strava u otra app: ábrela en Entreno → Correr y en el menú ⋯ elige «Exportar GPX».</p>
      <p class="fine">Mapa: OpenStreetMap. Solo el fondo del mapa usa internet; tus recorridos no salen del móvil.</p>`;
  }

  function renderApps() {
    const apps = document.getElementById('links-apps');
    if (apps) apps.innerHTML = appsHTML();
  }
  function render() {
    renderApps();
    window.HevyLinkUI?.render();
    window.PhotoFolderUI?.renderCard();
    window.HealthUI?.refresh();
  }

  // Se pinta al abrir el bloque (así la carpeta y Health Connect se consultan solo cuando hace falta).
  document.addEventListener('toggle', e => {
    if (e.target.id === 'settings-links' && e.target.open) render();
  }, true);
  renderApps();
  window.LinksUI = { render };
})();
