/* Tracking · Ajustes → Vincular otras apps: tres bloques (hasta la 3.16.0 era uno solo, «Vinculaciones»).
   - Health Connect (Samsung Health, reloj, báscula): lo pinta health-ui.js en #health-box.
   - Hevy (v3.14.0): lo pinta hevy-link-ui.js en #hevy-box.
   - Otras apps y archivos: importar entrenos en CSV (Strong, FitNotes, Hevy) y actividades GPX/TCX (Strava, Garmin…), llevar una
     a Strava, y la carpeta de fotos del móvil (photo-folder.js en #links-folder, la misma tarjeta que en Peso → Fotos). */
(function () {
  'use strict';

  function appsHTML() {
    return `<button class="row-btn" data-action="import-file"><span>Importar entrenos</span><small>El archivo CSV de Strong, FitNotes o Hevy</small></button>
      <button class="row-btn" data-run-import><span>Importar una actividad</span><small>Archivo GPX o TCX de Strava, Garmin, Polar…</small></button>
      <p class="fine">Para llevar una a Strava: ábrela en Entreno → Correr y, en el menú ⋯, «Exportar GPX».</p>`;
  }

  function render() {
    document.getElementById('links-apps').innerHTML = appsHTML();
    window.HevyLinkUI?.render();
    window.PhotoFolderUI?.renderCard();
    window.HealthUI?.refresh();
  }

  // Se pinta al abrir un bloque (así la carpeta y Health Connect se consultan solo cuando hace falta).
  document.addEventListener('toggle', e => {
    if (['settings-health', 'settings-hevy', 'settings-apps'].includes(e.target.id) && e.target.open) render();
  }, true);
  window.LinksUI = { render };
})();
