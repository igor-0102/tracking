/* Tracking · v3.17.0 · ir a cualquier sitio de la app, y piezas de pantalla que se repiten.
   Nav.go('peso/medidas'), Nav.go('ajustes:hevy') o Nav.go('ajustes:training#set-ex-missing'): cierra lo que haya abierto
   encima, enseña la pestaña (con su vista o su bloque de Ajustes) y marca un momento lo pedido.
   Es lo que usan los botones con data-goto y la lupa (find-ui.js). */
'use strict';

window.Nav = (() => {
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const popped = () => new Promise(done => window.addEventListener('popstate', done, { once: true }));

  /* Cierra, de una en una, las páginas y paneles abiertos (cada uno es un paso del botón «atrás»). */
  async function closeAll() {
    for (let left = layers.length; left; left = layers.length) {
      const wait = popped();
      popLayer();
      await Promise.race([wait, pause(500)]);
      if (layers.length >= left) return;                       // algo no se deja cerrar: no insistir
    }
  }
  function mark(target) {
    const el = target.closest('.field') || target;             // en un ajuste, la línea entera
    el.scrollIntoView({ block: 'center' });
    el.classList.add('nav-mark');
    setTimeout(() => el.classList.remove('nav-mark'), 1800);
  }
  async function go(target) {
    const [path, id] = target.split('#'), [place, block] = path.split(':'), [tab, view] = place.split('/');
    await closeAll();
    if (!block || !window.openSettingsBlock(block)) showTab(tab);
    if (view) (tab === 'peso' ? showPesoView : showGymView)(view);
    if (!id) return;
    await pause(60);                                           // al abrirse, un bloque de Ajustes se pinta un momento después
    const el = document.getElementById(id);
    if (el) mark(el);
  }

  /* ---------- Piezas ---------- */
  // Fila que lleva a otra pantalla: qué es y, en pequeño, para qué sirve.
  const row = (attr, title, sub = '') => `<button class="hist-row nav-row" ${attr}><span class="hist-date">${title}${sub ? `<small>${sub}</small>` : ''}</span>${chevIcon}</button>`;
  // «Ver más datos»: lo que no hace falta ver siempre está ahí detrás. Es una fila más: va dentro de una .card.list-wrap.
  const more = (attr, sub) => row(attr, 'Ver más datos', sub);

  /* Página con título y «volver». body() da el contenido; pg.draw() lo vuelve a pintar sin moverla. */
  function page({ title, sub = '', cls = '', body }) {
    const pg = openPage(cls);
    pg.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-nav-back>${backIcon}</button>
      <div class="page-bar-title"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div><span></span></div><div class="page-body"></div>`;
    pg.body = pg.el.querySelector('.page-body');
    pg.draw = () => { pg.body.innerHTML = body(); };
    pg.draw();
    pg.el.querySelector('[data-nav-back]').addEventListener('click', () => popLayer());
    return pg;
  }

  // Hay un aviso con botones a la vista («Deshacer»…): los que salen solos no deben taparlo.
  const asking = () => !$('#toast').hidden && !$('#toast-action').hidden;

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-goto]');
    if (b) go(b.dataset.goto);
  });
  return Object.freeze({ go, closeAll, row, more, page, asking });
})();
