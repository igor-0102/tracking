/* Tracking · v3.17.0 · Entreno → Correr: lo que no hace falta ver siempre, cada cosa en su página. «Ver todas» las
   actividades, «Marcas y ritmos», «Mis zapatillas» y el menú ⋯ (importar un archivo, mis rutas). La pantalla: run-ui.js. */
'use strict';

window.RunPages = (() => {
  const PAGE = 30;
  let current = null;                                      // la página abierta: se repinta si algo cambia (refresh)
  const type = () => S.runType || 'run';

  function show(opts) {
    const pg = Nav.page(opts);
    current = pg;
    pg.onClose = () => { if (current === pg) current = null; };
    return pg;
  }
  const refresh = () => { if (current) current.draw(); };

  function all() {
    let shown = PAGE;
    const pg = show({ title: 'Todas las actividades', sub: RunUI.typeOf(type()).label, body: () => {
      const list = RunUI.latest(type());
      return `<div class="card list-wrap">${list.slice(0, shown).map(a => RunUI.rowHTML(a, true)).join('')}</div>${
        list.length > shown ? `<button class="btn btn-ghost btn-block" data-run-more>Ver más (${list.length - shown})</button>` : ''}`;
    } });
    pg.el.addEventListener('click', e => { if (e.target.closest('[data-run-more]')) { shown += PAGE; pg.draw(); } });
  }

  /* ---------- Marcas y ritmos ---------- */
  function marksHTML() {
    const acts = RunUI.activities(), bests = RunStats.bestEfforts(acts, type());
    const list = bests.map(b => `<button class="pr-row" data-run-open="${esc(b.id)}"><span>${esc(b.label)}<small>${fmtD(F.dayMonYear, b.date)}</small></span><b>${RunStats.fmtTime(b.ms)}</b>${chevIcon}</button>`);
    return (list.length ? `<h3 class="section-title">Tus mejores marcas</h3><div class="card list-wrap">${list.join('')}</div>` : '') + RunInsights.pacesHTML(acts, type());
  }
  const marksTitle = () => (type() === 'run' ? 'Marcas y ritmos' : 'Mejores marcas');
  const marks = () => show({ title: marksTitle(), sub: RunUI.typeOf(type()).label, body: () => marksHTML() || '<p class="fine center">Aquí saldrán tus mejores tiempos cuando grabes o traigas alguna actividad de 1 km o más.</p>' });

  const shoes = () => show({ title: 'Mis zapatillas', body: RunShoes.pageHTML });

  // Las filas del final de Correr: solo las que tienen algo que enseñar. empty: aún no hay actividades de ese tipo.
  function linksHTML(empty) {
    const rows = [marksHTML() ? Nav.row('data-run-page="marks"', marksTitle(), type() === 'run' ? 'Tus tiempos y a qué ritmo entrenar' : 'Tu mejor tiempo en cada distancia') : '',
      Shoes.USES_SHOES.includes(type()) ? Nav.row('data-run-page="shoes"', 'Mis zapatillas', 'Los km que lleva cada par') : '',
      HealthUI.canLink() ? Nav.row('data-goto="ajustes:health"', 'Traer las de mi reloj', 'Samsung Health, Garmin, Fitbit…')
        : empty ? Nav.row('data-run-import', 'Importar un archivo', 'GPX o TCX de Strava, Garmin, Polar…') : ''].filter(Boolean);
    return rows.length ? `<div class="card list-wrap">${rows.join('')}</div>` : '';
  }

  async function menu() {
    const v = await actionSheet('Correr', [
      { label: 'Mis rutas', sub: 'Crear una en el mapa y correrla después', value: 'routes' },
      { label: 'Importar una actividad', sub: 'Archivo GPX o TCX de Strava, Garmin, Polar…', value: 'import' },
      { label: 'Objetivo de la semana', sub: S.runGoalKm ? RunUI.dist(S.runGoalKm) : 'Sin objetivo', value: 'goal' },
    ]);
    if (v === 'routes') RunRoutes.openList();
    else if (v === 'import') RunUI.pickFile();
    else if (v === 'goal') RunUI.chooseGoal();
  }

  const PAGES = { all, marks, shoes, menu };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-run-page]');
    if (b) PAGES[b.dataset.runPage]();
  });
  return Object.freeze({ ...PAGES, linksHTML, refresh });
})();
