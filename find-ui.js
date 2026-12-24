/* Tracking · v3.17.0 · la lupa de arriba: escribes lo que buscas y te lleva allí. Sin escribir nada salen accesos rápidos.
   Encuentra pantallas y ajustes (find-data.js), tus rutinas y tus ejercicios. Cómo se busca: find.js. */
'use strict';

window.FindUI = (() => {
  const OWN_MAX = 5;
  let shown = [];                                          // lo que hay en pantalla, en orden: data-find es su puesto

  const routines = () => G.routines.map(r => ({ t: r.name, w: 'Tu rutina', go: 'entreno/rutinas', run: () => GymRoutinePage.openRoutinePage(r) }));
  const exercises = () => G.exercises.map(ex => ({ t: ex.name, w: ex.muscle || 'Tu ejercicio', go: 'entreno/ejercicios', run: () => openExercise(ex.id) }));

  function groups(text) {
    if (!Find.words(text).length) return [['Accesos rápidos', FIND_DATA.filter(x => x.top)]];
    const own = { strict: true, max: OWN_MAX };
    const mine = [['Tus rutinas', Find.search(routines(), text, own)], ['Tus ejercicios', Find.search(exercises(), text, own)]].filter(([, list]) => list.length);
    // «Sentadilla con barra» es tu ejercicio: lo de la app que solo acierta «barra» ahí no pinta nada.
    const app = Find.search(FIND_DATA, text, { strict: mine.length > 0 });
    return app.length ? [['En la app', app], ...mine] : mine;
  }
  function resultsHTML(text) {
    const found = groups(text);
    shown = found.flatMap(([, list]) => list);
    if (!shown.length) return '<p class="fine center">No encuentro nada con eso. Prueba con otra palabra: pasos, copia, descanso…</p>';
    let i = 0;
    return found.map(([title, list]) => `<h3 class="section-title">${title}</h3><div class="card list-wrap">${
      list.map(x => Nav.row(`data-find="${i++}"`, esc(x.t), esc(x.w))).join('')}</div>`).join('');
  }

  // Primero su pestaña (así «atrás» te deja donde vive) y después, si tiene, su página o su menú.
  async function go(item) {
    await Nav.go(item.go);
    if (item.run) return item.run();
    if (!item.open) return null;
    const [path, arg] = item.open.split(':'), fn = path.split('.').reduce((from, key) => from[key], window);
    return arg ? fn(arg) : fn();
  }

  function open() {
    const pg = Nav.page({ title: 'Buscar', cls: 'find-page', body: () => resultsHTML('') });
    pg.el.querySelector('.page-bar').innerHTML = `<button class="icon-btn" data-find-back aria-label="Volver">${backIcon}</button>
      <div class="search"><input type="search" id="find-q" placeholder="Hevy, zapatillas, copia…" autocomplete="off" enterkeyhint="go" aria-label="Buscar en la app"></div>`;
    const input = pg.el.querySelector('#find-q');
    input.addEventListener('input', () => { pg.body.innerHTML = resultsHTML(input.value); pg.body.scrollTop = 0; });
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && input.value.trim() && shown[0]) go(shown[0]); });
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-find]');
      if (b) go(shown[+b.dataset.find]); else if (e.target.closest('[data-find-back]')) popLayer();
    });
    input.focus({ preventScroll: true });
  }
  document.getElementById('find-open').addEventListener('click', open);
  return Object.freeze({ open });
})();
