/* Tracking · v3.14.0 · el «hilo» de una actividad: junta en una sola lista la distancia, el ritmo, la altitud, el pulso y
   la cadencia, venga con recorrido GPS o solo con los datos del reloj (Health Connect). Lógica pura con tests.
   Un recorrido (tracks-store.js) puede llevar además de points y summary:
     series: { hr: [[seg, ppm]], cad: [[seg, pasos/min]], spd: [[seg, m/s]], dist: [[seg, metros acumulados]] }  (seg desde start)
     start, end (ms) · laps: [[segInicio, segFin, metros]] · indoor: true (cinta o bici estática) · notes
     hc: { id, app, device, route: 'ok' | 'consent' | 'none' }  → de Health Connect
   Guardados, points y cada serie son un texto compacto (track-pack.js, v3.16.0); aquí se aceptan de las dos formas.
   Un punto del hilo: { s, mv, d, v, up, down, ele?, hr?, cad?, lat?, lon? } (seg, seg en movimiento, metros, m/s…). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./geo.js'), require('./gpx.js'), require('./track-pack.js'));
  else root.RunSeries = factory(root.Geo, root.Gpx, root.TrackPack);
})(typeof self !== 'undefined' ? self : globalThis, function (Geo, Gpx, TrackPack) {
  'use strict';

  const MAX = 600, GAP = 60, MOVING_MPS = 0.5, NEAR = 30, SMOOTH = 15, KM = 1000, MI = 1609.344;
  const ok = Number.isFinite;
  const round = (v, digits = 0) => { const k = 10 ** digits; return Math.round(v * k) / k; };

  /* Muestras [[ms, valor]] → [[seg desde start, media]] con MAX tramos como mucho (para no llenar el móvil). */
  function compact(samples, start, end, digits = 0, max = MAX) {
    const width = Math.max(1, Math.ceil((end - start) / 1000 / max)), sums = new Map();
    for (const p of samples || []) {
      if (!Array.isArray(p) || !ok(p[0]) || !ok(p[1]) || p[0] < start || p[0] > end) continue;
      const k = Math.floor((p[0] - start) / 1000 / width), a = sums.get(k) || [0, 0];
      a[0] += p[1]; a[1]++; sums.set(k, a);
    }
    return [...sums].sort((a, b) => a[0] - b[0]).map(([k, [sum, n]]) => [k * width, round(sum / n, digits)]);
  }

  /* Tramos de distancia [[msInicio, msFin, metros]] → distancia acumulada [[seg, metros]]. */
  function cumulative(parts, start, end) {
    let total = 0;
    const out = [[0, 0]];
    for (const p of [...(parts || [])].filter(x => Array.isArray(x) && ok(x[0]) && ok(x[1]) && x[2] >= 0).sort((a, b) => a[0] - b[0])) {
      if (p[1] <= start || p[0] >= end) continue;
      const from = Math.max(0, (p[0] - start) / 1000), to = (Math.min(p[1], end) - start) / 1000;
      if (from > out[out.length - 1][0] + 1) out.push([Math.round(from), round(total, 1)]);
      total += p[2];
      if (to > out[out.length - 1][0]) out.push([Math.round(to), round(total, 1)]); else out[out.length - 1][1] = round(total, 1);
    }
    return total > 0 ? out : [];
  }

  /* Velocidad suavizada de cada nodo con lo recorrido ±SMOOTH segundos. */
  function smoothSpeed(nodes) {
    let i = 0, j = 0;
    return nodes.map(n => {
      while (nodes[i].s < n.s - SMOOTH) i++;
      while (j < nodes.length - 1 && nodes[j + 1].s <= n.s + SMOOTH) j++;
      const a = nodes[Math.min(i, Math.max(0, j - 1))], b = nodes[Math.max(j, Math.min(nodes.length - 1, i + 1))], dt = b.s - a.s;
      return { ...n, v: dt > 0 ? (b.d - a.d) / dt : 0 };
    });
  }

  function fromPoints(points, start) {
    const pts = Geo.cleanPoints(points);
    if (pts.length < 2 || !ok(pts[0].t)) return [];
    const legs = Geo.routeSegments(pts), ele = Geo.smoothedElevations(pts), t0 = ok(start) ? start : pts[0].t;
    const cur = { mv: 0, d: 0, up: 0, down: 0 };
    return smoothSpeed(pts.map((p, i) => {
      const leg = i ? legs[i - 1] : null;
      if (leg) { cur.d += leg.movingDistanceM; cur.mv += leg.movingTimeMs / 1000; cur.up += leg.gainM; cur.down += leg.lossM; }
      return { s: ok(p.t) ? (p.t - t0) / 1000 : 0, ...cur, lat: p.lat, lon: p.lon, ...(ok(ele[i]) ? { ele: ele[i] } : {}) };
    }));
  }

  /* Sin GPS: distancia acumulada del reloj o, si no la hay, la velocidad sumada. Se ajusta al total (km y tiempo) de la actividad. */
  function fromWatch(series, { km = 0, movingSec = 0 } = {}) {
    const useDist = (series.dist || []).length >= 5, rows = useDist ? series.dist : series.spd || [];
    if (rows.length < 2) return [];
    const nodes = [{ s: rows[0][0], mv: 0, d: useDist ? rows[0][1] : 0, up: 0, down: 0 }];
    for (let i = 1; i < rows.length; i++) {
      const prev = nodes[i - 1], dt = rows[i][0] - rows[i - 1][0], paused = !useDist && dt > GAP;
      const dd = useDist ? Math.max(0, rows[i][1] - rows[i - 1][1]) : paused ? 0 : dt * (rows[i][1] + rows[i - 1][1]) / 2;
      const moving = !paused && dt > 0 && dd / dt >= MOVING_MPS;
      nodes.push({ s: rows[i][0], mv: prev.mv + (moving ? dt : 0), d: prev.d + dd, up: 0, down: 0 });
    }
    const last = nodes[nodes.length - 1], kd = km > 0 && last.d > 0 ? km * KM / last.d : 1, kt = movingSec > 0 && last.mv > 0 ? movingSec / last.mv : 1;
    const fit = nodes.map(n => ({ ...n, d: n.d * kd, mv: n.mv * (kt > 0.8 && kt < 1.25 ? kt : 1) }));
    return smoothSpeed(fit);
  }

  /* Valor de una serie en el segundo s (el más cercano, a NEAR segundos como mucho). Avanza con el índice guardado. */
  function reader(rows) {
    let i = 0;
    const list = rows || [];
    return s => {
      while (i < list.length - 1 && Math.abs(list[i + 1][0] - s) <= Math.abs(list[i][0] - s)) i++;
      return list.length && Math.abs(list[i][0] - s) <= NEAR ? list[i][1] : undefined;
    };
  }

  /* La distancia del GPS y la del reloj no coinciden del todo: si se parecen (±10 %), los tramos se ajustan a la del reloj,
     que es la que se enseña en grande. Solo en actividades de Health Connect. */
  function fitDistance(nodes, track) {
    const last = nodes.length ? nodes[nodes.length - 1].d : 0, k = track && track.hc && track.summary && track.summary.km > 0 && last > 0 ? track.summary.km * KM / last : 1;
    return k !== 1 && k > 0.9 && k < 1.1 ? nodes.map(n => ({ ...n, d: n.d * k, v: n.v * k })) : nodes;
  }

  /* Hilo completo de un recorrido. [] si no hay ni GPS con horas ni datos del reloj. */
  function stream(track) {
    const series = TrackPack.series(track && track.series), points = Gpx.unpack(track && track.points);
    let base = fitDistance(fromPoints(points, track && track.start), track);
    if (!base.length) base = fromWatch(series, (track && track.summary) || {});
    if (!base.length) base = (series.hr || []).map(([s]) => ({ s, mv: s, d: 0, v: 0, up: 0, down: 0 }));
    const hr = reader(series.hr), cad = reader(series.cad);
    return base.map(n => {
      const h = hr(n.s), c = cad(n.s);
      return { ...n, ...(h ? { hr: h } : {}), ...(c ? { cad: c } : {}) };
    });
  }

  /* Recorrido sin horas (GPX dibujado o antiguo): solo distancia y altitud. */
  function profile(track) {
    const alt = Geo.altitudeProfile(Gpx.unpack(track && track.points));
    return alt.map(p => ({ s: 0, mv: 0, d: p.distanceM, v: 0, up: 0, down: 0, ele: p.ele }));
  }
  /* Pulso y cadencia de un GPX o TCX ({ hr, cad } en [[ms, valor]]) → series del recorrido. */
  function fromSamples(samples, start, end) {
    const out = {};
    for (const k of ['hr', 'cad']) { const rows = compact(samples && samples[k], start, end); if (rows.length) out[k] = rows; }
    return out;
  }

  /* Parciales por km o milla: [{ index, distanceM, timeMs, paceSecPerUnit, paceSecPerKm, gainM, lossM, complete, hr }]. */
  function splits(nodes, unit = 'km') {
    const step = unit === 'mi' ? MI : KM, out = [];
    const zero = { d: 0, mv: 0, up: 0, down: 0 };
    let from = zero, beats = [0, 0];
    const close = (to, complete) => {
      const m = to.d - from.d, sec = to.mv - from.mv;
      if (m <= 1) return;
      out.push({ index: out.length + 1, distanceM: m, timeMs: Math.round(sec * 1000), paceSecPerUnit: sec / (m / step), paceSecPerKm: sec / (m / KM),
        gainM: to.up - from.up, lossM: to.down - from.down, complete, hr: beats[1] ? Math.round(beats[0] / beats[1]) : null });
      from = to; beats = [0, 0];
    };
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1], b = nodes[i], dt = b.s - a.s;
      while (b.d >= from.d + step - 0.01 && b.d > a.d) {
        const k = Math.min(1, Math.max(0, (from.d + step - a.d) / (b.d - a.d))), mix = key => a[key] + (b[key] - a[key]) * k;
        if (b.hr) { beats[0] += b.hr * dt * k; beats[1] += dt * k; }
        close({ d: from.d + step, mv: mix('mv'), up: mix('up'), down: mix('down') }, true);
      }
      if (b.hr) { beats[0] += b.hr * dt; beats[1] += dt; }
    }
    if (nodes.length) close(nodes[nodes.length - 1], false);
    return out;
  }

  /* Mejores tiempos (1 km, 5 km…) sobre el hilo: sirve también para carreras sin GPS. */
  function efforts(nodes, list = Geo.EFFORTS) {
    const segs = nodes.slice(1).map((n, i) => ({ moving: n.d > nodes[i].d && n.mv > nodes[i].mv, distanceM: n.d - nodes[i].d, movingTimeMs: (n.mv - nodes[i].mv) * 1000 }));
    return Geo.bestEffortsFromSegments(segs, list).filter(e => e.timeMs != null).map(e => ({ label: e.label, ms: e.timeMs }));
  }

  const ZONES = [[0, 'Muy suave'], [0.6, 'Suave'], [0.7, 'Moderado'], [0.8, 'Fuerte'], [0.9, 'Máximo']];
  /* Segundos en cada zona de pulso según el pulso máximo: [{ zone: 1…5, name, from, to, sec, pct }] o [] sin datos. */
  function zones(hrRows, maxHr) {
    const rows = TrackPack.unpack(hrRows);
    if (rows.length < 2 || !(maxHr > 0)) return [];
    const out = ZONES.map(([p, name], i) => ({ zone: i + 1, name, from: Math.round(p * maxHr), to: ZONES[i + 1] ? Math.round(ZONES[i + 1][0] * maxHr) - 1 : null, sec: 0 }));
    for (let i = 1; i < rows.length; i++) {
      const dt = Math.min(GAP, rows[i][0] - rows[i - 1][0]), bpm = rows[i][1];
      let z = out.length - 1;
      while (z > 0 && bpm < out[z].from) z--;
      out[z].sec += dt;
    }
    const total = out.reduce((s, z) => s + z.sec, 0);
    return total ? out.map(z => ({ ...z, sec: Math.round(z.sec), pct: z.sec / total })) : [];
  }

  /* Hilo reducido para dibujar: como mucho `max` puntos repartidos por igual (por distancia si la hay, si no por tiempo). */
  function forChart(nodes, max = 240) {
    if (nodes.length < 2) return [];
    const total = nodes[nodes.length - 1].d, key = total > 50 ? 'd' : 's', end = nodes[nodes.length - 1][key], first = nodes[0][key], out = [];
    let next = -Infinity;
    for (const n of nodes) if (n[key] >= next || n === nodes[nodes.length - 1]) { out.push({ ...n, x: n[key] }); next = n[key] + (end - first) / max; }
    return out;
  }

  const peak = rows => ((rows || []).length ? Math.max(...rows.map(r => r[1])) : null);
  const mean = rows => ((rows || []).length ? rows.reduce((s, r) => s + r[1], 0) / rows.length : null);

  /* Tiempo en movimiento: el del reloj si descuenta pausas; si no, el que sale del hilo; si no, el total. */
  function movingOf(dev, totalSec, nodes) {
    if (dev.movingSec > 0 && dev.movingSec < totalSec - 1) return dev.movingSec;
    const mv = nodes.length ? nodes[nodes.length - 1].mv : 0;
    return mv > 0 && mv <= totalSec && nodes[nodes.length - 1].d > 0 ? mv : totalSec;
  }

  /* Resumen que se guarda con el recorrido (en cinta o bici estática no hay marcas: no son comparables). act: { points, series, start, end, indoor, dev: { distanceM, movingSec, kcal, avgHr, maxHr, gainM, avgCad, maxSpeed, steps } }. */
  function summary(act, weightKg = null) {
    const dev = act.dev || {}, series = TrackPack.series(act.series), gps = (act.points || []).length > 1;
    const a = gps ? Geo.analyze(act.points, { unit: 'km', weightKg }) : null;
    const totalSec = Math.max(0, Math.round((act.end - act.start) / 1000)), km = round((dev.distanceM > 0 ? dev.distanceM : a ? a.distanceM : 0) / KM, 2);
    const track = { start: act.start, points: gps ? Gpx.pack(act.points) : [], series, summary: { km }, hc: act.hc }, nodes = stream(track);
    const movingSec = Math.round(movingOf(dev, totalSec, nodes));
    const kcal = dev.kcal > 0 ? dev.kcal : Geo.calories(km * KM, movingSec * 1000, weightKg);
    const cad = dev.avgCad > 0 ? dev.avgCad : mean(series.cad) || (dev.steps > 0 && movingSec > 60 ? dev.steps / (movingSec / 60) : null);
    const extra = { avgHr: dev.avgHr || mean(series.hr), maxHr: dev.maxHr || peak(series.hr), avgCad: cad, steps: dev.steps || null };
    const out = { km, movingSec, totalSec, gainM: Math.round(a && a.elevationGainM > 0 ? a.elevationGainM : dev.gainM || 0), lossM: Math.round(a ? a.elevationLossM : 0),
      kcal: kcal == null ? null : Math.round(kcal), efforts: act.indoor ? [] : efforts(gps ? nodes : stream({ ...track, summary: { km, movingSec } })) };
    for (const [k, v] of Object.entries(extra)) if (v > 0) out[k] = Math.round(v);
    const top = dev.maxSpeed || (nodes.length ? Math.max(...nodes.map(n => n.v)) : 0);
    if (top > 0) out.maxSpeed = round(top, 2);
    return out;
  }

  const empty = track => !(track && track.points && track.points.length > 1);   // en texto siempre hay 2 puntos o más
  /* Completa un recorrido guardado con lo que traiga otra fuente. Nunca quita ni cambia lo que ya había; solo rellena huecos. */
  function merge(track, act, weightKg = null) {
    const out = { ...track }, gotRoute = empty(track) && (act.points || []).length > 1, half = empty(track) && !!(track.hc && track.hc.basic);
    if (gotRoute) out.points = Gpx.pack(act.points);
    const have = TrackPack.series(track.series), series = { ...(act.series || {}), ...Object.fromEntries(Object.entries(have).filter(([, v]) => v && v.length)) };
    if (Object.values(series).some(v => v && v.length)) out.series = series;
    for (const k of ['start', 'end', 'laps', 'notes', 'indoor']) if (out[k] == null && act[k] != null) out[k] = act[k];
    if (act.hc || track.hc) out.hc = { ...(track.hc || {}), ...(act.hc || {}), ...(empty(out) ? {} : { route: 'ok' }) };
    const start = act.start ?? track.start, end = act.end ?? track.end;
    // Si solo tenía lo básico (sin detalle), lo único que manda es la distancia: el resto se calcula de nuevo.
    const old = half ? { km: (track.summary || {}).km } : track.summary || {};
    const s = summary({ points: Gpx.unpack(out.points), series, start, end, indoor: out.indoor, hc: out.hc, dev: { ...(act.dev || {}), distanceM: old.km > 0 ? old.km * KM : (act.dev || {}).distanceM } }, weightKg);
    const sum = { ...s };
    for (const [k, v] of Object.entries(old)) if (v != null && !(gotRoute && ['gainM', 'lossM', 'efforts'].includes(k)) && !(Array.isArray(v) && !v.length) && !(v === 0 && s[k])) sum[k] = v;
    out.summary = sum;
    return out;
  }

  return { compact, cumulative, stream, profile, fromSamples, splits, efforts, zones, forChart, summary, merge, empty, MAX };
});
