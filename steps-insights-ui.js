/* Tracking · tarjetas extra de pasos (v3.8.0): «Esta semana» contra la anterior (C48), «A esta hora sueles
   llevar…» en Inicio (C49), objetivo inteligente (C51) y pasos y peso por semanas (C54).
   Cálculos en steps-compare.js, steps-goal.js y steps-weight.js. */
'use strict';

window.StepsInsightsUI = (() => {
  const nf = n => Steps.fmt(n);
  const goal = () => Steps.goalOf(S.stepsGoal);
  const kg1 = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${String(Math.abs(v).toFixed(1)).replace('.', ',')} kg`;

  /* ---------- C48 · Esta semana ---------- */
  function weekBarsSVG(w) {
    const W = 320, H = 110, base = H - 16, max = Math.max(1, ...w.days.map(d => Math.max(d.cur || 0, d.prev))) * 1.1, bw = W / 7;
    const h = v => (v ? Math.max(2, (v / max) * (base - 6)) : 0);
    const bars = w.days.map((d, i) => {
      const x = i * bw, hp = h(d.prev), hc = h(d.cur || 0);
      return `<rect x="${(x + bw * 0.14).toFixed(1)}" y="${(base - hp).toFixed(1)}" width="${(bw * 0.34).toFixed(1)}" height="${hp.toFixed(1)}" rx="2" class="stw-prev"/>
        ${d.cur != null ? `<rect x="${(x + bw * 0.52).toFixed(1)}" y="${(base - hc).toFixed(1)}" width="${(bw * 0.34).toFixed(1)}" height="${hc.toFixed(1)}" rx="2" class="st-bar"/>` : ''}
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 3}" class="st-axis">${d.label}</text>`;
    }).join('');
    const label = w.days.map(d => `${d.label}: ${d.cur == null ? 'aún no' : nf(d.cur)} contra ${nf(d.prev)}`).join('; ');
    return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Esta semana contra la pasada. ${label}">${bars}</svg>`;
  }
  function weekHTML() {
    const w = StepsCompare.week(S.stepsLog, todayISO());
    if (!w.cur && !w.prev) return '';
    const tone = w.pct == null ? '' : w.pct >= 0 ? 'good' : 'bad';
    const pct = w.pct == null ? '' : `<b class="${tone}">${w.pct > 0 ? '+' : w.pct < 0 ? '−' : ''}${Math.abs(w.pct)} %</b>`;
    return `<div class="card"><div class="card-head"><h2>Esta semana</h2>${pct}</div>
      <p class="fine">${nf(w.cur)} pasos de lunes a hoy · la semana pasada, los mismos días: ${nf(w.prev)}.
        ${w.done ? `El % compara de lunes a ayer (hoy aún no ha acabado).` : 'La semana acaba de empezar: desde mañana verás el % de los días ya acabados.'}</p>
      ${weekBarsSVG(w)}<p class="fine stw-legend"><i class="stw-k prev"></i>Semana pasada <i class="stw-k"></i>Esta semana</p></div>`;
  }

  /* ---------- C51 · Objetivo inteligente ---------- */
  function goalHTML() {
    const h = StepsGoal.hint(S.stepsLog, goal(), todayISO(), S.stepsGoalHint);
    if (!h) return '';
    const why = h.dir === 'up' ? `Has cumplido el objetivo ${h.hits} de los últimos ${h.days} días. ¿Subimos un poco?` : `Solo has cumplido el objetivo ${h.hits} de los últimos ${h.days} días. Un objetivo más cercano motiva más.`;
    return `<div class="card st-hint"><p><b>${h.dir === 'up' ? '💪 Vas sobrado' : '🎯 Objetivo más fácil'}</b>${why}</p>
      <div class="st-hint-btns"><button class="btn btn-primary" data-st-hint="${h.to}">Cambiar a ${nf(h.to)}</button><button class="btn" data-st-hint="no">Ahora no</button></div></div>`;
  }
  async function onHint(v, repaint) {
    if (v !== 'no') { S.stepsGoal = Number(v); toast(`Objetivo: ${nf(v)} pasos al día`); window.HealthUI?.pushWidget(); }
    S.stepsGoalHint = todayISO();
    await saveSettings();
    Home.renderSteps();
    repaint();
  }

  /* ---------- C54 · Pasos y peso ---------- */
  function weightSVG(rows) {
    const W = 320, H = 130, base = H - 18, top = 10, maxS = Math.max(1, ...rows.map(r => r.steps || 0)) * 1.1, bw = W / rows.length;
    const kgs = rows.filter(r => r.kg != null).map(r => r.kg), lo = Math.min(...kgs) - 0.5, hi = Math.max(...kgs) + 0.5;
    const bars = rows.map((r, i) => { const h = r.steps ? (r.steps / maxS) * (base - top) : 0; return `<rect x="${(i * bw + bw * 0.2).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${(bw * 0.6).toFixed(1)}" height="${h.toFixed(1)}" rx="2" class="st-bar"/>`; }).join('');
    const pts = rows.map((r, i) => (r.kg == null ? null : [i * bw + bw / 2, top + (1 - (r.kg - lo) / (hi - lo)) * (base - top)])).filter(Boolean);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    const label = rows.map(r => `semana del ${fmtD(F.dayMon, r.from)}: ${r.steps ? nf(r.steps) : 'sin'} pasos${r.kg != null ? `, ${String(r.kg).replace('.', ',')} kg` : ''}`).join('; ');
    return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pasos medios y peso por semanas. ${label}">${bars}
      <path d="${line}" class="stw-line"/>${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.5" class="stw-dot"/>`).join('')}
      <text x="2" y="${H - 3}" class="st-axis st-start">${fmtD(F.dayMon, rows[0].from)}</text><text x="${W - 2}" y="${H - 3}" class="st-axis st-end">Esta semana</text></svg>`;
  }
  function insightText(r) {
    if (!r) return 'Con 8 semanas o más de pasos y peso te diré si andar más te ayuda a bajar de peso.';
    const v = r.hi < 0 ? `bajas de media ${kg1(r.hi).slice(1)}` : r.hi > 0 ? `subes de media ${kg1(r.hi).slice(1)}` : 'mantienes el peso';
    const rest = r.lo == null ? '' : ` Las demás: ${r.lo < 0 ? `bajas ${kg1(r.lo).slice(1)}` : r.lo > 0 ? `subes ${kg1(r.lo).slice(1)}` : 'te mantienes'}.`;
    return `<b>Las semanas que andas más de ${nf(r.limit)} pasos ${v}.</b>${rest} (${r.weeks} semanas con datos)`;
  }
  function weightHTML() {
    const rows = StepsWeight.weeks(S.stepsLog, entries, todayISO());
    if (!rows.some(r => r.steps) || !rows.some(r => r.kg != null)) return '';
    return `<div class="card"><div class="card-head"><h2>Pasos y peso</h2></div>${weightSVG(rows)}
      <p class="fine stw-legend"><i class="stw-k"></i>Pasos medios <i class="stw-k line"></i>Peso medio</p><p class="fine">${insightText(StepsWeight.insight(rows))}</p></div>`;
  }

  /* Pinta las tarjetas en la página de pasos. */
  function render(root, repaint) {
    const put = (sel, html) => { const el = root.querySelector(sel); if (el) el.innerHTML = html; };
    put('#st-week', weekHTML());
    put('#st-goal-hint', goalHTML());
    put('#st-weight', weightHTML());
    const box = root.querySelector('#st-goal-hint');
    if (box) box.onclick = e => { const b = e.target.closest('[data-st-hint]'); if (b) onHint(b.dataset.stHint, repaint); };
  }

  /* ---------- C49 · Inicio: «A esta hora sueles llevar…» ---------- */
  // C66 · El resultado se guarda por fecha, hora y pasos de hoy: al repintar Inicio no se vuelve a calcular.
  let paceMemo = { key: '', text: '' };
  async function paceText(now) {
    const today = todayISO(), hour = new Date().getHours(), key = `${today}|${hour}|${now}`;
    if (paceMemo.key === key) return paceMemo.text;
    const past = await Promise.all([1, 2, 3, 4, 5, 6, 7].map(i => HealthUI.hours(Steps.addDays(today, -i))));
    const p = StepsCompare.pace(past.filter(Boolean).map(r => r.hours), hour, now);
    const diff = !p ? '' : Math.abs(p.diff) < 100 ? 'vas igual' : `vas ${nf(Math.abs(p.diff))} ${p.diff > 0 ? 'por delante' : 'por detrás'}`;
    const text = p ? `A esta hora sueles llevar ${nf(p.usual)}; ${diff}` : '';
    if (text) paceMemo = { key, text };     // sin resultado no se guarda: los días sin datos ya están guardados en HealthUI
    return text;
  }
  async function pace(el, now) {
    if (!el || !window.HealthUI) return;
    const text = await paceText(now);
    if (!text || !el.isConnected) return;
    el.textContent = text;
    // C67 · El velocímetro es un botón y su aria-label tapa esta línea: se añade al final (una sola vez).
    const btn = el.closest('[aria-label]');
    if (!btn) return;
    btn.dataset.baseLabel ??= btn.getAttribute('aria-label');
    btn.setAttribute('aria-label', `${btn.dataset.baseLabel}. ${text}`);
  }

  return { render, pace, weekHTML, goalHTML, weightHTML };
})();
