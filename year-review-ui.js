/* Tracking · v3.19.0 · «Tu 2026»: la página con el resumen del año, su aviso en Inicio (del 15 de diciembre al 15 de enero,
   hasta que la abres) y la imagen para compartir (share-image.js). Cálculos: year-review.js. Entreno → Historial. */
'use strict';

window.YearReviewUI = (() => {
  const LETTERS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'], CELL = 6.1, TOP = 12;
  const DONE = { run: ['Has corrido', 'He corrido'], ride: ['Has hecho en bici', 'He hecho en bici'], walk: ['Has caminado', 'He caminado'], hike: ['De senderismo', 'De senderismo'] };
  const ENOUGH = 10;                                         // días de entreno para avisar en Inicio
  const year = () => YearReview.yearFor(todayISO());

  function data(y) {
    return YearReview.build({ year: y, steps: S.stepsLog || {}, activities: RunUI.activities(), weights: entries.map((e, i) => ({ date: e.date, trend: D.trend[i] })),
      workouts: G.workouts.map(w => ({ date: localISO(w.start), start: w.start, volume: wVolume(w), exercises: w.exercises })) });
  }

  /* ---------- Piezas (valen para la página y para la imagen) ---------- */
  // La cuadrícula del año: un cuadro por día. colors: { on, off, text }.
  function gridSVG(r, colors) {
    const g = YearReview.grid(r.year);
    const months = g.months.map((col, i) => `<text x="${(col * CELL).toFixed(1)}" y="7" font-size="8" fill="${colors.text}">${LETTERS[i]}</text>`).join('');
    const cells = g.cells.map(c => `<rect x="${(c.col * CELL).toFixed(1)}" y="${(TOP + c.row * CELL).toFixed(1)}" width="4.9" height="4.9" rx="1.4" fill="${r.dates.has(c.date) ? colors.on : colors.off}"/>`).join('');
    return { width: g.cols * CELL, height: TOP + 7 * CELL, inside: months + cells };
  }
  const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString('es-ES', { month: 'long' });
  const detail = r => [r.best != null ? `Mejor mes: ${monthName(r.year, r.best)}` : '', r.streak > 1 ? `Racha: ${r.streak} semanas` : ''].filter(Boolean).join(' · ');
  const signed = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt1(Math.abs(v))}`;
  const one = v => fmtN(Math.round(v * 10) / 10);

  function liftedFact(r, mine) {
    const lb = GymUnits.unitFor('weight') === 'lb', like = WorkoutCompare.lifted(r.kg), n = lb ? r.kg * 2.2046 : r.kg;
    const [value, unit] = lb ? (n >= 1e6 ? [one(n / 1e6), 'M de lb'] : [fmtInt(n), 'lb']) : n >= 10000 ? [fmtInt(n / 1000), 't'] : [fmtInt(n), 'kg'];
    return [mine ? 'He levantado' : 'Has levantado', value, unit, like ? cap(like.replace(/^lo que pesan? /, 'como ')) : 'Peso × repeticiones'];
  }
  function stepsFact(r, mine) {
    const [value, unit] = r.steps >= 1e6 ? [one(r.steps / 1e6), 'M de pasos'] : [fmtInt(r.steps), 'pasos'];
    return [mine ? 'He andado' : 'Has andado', value, unit, `Unos ${fmtInt(Steps.walk(r.steps, Home.body()).km)} km`];
  }
  /* Las cifras que hay: [título, número, unidad, detalle]. mine: en primera persona (la imagen la mandas tú). */
  function facts(r, mine = false) {
    const list = [];
    if (r.kg > 0) list.push(liftedFact(r, mine));
    if (r.sport) list.push([DONE[r.sport.type][mine ? 1 : 0], fmtInt(GymUnits.unitFor('distance') === 'mi' ? r.sport.km / 1.609344 : r.sport.km), GymUnits.unitFor('distance'), (r.sport.type === 'run' && YearReview.marathons(r.sport.km)) || nOf(r.sport.times, 'salida')]);
    if (r.weight) list.push([mine ? 'Mi peso' : 'Tu peso', signed(Math.round(r.weight.to * 10) / 10 - Math.round(r.weight.from * 10) / 10), 'kg', `De ${fmt1(r.weight.from)} a ${fmt1(r.weight.to)} kg`]);
    if (r.steps > 0) list.push(stepsFact(r, mine));
    return list;
  }
  const kgText = v => `${GymUnits.formatWeight(v)}`;

  /* ---------- Página ---------- */
  const factCard = ([label, value, unit, sub]) => `<div class="card"><span class="label">${label}</span><b>${value} <small>${unit}</small></b><small>${sub}</small></div>`;
  const riseRow = x => `<div class="wr"><span>${esc(exName(x.exId))}<small>De ${kgText(x.from)} a ${kgText(x.to)} ${GymUnits.unitFor('weight')}</small></span><b class="up">+${x.percent} %</b></div>`;
  function others(y) {
    const years = GymCalendarCalc.yearsWithWorkouts(G.workouts.map(w => localISO(w.start)), new Date().getFullYear()).filter(x => x !== y).reverse();
    return years.length ? `<div class="card list-wrap">${years.map(x => Nav.row(`data-yr="${x}"`, `Tu ${x}`)).join('')}</div>` : '';
  }
  function html(y) {
    const r = data(y), g = gridSVG(r, { on: 'var(--accent)', off: 'var(--surface-2)', text: 'var(--muted)' }), list = facts(r);
    if (!r.days && !list.length) return `<div class="card empty-card"><p>Aún no hay nada de ${y}.</p></div>${others(y)}`;
    return `<section class="card yr-hero"><h2>${r.days} <small>${r.days === 1 ? 'día' : 'días'} entrenando</small></h2>
        <svg class="yr-map" viewBox="0 0 ${g.width.toFixed(1)} ${g.height.toFixed(1)}" role="img" aria-label="Los días que has entrenado en ${y}">${g.inside}</svg><p class="fine">${detail(r)}</p></section>
      ${list.length ? `<div class="yr-grid">${list.map(factCard).join('')}</div>` : ''}
      ${r.rises.length ? `<h3 class="section-title">Lo que más has subido</h3><div class="card list-wrap">${r.rises.map(riseRow).join('')}</div>` : ''}
      <button class="btn btn-primary btn-block" data-yr-share>Compartir como imagen</button>${others(y)}`;
  }
  function open(want) {
    const y = Number(want) || year(), pg = Nav.page({ title: `Tu ${y}`, cls: 'yr-page', body: () => html(y) });
    pg.el.addEventListener('click', e => { if (e.target.closest('[data-yr-share]')) ShareImage.show({ title: `Tu ${y}`, name: `tracking-${y}.png`, svg: () => imageSVG(data(y)) }); });
    seen(y);
  }

  /* ---------- Imagen ---------- */
  function imageSVG(r) {
    const { W, SIDE, MUTED, INK, fit, line, say, frame, xml } = ShareImage.kit, inner = W - SIDE * 2;
    const g = gridSVG(r, { on: '#7aa2ff', off: '#262e44', text: MUTED }), k = inner / g.width, list = facts(r, true), w = (inner - 24) / 2;
    const cards = list.map(([label, value, unit, sub], i) => {
      const x = SIDE + (i % 2) * (w + 24), y = 540 + Math.floor(i / 2) * 224;
      return `<rect x="${x}" y="${y}" width="${w}" height="200" rx="34" fill="#fff" fill-opacity=".05"/>${say(x + 32, y + 54, label, 30, 'm')}
        <text x="${x + 32}" y="${y + 122}" font-size="62">${xml(value)}<tspan font-size="32" dx="12" fill="${MUTED}">${xml(unit)}</tspan></text>${line(x + 32, y + 168, fit(sub, w - 64, 30, 22, 600), 'm')}`;
    }).join('');
    const y0 = 540 + Math.ceil(list.length / 2) * 224 + 40;
    const rises = r.rises.length ? say(SIDE, y0, 'Lo que más he subido', 30, 'm') + r.rises.map((x, i) => `${line(SIDE, y0 + 62 + i * 56, fit(exName(x.exId), inner - 190, 40, 28))}${say(W - SIDE, y0 + 62 + i * 56, `+${x.percent} %`, 40, 'u', 'text-anchor="end"')}`).join('') : '';
    return frame(`${say(SIDE, 150, `Mi ${r.year}`, 64, 'm')}<text x="${SIDE}" y="292" font-size="150" fill="${INK}">${r.days}<tspan font-size="50" dx="22" fill="${MUTED}">${r.days === 1 ? 'día' : 'días'} entrenando</tspan></text>
      <g transform="translate(${SIDE} 336) scale(${k.toFixed(4)})">${g.inside}</g>${cards}${rises}${line(SIDE, 1284, fit(detail(r), 720, 32, 24, 600), 'm')}`);
  }

  /* ---------- Aviso en Inicio ---------- */
  function homeHTML() {
    const y = YearReview.noticeYear(todayISO(), S.yearSeen), from = y && new Date(y, 0, 1).getTime();
    const r = y && YearReview.brief({ year: y, activities: RunUI.activities(), dates: G.workouts.filter(w => w.start >= from).map(w => localISO(w.start)) });
    if (!r || r.days < ENOUGH) return '';
    const km = r.sport && r.sport.type === 'run' ? ` y ${RunUI.dist(Math.round(r.sport.km))} corriendo` : '';
    return `<div class="card backup-nudge"><span class="bn-ico" aria-hidden="true">🎉</span><span class="bn-text"><b>Tu ${y} en un vistazo</b><small>${nOf(r.days, 'día')} entrenando${km}. Ya puedes verlo y compartirlo.</small></span>
      <button class="icon-btn icon-btn-sm" data-yr-hide="${y}" aria-label="Quitar este aviso">✕</button>
      <span class="bn-go"><button class="btn btn-small btn-primary" data-yr="${y}">Ver mi ${y}</button></span></div>`;
  }
  // Solo cuenta cuando toca avisar: quien lo mira en agosto también quiere el aviso en diciembre.
  function seen(y) {
    if (YearReview.noticeYear(todayISO(), S.yearSeen) !== y) return;
    S.yearSeen = y; saveSettings(); Home.renderNotices();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-yr], [data-yr-hide]');
    if (b) return b.dataset.yrHide ? seen(Number(b.dataset.yrHide)) : open(b.dataset.yr);
  });
  return Object.freeze({ year, open, homeHTML });
})();
