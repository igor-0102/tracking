/* Tracking · v3.14.0 · el mapa de una actividad: OpenStreetMap si hay internet y, si no, el dibujo del recorrido.
   Sin recorrido: si solo falta el permiso de Android (Health Connect), se pide arriba; si no, primero van los datos y al
   final de la página se puede añadir con el GPX de la otra app (v3.19.0). */
'use strict';

window.RunMapUI = (() => {
  const SAMSUNG = 'com.sec.android.app.shealth';
  const NOTICE = 'El fondo del mapa se descarga de OpenStreetMap: su servidor ve la zona. Tu recorrido no sale del móvil.';

  function html(t, pts) {
    if (pts.length > 1) return `<div class="route-map small" id="ra-map">${RunActivity.routeSVG(pts)}</div>${MapView.online() ? `<p class="fine center run-map-note">${NOTICE}</p>` : ''}`;
    if (t.indoor || !(t.hc && t.hc.route === 'consent')) return '';
    return `<section class="card run-nomap"><p class="fine">Android protege los recorridos: dale permiso para ver el mapa. Si eliges «Permitir todos», no te lo vuelve a pedir.</p>
      <button class="btn btn-primary btn-block" data-ra="route">Traer el recorrido</button></section>`;
  }
  // Al final de una actividad sin mapa.
  function addHTML(t, pts) {
    if (pts.length > 1 || t.indoor) return '';
    const samsung = t.hc && t.hc.app === SAMSUNG;
    return `<div class="card list-wrap">${Nav.row('data-ra="addgpx"', 'Añadir el mapa', samsung ? 'Con el archivo GPX de Samsung Health' : 'Con su archivo GPX o TCX')}${
      samsung ? Nav.row('data-ra="howgpx"', '¿De dónde saco el GPX?', 'Paso a paso, desde Samsung Health') : ''}</div>`;
  }

  /* Cambia el dibujo por el mapa. Devuelve { move(nodo), destroy() } para marcar el punto que se toca en los gráficos. */
  function start(root, pts) {
    const box = root.querySelector('#ra-map'), svg = box && box.querySelector('svg');
    let view = null, pin = null, drawn = null, closed = false;
    if (box && MapView.online()) load();
    async function load() {
      const holder = Object.assign(document.createElement('div'), { className: 'run-map-live' });
      box.append(holder);
      try {
        const v = await MapView.create(holder, { center: pts[0] });
        if (closed) return v.destroy();
        view = v;
        view.line(pts, { weight: 4 });
        view.marker(pts[0], { color: '#22c55e' }); view.marker(pts[pts.length - 1], { color: '#ef4444' });
        view.fit(pts);
        setTimeout(() => { if (!closed) { view.invalidate(); view.fit(pts); } }, 300);
      } catch (error) { holder.remove(); console.warn('Mapa:', error); }   // se queda el dibujo
    }
    function onDrawing(n) {
      if (!n) { drawn?.remove(); drawn = null; return; }
      if (!drawn) { drawn = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); drawn.setAttribute('class', 'run-me'); drawn.setAttribute('r', '7'); svg.append(drawn); }
      const [x, y] = RunActivity.project(pts, n);
      drawn.setAttribute('cx', x); drawn.setAttribute('cy', y);
    }
    function onMap(n) {
      if (!n) { view.remove(pin); pin = null; }
      else if (pin) pin.setLatLng([n.lat, n.lon]);
      else pin = view.marker(n, { color: '#f4a23b' });
    }
    return {
      move(n) { const p = n && n.lat != null ? n : null; if (view) onMap(p); else if (svg) onDrawing(p); },
      destroy() { closed = true; view?.destroy(); },
    };
  }

  /* ---------- Añadir el recorrido a una actividad que ya está ---------- */
  const SAME_MS = 15 * 60 * 1000;
  // parsed: Gpx.parseTrackFile. Conserva la distancia, el tiempo y el pulso que ya tenía.
  async function attach(t, parsed, extra = {}) {
    const w = RunUI.workoutOf(t.id), first = parsed.points.find(p => Number.isFinite(p.t)), start = t.start ?? w.start, end = t.end ?? w.end;
    if (first && (first.t < start - SAME_MS || first.t > end) && !(await ask({ title: 'Parece otra actividad', message: 'El archivo empieza a otra hora distinta. ¿Añadir su mapa a esta actividad?', ok: 'Añadir', cancel: 'No' }))) return false;
    const next = RunSeries.merge(t, { points: parsed.points, series: RunSeries.fromSamples(parsed.samples, start, end), start, end }, entries.length ? entries[entries.length - 1].kg : null);
    await TracksStore.put({ ...next, ...extra });
    RunUI.render();
    return true;
  }
  const input = Object.assign(document.createElement('input'), { id: 'run-route-file', type: 'file', accept: '.gpx,.tcx,application/gpx+xml,application/xml,text/xml', hidden: true });
  document.body.appendChild(input);
  let waiting = null;
  input.addEventListener('change', async () => {
    const f = input.files[0], job = waiting;
    input.value = ''; waiting = null;
    if (!f || !job) return;
    try { if (await attach(job.t, Gpx.parseTrackFile(await f.text()))) { toast('Mapa añadido'); job.done(); } }
    catch (error) { toast(error.message || 'No se pudo leer el archivo'); console.warn('Añadir recorrido:', error); }
  });
  function choose(t, done) { waiting = { t, done }; input.click(); }

  const help = () => StepsDayUI.infoPage('El mapa desde Samsung Health', `<p>Samsung Health guarda el recorrido, pero no siempre lo pasa a Health Connect. Puedes sacarlo tú:</p>
    <ol class="run-steps"><li>Abre la carrera en <b>Samsung Health</b>.</li><li>Baja hasta el final (o toca ⋮) y elige exportar o compartir como <b>GPX</b>.</li><li>En la ventana de compartir, elige <b>Tracking</b>. Si no sale, guarda el archivo y tócalo desde «Añadir el mapa (GPX)».</li></ol>
    <p>El mapa se añade a la carrera que ya tienes, con su pulso y su ritmo: no se duplica.</p><p class="fine">Los menús pueden cambiar según la versión de Samsung Health. La opción solo sale en actividades con GPS.</p>`);

  return { html, addHTML, start, attach, choose, help };
})();
