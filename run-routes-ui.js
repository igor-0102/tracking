/* Tracking · Entreno → Correr → «Mis rutas» (C21): crear rutas tocando el mapa, guardarlas con nombre, importar y
   exportar GPX y «Correr esta ruta». Las rutas se guardan en TracksStore con kind: 'route' (van en la copia).
   Sin conexión se pueden ver y correr (la línea sin fondo), pero no crear una nueva. Lógica en route-plan.js. */
'use strict';

window.RunRoutes = (() => {
  const routes = () => TracksStore.all().filter(t => t.kind === 'route').sort((a, b) => (a.date < b.date ? 1 : -1));
  const get = id => routes().find(r => r.id === id) || null;
  const ptsOf = r => Gpx.unpack(r.points);
  const bar = (title, right = '<span></span>') => `<div class="page-bar"><button class="icon-btn" data-rt="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>${esc(title)}</b></div>${right}</div>`;

  // Tu ritmo medio (s/km) de las últimas carreras, para el tiempo previsto.
  function myPace() {
    const acts = RunUI.activities().filter(a => a.type === 'run' && a.km > 0).slice(-10);
    const km = acts.reduce((s, a) => s + a.km, 0);
    return km > 0 ? acts.reduce((s, a) => s + a.movingSec, 0) / km : null;
  }
  function infoText(s) {
    return [RunUI.dist(s.km), s.gainM != null ? `↑ ${s.gainM} m` : 'desnivel: sin datos', s.estSec ? `≈ ${RunStats.fmtTime(s.estSec * 1000)} a tu ritmo` : ''].filter(Boolean).join(' · ');
  }
  const buttonHTML = () => '<button class="btn btn-ghost btn-block btn-small" data-routes>🗺 Mis rutas</button>';

  /* ---------- Lista ---------- */
  function openList() {
    const pg = openPage();
    const draw = () => {
      const list = routes();
      pg.el.innerHTML = `${bar('Mis rutas')}<div class="page-body">
        <div class="run-actions"><button class="btn btn-primary" data-rt="new">＋ Crear ruta</button><button class="btn btn-secondary" data-rt="import">Importar GPX</button></div>
        ${list.length ? `<div class="card list-wrap">${list.map(r => `<button class="hist-row" data-rt="open" data-id="${esc(r.id)}"><span class="hist-date">${esc(r.name)}<small>${esc(infoText(RoutePlan.summary(ptsOf(r), myPace())))}</small></span>${chevIcon}</button>`).join('')}</div>`
          : '<p class="fine center">Aún no tienes rutas. Créala tocando el mapa o importa un archivo .gpx.</p>'}
        <p class="fine">${esc(MapView.NOTICE)}</p></div>`;
    };
    draw();
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-rt]');
      if (!b) return;
      const a = b.dataset.rt;
      if (a === 'back') popLayer();
      else if (a === 'new') plan(null, draw);
      else if (a === 'import') importInput.click();
      else if (a === 'open') openRoute(b.dataset.id, draw);
    });
    pg.redraw = draw; current = pg;
  }
  let current = null;

  /* ---------- Planificador ---------- */
  async function plan(route, done) {
    if (!MapView.online()) return toast('Sin conexión: para crear una ruta hace falta el mapa');
    let pts = route ? ptsOf(route) : [], back = false, view = null;
    const pg = openPage('route-page');
    pg.el.innerHTML = `${bar(route ? 'Editar ruta' : 'Nueva ruta', '<button class="btn btn-small btn-primary" data-rt="save">Guardar</button>')}
      <div class="route-map" id="route-map"></div><div class="route-tools">
      <input class="big-name" id="route-name" placeholder="Nombre de la ruta" maxlength="40" value="${esc(route?.name || '')}">
      <p class="route-info" id="route-info">Toca el mapa para añadir puntos.</p>
      <div class="run-actions"><button class="btn btn-secondary" data-rt="undo">↶ Deshacer</button><button class="btn btn-secondary" data-rt="back2">Ida y vuelta: no</button></div></div>`;
    const full = () => (back ? RoutePlan.outAndBack(pts) : pts);
    const redraw = () => {
      if (!view) return;
      view.clear();
      if (full().length > 1) view.line(full());
      pts.forEach((p, i) => view.marker(p, { draggable: true, label: i ? (i === pts.length - 1 ? '■' : '') : '▶', color: i ? '#5d7bff' : '#22c55e', onDrag: q => { pts[i] = q; redraw(); } }));
      pg.el.querySelector('#route-info').textContent = pts.length > 1 ? infoText(RoutePlan.summary(full(), myPace())) : 'Toca el mapa para añadir puntos.';
      pg.el.querySelector('[data-rt="back2"]').textContent = `Ida y vuelta: ${back ? 'sí' : 'no'}`;
    };
    pg.onClose = () => view?.destroy();
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-rt]');
      if (!b) return;
      const a = b.dataset.rt;
      if (a === 'back') popLayer();
      else if (a === 'undo') { pts.pop(); redraw(); }
      else if (a === 'back2') { back = !back; redraw(); }
      else if (a === 'save') {
        if (pts.length < 2) return toast('Añade al menos dos puntos');
        const name = pg.el.querySelector('#route-name').value.trim() || `Ruta de ${RunUI.dist(RoutePlan.summary(full()).km)}`;
        await saveRoute({ id: route?.id, name, points: full() });
        popLayer(); done && done(); toast('Ruta guardada');
      }
    });
    try {
      const start = pts[0] || (await MapView.here()) || undefined;
      view = await MapView.create(pg.el.querySelector('#route-map'), { center: start, zoom: 15, onTap: p => { pts.push(p); redraw(); } });
      if (pts.length) view.fit(pts);
      setTimeout(() => view.invalidate(), 300);
      redraw();
    } catch (error) { toast(error.message || 'No se pudo abrir el mapa'); }
  }

  async function saveRoute({ id, name, points }) {
    const s = RoutePlan.summary(points);
    const r = { id: id || 'route-' + uid(), kind: 'route', date: todayISO(), type: 'run', name: name.slice(0, 40), points: Gpx.pack(points), summary: { km: s.km, gainM: s.gainM ?? 0, lossM: s.lossM ?? 0 } };
    await TracksStore.put(r);
    return r;
  }

  /* ---------- Ver una ruta ---------- */
  async function openRoute(id, done) {
    const r = get(id);
    if (!r) return;
    const pts = ptsOf(r), s = RoutePlan.summary(pts, myPace()), pg = openPage();
    let view = null;
    pg.el.innerHTML = `${bar(r.name, `<button class="icon-btn" data-rt="menu" aria-label="Más opciones">${dotsIcon}</button>`)}<div class="page-body">
      <div class="route-map small" id="route-view">${RunActivity.routeSVG(pts)}</div>
      <p class="route-info">${esc(infoText(s))}</p>
      <button class="btn btn-primary btn-block" data-rt="run">▶ Correr esta ruta</button>
      <p class="fine">${MapView.online() ? esc(MapView.NOTICE) : 'Sin conexión: se ve la línea de la ruta sin el mapa de fondo.'}</p></div>`;
    pg.onClose = () => view?.destroy();
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-rt]');
      if (!b) return;
      const a = b.dataset.rt;
      if (a === 'back') popLayer();
      else if (a === 'run') { popLayer(); setTimeout(() => { if (current) popLayer(); setTimeout(() => RunRecord.open('run', null, r.id), 260); }, 260); }
      else if (a === 'menu') {
        const v = await actionSheet(r.name, [{ label: 'Editar en el mapa', value: 'edit' }, { label: 'Exportar GPX', value: 'gpx' }, { label: 'Borrar ruta', value: 'del', danger: true }]);
        if (v === 'edit') { popLayer(); setTimeout(() => plan(r, done), 260); }
        else if (v === 'gpx') exportGpx(r);
        else if (v === 'del' && await ask({ title: '¿Borrar la ruta?', message: `«${r.name}» se borrará de este móvil.`, ok: 'Borrar', cancel: 'Cancelar', danger: true })) { await TracksStore.del(r.id); popLayer(); done && done(); }
      }
    });
    if (MapView.online()) {
      try {
        const box = pg.el.querySelector('#route-view');
        view = await MapView.create(box, { center: pts[0] });
        box.querySelector('svg')?.remove();
        view.line(pts); view.marker(pts[0], { color: '#22c55e' }); view.fit(pts);
        setTimeout(() => view.invalidate(), 300);
      } catch (error) { console.warn('Mapa:', error); }
    }
  }

  function exportGpx(r) {
    const text = Gpx.toGpx({ name: r.name, type: 'run', points: ptsOf(r) });
    const url = URL.createObjectURL(new Blob([text], { type: 'application/gpx+xml' })), link = document.createElement('a');
    link.href = url; link.download = `ruta-${r.name.replace(/[^\w-]+/g, '-').slice(0, 30) || 'tracking'}.gpx`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('GPX descargado');
  }

  const importInput = Object.assign(document.createElement('input'), { type: 'file', accept: '.gpx,.tcx,application/gpx+xml,application/xml,text/xml', hidden: true });
  document.body.appendChild(importInput);
  importInput.addEventListener('change', async () => {
    const f = importInput.files[0]; importInput.value = '';
    if (!f) return;
    try {
      const parsed = Gpx.parseTrackFile(await f.text());
      if (parsed.points.length < 2) throw new Error('El archivo no tiene una ruta');
      await saveRoute({ name: parsed.name || f.name.replace(/\.\w+$/, ''), points: Geo.simplify(parsed.points, 3) });
      current?.redraw?.(); toast('Ruta importada');
    } catch (error) { toast(error.message || 'No se pudo leer el archivo'); }
  });

  /* ---------- Durante la carrera ---------- */
  // Dibujo de la ruta con tu posición (SVG: funciona sin conexión).
  function liveHTML(st) {
    const r = st.routeId && get(st.routeId);
    if (!r) return '';
    return `<div class="route-live${st.offRoute ? ' off' : ''}">${RunActivity.routeSVG(ptsOf(r), st.lastPos || null)}<small>${esc(r.name)}${st.offRoute ? ' · ⚠ Te has salido de la ruta' : ''}</small></div>`;
  }
  // Se llama con cada punto GPS aceptado.
  function check(st, p) {
    const r = st.routeId && get(st.routeId);
    if (!r) return;
    st.lastPos = { lat: p.lat, lon: p.lon };
    const off = RoutePlan.offRoute(p, ptsOf(r), !!st.offRoute);
    if (off && !st.offRoute) {
      navigator.vibrate?.([500, 200, 500]);
      if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance('Te has salido de la ruta'); u.lang = 'es-ES'; speechSynthesis.speak(u); }
    }
    st.offRoute = off;
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-routes]')) openList(); });
  return { buttonHTML, openList, liveHTML, check, routes };
})();
