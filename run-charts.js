/* Tracking · v3.14.0 · gráficos de una actividad: ritmo (o velocidad), altitud, pulso y cadencia, uno debajo de otro con la
   misma distancia abajo. Al tocar o deslizar el dedo se lee el valor de ese punto en todos a la vez (y se marca en el mapa).
   Los datos salen de RunSeries.forChart; aquí solo se dibuja (SVG, sin librerías). */
'use strict';

window.RunCharts = (() => {
  const W = 320, H = 92, TOP = 6, BOTTOM = 86;
  const ok = Number.isFinite;
  const mi = () => GymUnits.unitFor('distance') === 'mi';
  const unitM = () => (mi() ? 1609.344 : 1000);
  const clock = sec => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
  const pace = sec => (sec % 60 >= 59.5 ? clock(Math.ceil(sec)) : clock(sec));
  const paceOf = v => unitM() / Math.max(v, 0.01);
  const speedOf = v => v * 3600 / unitM();
  const one = v => v.toFixed(1).replace('.', ',');

  // Escala que no se deforma por un dato suelto: del percentil 2 al 98.
  function range(values, { min = 0, low = 0.02, high = 0.98 } = {}) {
    const v = values.filter(ok).sort((a, b) => a - b), at = p => v[Math.min(v.length - 1, Math.max(0, Math.round(p * (v.length - 1))))];
    const a = at(low), b = at(high), pad = Math.max((min - (b - a)) / 2, (b - a) * 0.06);
    return [a - pad, b + pad];
  }
  // 2 o 3 valores redondos para las líneas de fondo.
  function ticks([a, b], steps) {
    const step = steps.find(s => (b - a) / s <= 3.2) || steps[steps.length - 1], out = [];
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) out.push(v);
    return out;
  }

  /* Qué gráficos se pueden dibujar con estos datos: [{ key, label, unit, value(n), text(v), range, ticks, invert, area }]. */
  function defs(rows, type) {
    const list = [], moving = rows.filter(n => n.v >= 0.5), has = k => rows.filter(n => ok(n[k])).length >= 2, u = GymUnits.unitFor('distance');
    if (moving.length >= 2 && type === 'ride') {
      const r = [0, range(moving.map(n => speedOf(n.v)))[1]];
      list.push({ key: 'v', label: 'Velocidad', unit: `${u}/h`, value: n => speedOf(n.v), text: one, range: r, ticks: ticks(r, [5, 10, 20, 40]) });
    } else if (moving.length >= 2) {
      const r = range(moving.map(n => paceOf(n.v)), { min: 40 });
      list.push({ key: 'v', label: 'Ritmo', unit: `min/${u}`, value: n => (n.v >= 0.5 ? paceOf(n.v) : NaN), text: pace, range: r, ticks: ticks(r, [15, 30, 60, 120, 300]), invert: true });
    }
    if (has('hr')) { const r = range(rows.map(n => n.hr), { min: 20, low: 0, high: 1 }); list.push({ key: 'hr', label: 'Pulso', unit: 'ppm', value: n => n.hr, text: v => String(Math.round(v)), range: r, ticks: ticks(r, [10, 20, 40]) }); }
    if (has('ele')) { const r = range(rows.map(n => n.ele), { min: 20, low: 0, high: 1 }); list.push({ key: 'ele', label: 'Altitud', unit: 'm', value: n => n.ele, text: v => String(Math.round(v)), range: r, ticks: ticks(r, [10, 20, 50, 100, 200, 500]), area: true }); }
    if (has('cad')) { const r = range(rows.map(n => n.cad), { min: 20 }); list.push({ key: 'cad', label: 'Cadencia', unit: type === 'ride' ? 'rpm' : 'pasos/min', value: n => n.cad, text: v => String(Math.round(v)), range: r, ticks: ticks(r, [10, 20, 40]) }); }
    return list;
  }

  const xOf = (n, rows) => (n.x - rows[0].x) / ((rows[rows.length - 1].x - rows[0].x) || 1) * W;
  function yOf(def, v) {
    const [a, b] = def.range, k = Math.min(1, Math.max(0, (v - a) / (b - a || 1)));
    return def.invert ? TOP + k * (BOTTOM - TOP) : BOTTOM - k * (BOTTOM - TOP);
  }
  function path(def, rows) {
    let pen = false, first = null, last = null;
    const d = rows.map(n => {
      const v = def.value(n);
      if (!ok(v)) { pen = false; return ''; }
      const x = xOf(n, rows).toFixed(1), cmd = `${pen ? 'L' : 'M'}${x} ${yOf(def, v).toFixed(1)}`;
      pen = true; first = first ?? x; last = x;
      return cmd;
    }).join('');
    return { d, area: `${d}L${last} ${BOTTOM}L${first} ${BOTTOM}Z` };
  }
  const meanOf = (def, rows, sum) => {
    if (def.key === 'v') { const m = sum && sum.km > 0 && sum.movingSec > 0 ? sum.km * 1000 / sum.movingSec : 0; return m ? def.text(def.value({ v: Math.max(m, 0.5) })) : ''; }
    const known = { hr: sum && sum.avgHr, cad: sum && sum.avgCad }[def.key], v = rows.map(def.value).filter(ok);
    return def.key === 'ele' ? '' : def.text(known || v.reduce((s, x) => s + x, 0) / v.length);
  };
  function chartHTML(def, rows, sum) {
    const p = path(def, rows), mean = meanOf(def, rows, sum), rest = mean ? `<small>media</small> ${mean} <small>${def.unit}</small>` : `<small>${def.text(Math.min(...rows.map(def.value).filter(ok)))}–${def.text(Math.max(...rows.map(def.value).filter(ok)))} ${def.unit}</small>`;
    const marks = def.ticks.map(v => [def.text(v), yOf(def, v).toFixed(1)]);
    const lines = marks.map(([, y]) => `<line class="rc-grid" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`).join('');
    const names = marks.map(([name, y]) => `<text class="rc-tick" x="1" y="${Math.max(9, y - 3)}">${name}</text>`).join('');
    return `<div class="rc-one"><div class="rc-head"><h3>${def.label}</h3><b data-rc-val="${def.key}" data-rest="${esc(rest)}">${rest}</b></div>
      <svg class="rc-svg" data-rc="${def.key}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${def.label} durante la actividad${mean ? `, media ${mean} ${def.unit}` : ''}">${lines}
      ${def.area ? `<path class="rc-area" d="${p.area}"/>` : ''}<path class="rc-line" d="${p.d}"/>${names}<line class="rc-cross" y1="0" y2="${H}" hidden/><circle class="rc-dot" r="4.5" hidden/></svg></div>`;
  }
  function axisHTML(rows) {
    const byDist = rows[rows.length - 1].d > 50, end = rows[rows.length - 1].x, k = byDist ? unitM() : 60;
    const step = [0.5, 1, 2, 5, 10, 20, 50].find(s => end / k / s <= 6) || 100, out = [];
    for (let v = step; v < end / k * 0.92; v += step) out.push(`<text class="rc-tick" text-anchor="middle" x="${(v * k / end * W).toFixed(1)}" y="11">${String(v).replace('.', ',')}</text>`);
    return `<svg class="rc-axis" viewBox="0 0 ${W} 14" aria-hidden="true"><text class="rc-tick" x="1" y="11">0</text>${out.join('')}<text class="rc-tick" text-anchor="end" x="${W - 1}" y="11">${byDist ? GymUnits.unitFor('distance') : 'min'}</text></svg>`;
  }

  /* nodes: RunSeries.stream(track) (o profile). '' si no hay nada que dibujar. */
  function html(nodes, type, summary) {
    const rows = RunSeries.forChart(nodes), list = rows.length ? defs(rows, type) : [];
    if (!list.length) return '';
    return `<section class="card rc" id="ra-charts" tabindex="0" role="group" aria-label="Gráficos de la actividad. Con las flechas izquierda y derecha se lee cada punto.">
      <div class="rc-read" data-rest="Toca o desliza el dedo para ver cada punto">Toca o desliza el dedo para ver cada punto</div>
      ${list.map(d => chartHTML(d, rows, summary)).join('')}${axisHTML(rows)}</section>`;
  }

  /* Enciende la lectura con el dedo, el ratón o las flechas. onMove(nodo | null) sirve para marcar el punto en el mapa. */
  function bind(root, nodes, type, onMove) {
    const box = root.querySelector('#ra-charts');
    if (!box) return;
    const rows = RunSeries.forChart(nodes), list = defs(rows, type);
    let at = -1;
    const show = i => {
      at = i;
      const n = rows[i];
      box.querySelector('.rc-read').textContent = n ? [n.d > 0 ? `${GymUnits.formatDistance(n.d / 1000) || '0'} ${GymUnits.unitFor('distance')}` : '', n.s > 0 ? RunStats.fmtTime(n.s * 1000) : ''].filter(Boolean).join(' · ') || 'Salida' : box.querySelector('.rc-read').dataset.rest;
      for (const def of list) {
        const svg = box.querySelector(`[data-rc="${def.key}"]`), cross = svg.querySelector('.rc-cross'), dot = svg.querySelector('.rc-dot'), val = box.querySelector(`[data-rc-val="${def.key}"]`);
        const v = n ? def.value(n) : NaN;
        cross.toggleAttribute('hidden', !n); dot.toggleAttribute('hidden', !ok(v));
        if (n) { cross.setAttribute('x1', xOf(n, rows)); cross.setAttribute('x2', xOf(n, rows)); }
        if (ok(v)) { dot.setAttribute('cx', xOf(n, rows)); dot.setAttribute('cy', yOf(def, v)); }
        if (n) val.innerHTML = ok(v) ? `${def.text(v)} <small>${def.unit}</small>` : '—'; else val.innerHTML = val.dataset.rest;
      }
      onMove?.(n || null);
    };
    const near = x => { let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m].x < x) lo = m; else hi = m; } return x - rows[lo].x < rows[hi].x - x ? lo : hi; };
    const move = e => {
      const svg = box.querySelector('.rc-svg').getBoundingClientRect(), k = Math.min(1, Math.max(0, (e.clientX - svg.left) / svg.width));
      show(near(rows[0].x + k * (rows[rows.length - 1].x - rows[0].x)));
    };
    box.addEventListener('pointerdown', move);
    box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) move(e); });
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(-1); });
    box.addEventListener('keydown', e => {
      const d = { ArrowRight: 3, ArrowLeft: -3 }[e.key];
      if (e.key === 'Escape' && at >= 0) { e.stopPropagation(); return show(-1); }
      if (d) { e.preventDefault(); show(Math.min(rows.length - 1, Math.max(0, at + d))); }
    });
  }

  return { html, bind, pace };
})();
