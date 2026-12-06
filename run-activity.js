/* Tracking · pantalla de una actividad con recorrido (C19c): resumen, dibujo del recorrido en SVG,
   altitud y ritmo, parciales por km, mejores marcas, exportar GPX, compartir y borrar. */
'use strict';

window.RunActivity = (() => {
  const W = 320, H = 220;
  // Proyección sencilla (equirrectangular) del recorrido dentro de un rectángulo con margen.
  // me: tu posición durante una carrera con ruta (punto aparte, sin marcas de salida y llegada).
  function routeSVG(points, me = null) {
    const pts = Geo.simplify(points, 4), b = Geo.bounds(me ? [...pts, me] : pts);
    const cos = Math.cos(((b.minLat + b.maxLat) / 2) * Math.PI / 180);
    const w = Math.max(1e-9, (b.maxLon - b.minLon) * cos), h = Math.max(1e-9, b.maxLat - b.minLat);
    const k = Math.min((W - 24) / w, (H - 24) / h), ox = (W - w * k) / 2, oy = (H - h * k) / 2;
    const xy = p => [ox + (p.lon - b.minLon) * cos * k, H - oy - (p.lat - b.minLat) * k].map(n => n.toFixed(1));
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${xy(p).join(' ')}`).join('');
    const [sx, sy] = xy(pts[0]), [ex, ey] = xy(pts[pts.length - 1]);
    return `<svg class="run-route" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dibujo del recorrido"><path d="${d}" class="run-line"/>
      <circle cx="${sx}" cy="${sy}" r="6" class="run-start"><title>Salida</title></circle>${me ? `<circle cx="${xy(me)[0]}" cy="${xy(me)[1]}" r="8" class="run-me"><title>Estás aquí</title></circle>` : `<circle cx="${ex}" cy="${ey}" r="6" class="run-end"><title>Llegada</title></circle>`}</svg>`;
  }
  // Línea sencilla x → y (perfil de altitud o ritmo por tramo).
  function lineSVG(rows, label, fmtY, invert = false) {
    if (rows.length < 2) return '';
    const xs = rows.map(r => r.x), ys = rows.map(r => r.y), x0 = Math.min(...xs), x1 = Math.max(...xs);
    const y0 = Math.min(...ys), y1 = Math.max(...ys), sy = y1 - y0 || 1, Wc = 300, Hc = 90;
    const pt = r => `${((r.x - x0) / (x1 - x0 || 1) * Wc).toFixed(1)} ${(invert ? (r.y - y0) / sy * (Hc - 10) + 5 : Hc - 5 - (r.y - y0) / sy * (Hc - 10)).toFixed(1)}`;
    return `<section class="card"><div class="card-head"><h2>${label}</h2><small class="sub">${fmtY(y0)} – ${fmtY(y1)}</small></div>
      <svg class="run-chart" viewBox="0 0 ${Wc} ${Hc}" role="img" aria-label="${label}"><path class="run-line thin" d="M${rows.map(pt).join('L')}"/></svg></section>`;
  }
  const kmUnit = () => (GymUnits.unitFor('distance') === 'mi' ? 'mi' : 'km');

  function summaryHTML(t, a, w) {
    const s = t.summary, d = RunUI.dist;
    const cell = (l, v) => `<div><span class="label">${l}</span><b>${v}</b></div>`;
    return `<div class="pf-result run-sum">${cell('Distancia', d(s.km))}${cell('Tiempo en movimiento', RunStats.fmtTime(s.movingSec * 1000))}
      ${cell('Ritmo medio', RunUI.fmtPace(a.averagePaceSecPerUnit))}${cell('Desnivel', `↑ ${s.gainM} m · ↓ ${s.lossM} m`)}
      ${cell('Calorías', s.kcal != null ? `${s.kcal} kcal` : '—')}${cell('Tipo', RunUI.typeOf(t.type).label)}</div>
      <p class="fine center">${cap(fmtD(F.wdDayMon, t.date))} ${t.date.slice(0, 4)} · ${new Date(w.start).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}${s.totalSec > s.movingSec + 30 ? ` · ${RunStats.fmtTime(s.totalSec * 1000)} en total con paradas` : ''}</p>`;
  }
  function splitsHTML(a) {
    if (!a.splits.length) return '';
    return `<section class="card"><div class="card-head"><h2>Parciales por ${kmUnit()}</h2></div><div class="run-splits">
      <span class="label">${kmUnit()}</span><span class="label">Tiempo</span><span class="label">Ritmo</span><span class="label">Desnivel</span>
      ${a.splits.map(sp => `<span>${sp.index}${sp.complete ? '' : '*'}</span><span>${RunStats.fmtTime(sp.timeMs)}</span><span>${RunUI.fmtPace(sp.paceSecPerUnit).replace(/ min.*/, '')}</span><span>${Math.round((sp.gainM || 0) - (sp.lossM || 0))} m</span>`).join('')}
    </div>${a.splits.some(sp => !sp.complete) ? '<p class="fine">* Último tramo incompleto.</p>' : ''}</section>`;
  }
  function effortsHTML(t) {
    const efforts = t.summary.efforts || [];
    if (!efforts.length) return '';
    const news = RunStats.newBests(RunUI.activities(), RunUI.activities().find(x => x.id === t.id));
    return `<section class="card"><div class="card-head"><h2>Mejores marcas</h2></div><div class="list-wrap">${efforts.map(e =>
      `<div class="pr-row"><span>${news.includes(e.label) ? '🏆 ' : ''}${esc(e.label)}</span><b>${RunStats.fmtTime(e.ms)}</b><small>${news.includes(e.label) ? 'Tu mejor marca' : ''}</small></div>`).join('')}</div></section>`;
  }
  function pageHTML(t, w) {
    const pts = Gpx.unpack(t.points), a = Geo.analyze(pts, { unit: kmUnit(), splitUnit: kmUnit() });
    const alt = a.altitudeProfile.map(p => ({ x: p.distanceM, y: p.ele }));
    const pace = a.splits.filter(sp => sp.paceSecPerUnit).map(sp => ({ x: sp.index, y: sp.paceSecPerUnit }));
    return `<div class="page-bar"><button class="icon-btn" data-ra="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>${esc(w.title)}</b><small>${RunUI.typeOf(t.type).label}</small></div><button class="icon-btn" data-ra="menu" aria-label="Más opciones">${dotsIcon}</button></div>
      <div class="page-body run-page">${routeSVG(pts)}${summaryHTML(t, a, w)}
      ${lineSVG(alt, 'Altitud', v => `${Math.round(v)} m`)}${pace.length > 1 ? lineSVG(pace, 'Ritmo por ' + kmUnit(), v => RunUI.fmtPace(v).replace(/ min.*/, ''), true) : ''}
      ${window.RunIntervals?.tableHTML(t, pts) || ''}${splitsHTML(a)}${effortsHTML(t)}
      <button class="btn btn-secondary btn-block" data-ra="share">Compartir resumen</button></div>`;
  }

  function shareText(t, w) {
    const s = t.summary;
    return [`${w.title} · ${fmtD(F.dayMonYear, t.date)}`, `${RunUI.dist(s.km)} en ${RunStats.fmtTime(s.movingSec * 1000)}`,
      `Ritmo: ${RunUI.fmtPace(s.km ? s.movingSec / (GymUnits.unitFor('distance') === 'mi' ? s.km / 1.609344 : s.km) : 0)}`, `Desnivel: ↑ ${s.gainM} m`, 'Registrado con Tracking'].join('\n');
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
    const text = Gpx.toGpx({ name: t.name, type: t.type, points: Gpx.unpack(t.points) }), name = `tracking-${t.date}-${t.type}.gpx`;
    if (isNative()) {
      try { await shareNativeBlob(new Blob([text], { type: 'application/gpx+xml' }), name, 'Actividad de Tracking', 'Guardar o enviar el GPX'); }
      catch (e) { if (!/cancel/i.test(String((e && e.message) || e))) toast('No se pudo exportar'); }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/gpx+xml' })), link = document.createElement('a');
    link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('GPX descargado');
  }
  async function remove(t, w) {
    if (!(await ask({ title: '¿Borrar esta actividad?', message: `${w.title} · ${fmtD(F.dayMonYear, t.date)}. Se borra el entreno y su recorrido.`, ok: 'Borrar', cancel: 'Cancelar', danger: true }))) return;
    await DB.del('workouts', w.id); await TracksStore.del(t.id);
    G.workouts = G.workouts.filter(x => x !== w); gymDerive(); gymRenderAll(); popLayer(); toast('Actividad borrada');
  }

  function open(id) {
    const t = TracksStore.get(id), w = RunUI.workoutOf(id);
    if (!t || !w) return toast('No se encuentra la actividad');
    const page = openPage();
    page.el.innerHTML = pageHTML(t, w);
    page.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-ra]');
      if (!b) return;
      const a = b.dataset.ra;
      if (a === 'back') popLayer();
      else if (a === 'share') share(t, w);
      else if (a === 'menu') {
        const v = await actionSheet(w.title, [{ label: 'Comparar con…', sub: 'Otra actividad de distancia parecida', value: 'cmp' }, ...(window.RunShoes?.menuItems(t) || []), { label: 'Exportar GPX', sub: 'Para subirlo a Strava u otra app', value: 'gpx' }, { label: 'Ver como entreno', value: 'wk' }, { label: 'Borrar actividad', value: 'del', danger: true }]);
        if (v === 'cmp') RunInsights.compare(t.id);
        else if (v === 'shoe') RunShoes.choose(t);
        else if (v === 'gpx') exportGpx(t);
        else if (v === 'wk') openWorkoutDetail(w.id);
        else if (v === 'del') remove(t, w);
      }
    });
  }

  return { open, routeSVG };
})();
