/* Tracking · pantalla de una actividad (C19c; rehecha en v3.14.0): mapa, resumen, gráficos, zonas de pulso, parciales,
   mejores marcas, exportar GPX, compartir y borrar. También las que no tienen mapa (cinta, o el reloj no lo pasó).
   Partes: run-map-ui.js (mapa), run-charts.js (gráficos) y run-parts.js (lo demás). */
'use strict';

window.RunActivity = (() => {
  const W = 320, H = 220;
  // Proyección sencilla (equirrectangular) del recorrido dentro de un rectángulo con margen → función punto → [x, y].
  function projection(pts) {
    const b = Geo.bounds(pts), cos = Math.cos(((b.minLat + b.maxLat) / 2) * Math.PI / 180);
    const w = Math.max(1e-9, (b.maxLon - b.minLon) * cos), h = Math.max(1e-9, b.maxLat - b.minLat);
    const k = Math.min((W - 24) / w, (H - 24) / h), ox = (W - w * k) / 2, oy = (H - h * k) / 2;
    return p => [ox + (p.lon - b.minLon) * cos * k, H - oy - (p.lat - b.minLat) * k].map(n => n.toFixed(1));
  }
  const simple = points => Geo.simplify(points, 4);
  const project = (points, p) => projection(simple(points))(p);
  // me: tu posición durante una carrera con ruta (punto aparte, sin marcas de salida y llegada).
  function routeSVG(points, me = null) {
    const pts = simple(points), xy = projection(me ? [...pts, me] : pts);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${xy(p).join(' ')}`).join('');
    const [sx, sy] = xy(pts[0]), [ex, ey] = xy(pts[pts.length - 1]);
    return `<svg class="run-route" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dibujo del recorrido"><path d="${d}" class="run-line"/>
      <circle cx="${sx}" cy="${sy}" r="6" class="run-start"><title>Salida</title></circle>${me ? `<circle cx="${xy(me)[0]}" cy="${xy(me)[1]}" r="8" class="run-me"><title>Estás aquí</title></circle>` : `<circle cx="${ex}" cy="${ey}" r="6" class="run-end"><title>Llegada</title></circle>`}</svg>`;
  }

  // Todo lo que hace falta para pintar: puntos del mapa e hilo de datos (o solo la altitud si el archivo no tenía horas).
  function dataOf(t) {
    const pts = Gpx.unpack(t.points), nodes = RunSeries.stream(t);
    return { pts, nodes, chart: nodes.length ? nodes : RunSeries.profile(t) };
  }
  function pageHTML(t, w, { pts, nodes, chart }) {
    return `<div class="page-bar"><button class="icon-btn" data-ra="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>${esc(w.title)}</b><small>${RunUI.typeOf(t.type).label}${t.indoor ? ' · en interior' : ''}</small></div><button class="icon-btn" data-ra="menu" aria-label="Más opciones">${dotsIcon}</button></div>
      <div class="page-body run-page">${RunMapUI.html(t, pts)}${RunParts.summaryHTML(t, w)}
      ${RunCharts.html(chart, t.type, t.summary)}${RunParts.zonesHTML(t)}
      ${window.RunIntervals?.tableHTML(t, pts) || ''}${RunParts.lapsHTML(t, nodes)}${RunParts.splitsHTML(nodes)}${RunParts.effortsHTML(t)}
      ${RunMapUI.addHTML(t, pts)}<button class="btn btn-secondary btn-block" data-ra="share">Compartir</button></div>`;
  }

  function shareText(t, w) {
    const s = t.summary;
    return [`${w.title} · ${fmtD(F.dayMonYear, t.date)}`, `${RunUI.dist(s.km)} en ${RunStats.fmtTime(s.movingSec * 1000)}`,
      `Ritmo: ${RunUI.fmtPace(s.km ? s.movingSec / (GymUnits.unitFor('distance') === 'mi' ? s.km / 1.609344 : s.km) : 0)}`, `Desnivel: ↑ ${s.gainM} m`, s.avgHr ? `Pulso medio: ${s.avgHr} ppm` : '', 'Registrado con Tracking'].filter(Boolean).join('\n');
  }
  async function share(t, w) {
    const text = shareText(t, w);
    try {
      if (isNative()) await nativeCall('Share', 'share', { title: w.title, text, dialogTitle: 'Compartir actividad' });
      else if (navigator.share) await navigator.share({ title: w.title, text });
      else { await navigator.clipboard.writeText(text); toast('Resumen copiado'); }
    } catch (error) { if (!/cancel|abort/i.test(String(error && (error.message || error.name)))) toast('No se pudo compartir'); }
  }
  async function exportGpx(t) {
    const nodes = RunSeries.stream(t), pts = Geo.cleanPoints(Gpx.unpack(t.points)), extra = nodes.length === pts.length ? nodes : [];
    const points = pts.map((p, i) => ({ ...p, hr: extra[i]?.hr, cad: extra[i]?.cad }));
    const text = Gpx.toGpx({ name: t.name, type: t.type, points }), name = `tracking-${t.date}-${t.type}.gpx`;
    await exportBlob(new Blob([text], { type: 'application/gpx+xml' }), name, { title: 'Actividad de Tracking', dialogTitle: 'Guardar o enviar el GPX', shared: 'GPX exportado', downloaded: 'GPX descargado' });
  }
  async function remove(t, w) {
    if (!(await ask({ title: '¿Borrar esta actividad?', message: `${w.title} · ${fmtD(F.dayMonYear, t.date)}. Se borra el entreno y su recorrido.`, ok: 'Borrar', cancel: 'Cancelar', danger: true }))) return;
    await HealthRunsUI.forget(t);                                        // si vino de Health Connect, que no vuelva
    if (!t.hc) HealthUI.forgetSession(w);
    await DB.del('workouts', w.id); await TracksStore.del(t.id);
    G.workouts = G.workouts.filter(x => x !== w); gymDerive(); gymRenderAll(); popLayer(); toast('Actividad borrada');
  }

  async function menu(t, w, page) {
    const map = t.points.length > 1;
    const v = await actionSheet(w.title, [{ label: 'Comparar con…', sub: 'Otra actividad de distancia parecida', value: 'cmp' }, ...(window.RunShoes?.menuItems(t) || []),
      ...(map ? [{ label: 'Exportar GPX', sub: 'Para subirlo a Strava u otra app', value: 'gpx' }] : [{ label: 'Añadir el mapa (GPX)', sub: 'Con el archivo de Samsung Health, Garmin…', value: 'addgpx' }]),
      { label: 'Ver como entreno', value: 'wk' }, { label: 'Borrar actividad', value: 'del', danger: true }]);
    if (v === 'cmp') RunInsights.compare(t.id);
    else if (v === 'shoe') RunShoes.choose(t);
    else if (v === 'gpx') exportGpx(t);
    else if (v === 'addgpx') RunMapUI.choose(t, page.draw);
    else if (v === 'wk') openWorkoutDetail(w.id);
    else if (v === 'del') remove(t, w);
  }
  function open(id) {
    const w = RunUI.workoutOf(id);
    if (!TracksStore.get(id) || !w) return toast('No se encuentra la actividad');
    const page = openPage();
    let map = null;
    page.draw = () => {
      const t = TracksStore.get(id), data = dataOf(t);
      map?.destroy();
      page.el.innerHTML = pageHTML(t, w, data);
      map = RunMapUI.start(page.el, data.pts);
      RunCharts.bind(page.el, data.chart, t.type, n => map.move(n));
    };
    page.onClose = () => map?.destroy();
    page.draw();
    page.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-ra]'), t = TracksStore.get(id);
      if (!b || !t) return;
      const a = b.dataset.ra;
      if (a === 'back') popLayer();
      else if (a === 'share') ShareImage.run(t, w, () => share(t, w));
      else if (a === 'menu') menu(t, w, page);
      else if (a === 'maxhr') { if (await RunParts.askMaxHr()) page.draw(); }
      else if (a === 'addgpx') RunMapUI.choose(t, page.draw);
      else if (a === 'howgpx') RunMapUI.help();
      else if (a === 'route' && await HealthRunsUI.askRoute(id)) page.draw();
    });
  }

  return { open, routeSVG, project };
})();
