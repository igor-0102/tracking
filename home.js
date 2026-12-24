/* Tracking · pestaña Inicio (v3.6.0): saludo, velocímetro de pasos, peso con mini gráfico y entreno de la semana.
   Los cálculos de pasos están en steps.js; los pasos llegan de Health Connect (health-ui.js). */
'use strict';

window.Home = (() => {
  const CX = 120, CY = 118, R = 96;
  const goal = () => Steps.goalOf(S.stepsGoal);
  const nf = n => Steps.fmt(n);
  const short = n => (n >= 1000 ? `${String(Math.round(n / 100) / 10).replace('.', ',').replace(/,0$/, '')}k` : String(n));
  const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Saludo ---------- */
  function helloHTML() {
    const h = new Date().getHours();
    const hi = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
    const day = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    return `<div class="home-hello"><b>${hi}</b><span>${esc(cap(day))}</span></div>`;
  }

  /* ---------- Velocímetro de pasos ---------- */
  function ticksSVG(g) {
    let out = '';
    for (let i = 0; i <= 20; i++) {
      const a = -Steps.SWEEP / 2 + (i / 20) * Steps.SWEEP, big = i % 5 === 0;
      const [x0, y0] = Steps.polar(CX, CY, R - 14, a), [x1, y1] = Steps.polar(CX, CY, R - (big ? 24 : 19), a);
      out += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" class="gauge-tick${big ? ' big' : ''}"/>`;
      if (big) { const [tx, ty] = Steps.polar(CX, CY, R - 36, a); out += `<text x="${tx}" y="${ty + 4}" class="gauge-num">${short((g * i) / 20)}</text>`; }
    }
    return out;
  }
  // Datos del cuerpo para los km y kcal aproximados (C40).
  const body = () => ({ cm: S.height, sex: S.sex, kg: entries.length ? entries[entries.length - 1].kg : null });
  // Fueguito pequeño (dibujado, no emoji, para que se vea igual en todos los móviles) a la izquierda de las kcal.
  // v3.10.0: debajo del eje (antes encima, y la aguja lo tapaba).
  function kcalSVG(kcal) {
    const label = `${nf(kcal)} kcal`, w = label.length * 6.4 + 14, x = CX - w / 2, y = CY + 32;   // bajo el eje: la aguja nunca pasa por ahí
    return `<g class="gauge-kcal" aria-hidden="true"><path transform="translate(${x.toFixed(1)} ${y - 10}) scale(.5)" d="M10 0C11 6 18 9 18 15a8 8 0 0 1-16 0c0-3 1.5-5 3-6.5C5.5 11 7 12.5 8.5 12 7 8 8 4 10 0Z" class="gauge-fire"/>
      <text x="${(x + 13).toFixed(1)}" y="${y}" class="gauge-kcal-t">${label}</text></g>`;
  }
  function gaugeSVG(v) {
    const a0 = -Steps.SWEEP / 2, a1 = Steps.SWEEP / 2;
    return `<svg class="gauge" viewBox="0 0 240 212" role="img" aria-label="${nf(v.count)} pasos de ${nf(v.goal)}">
      <defs><linearGradient id="gauge-grad" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5d7bff"/><stop offset=".6" stop-color="#22c3e6"/><stop offset="1" stop-color="#3fd18e"/></linearGradient></defs>
      <path d="${Steps.arcPath(CX, CY, R, a0, a1)}" class="gauge-track"/>
      ${v.frac > 0 ? `<path d="${Steps.arcPath(CX, CY, R, a0, Math.max(a0 + 0.5, v.angle))}" class="gauge-fill${v.done ? ' done' : ''}"/>` : ''}
      ${ticksSVG(v.goal)}
      ${kcalSVG(Steps.walk(v.count, body()).kcal)}
      <g class="gauge-needle" style="--to:${v.angle}deg"><path d="M${CX - 4} ${CY} L${CX} ${CY - (R - 18)} L${CX + 4} ${CY} Z"/></g>
      <circle cx="${CX}" cy="${CY}" r="9" class="gauge-hub"/><circle cx="${CX}" cy="${CY}" r="3.5" class="gauge-hub-in"/>
      <text x="${CX}" y="${CY + 72}" class="gauge-val">${nf(v.count)}</text>
      <text x="${CX}" y="${CY + 90}" class="gauge-sub">${v.done ? '¡Objetivo cumplido! 🎉' : `pasos · ${v.pct} % de ${nf(v.goal)}`}</text>
    </svg>`;
  }
  function renderSteps() {
    const el = document.getElementById('home-steps');
    if (!el || !window.HealthUI) return;
    const st = HealthUI.steps();
    if (!st.available || !st.enabled) { el.innerHTML = ''; return; }
    if (!st.connected) {
      el.innerHTML = `<button class="card home-connect" data-health="connect"><span class="hc-ico" aria-hidden="true">👟</span><span><b>Tus pasos, aquí</b><small>Conecta Health Connect para ver un velocímetro con tus pasos de cada día</small></span>${chevIcon}</button>`;
      return;
    }
    const today = st.today != null ? st.today : (S.stepsLog || {})[todayISO()] || 0, v = Steps.gauge(today, goal());
    const wk = Steps.walk(v.count, body());
    el.innerHTML = `<button class="card steps-card" data-home-steps aria-label="Pasos de hoy: ${nf(v.count)}, unas ${nf(wk.kcal)} kcal. Ver detalle">${gaugeSVG(v)}
      <small class="gauge-walk">≈ ${Steps.fmtKm(wk.km)} km andados · aproximado</small><small class="gauge-walk gauge-pace" id="home-pace"></small></button>`;
    window.StepsInsightsUI?.pace(el.querySelector('#home-pace'), v.count);
    window.StepsBadgesUI?.check();
    const needle = el.querySelector('.gauge-needle');
    if (needle && !reduced()) { needle.classList.add('start'); requestAnimationFrame(() => requestAnimationFrame(() => needle.classList.remove('start'))); }
  }

  /* ---------- Peso ---------- */
  function sparkSVG() {
    const from = Steps.addDays(todayISO(), -30), pts = entries.filter(e => e.date >= from);
    if (pts.length < 2) return '';
    const t = d => new Date(`${d}T12:00:00`).getTime(), x0 = t(pts[0].date), x1 = t(pts[pts.length - 1].date);
    const kgs = pts.map(p => p.kg), lo = Math.min(...kgs), hi = Math.max(...kgs), span = hi - lo || 1;
    const xy = pts.map(p => [((t(p.date) - x0) / (x1 - x0 || 1)) * 300, 8 + (1 - (p.kg - lo) / span) * 44]);
    const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
    return `<svg class="spark" viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="spark-grad" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
      <path d="${line}L300 60L0 60Z" fill="url(#spark-grad)"/><path d="${line}" class="spark-line"/></svg>`;
  }
  function weightHTML() {
    const n = entries.length, last = entries[n - 1], lastT = D.trend[n - 1];
    let k = -1;
    for (let i = n - 1; i >= 0; i--) if (D.idx[i] <= D.idx[n - 1] - 30) { k = i; break; }
    const d30 = k >= 0 ? lastT - D.trend[k] : null;
    return `<button class="card home-card" data-goto="peso">
      <div class="hc-head"><span class="label">Peso · ${last.date === todayISO() ? 'hoy' : fmtD(F.dayMon, last.date)}</span>${chevIcon}</div>
      <div class="hc-row"><div><div class="quick-val">${fmtKg(last.kg)} <small>kg</small></div><small class="sub">Media 7 días: ${fmt1(lastT)} kg</small></div>
      ${d30 != null ? `<div class="hc-delta"><b class="${tone(d30)}">${fmtSigned(d30)}</b><small>30 días</small></div>` : ''}</div>
      ${sparkSVG()}</button>`;
  }

  /* ---------- Entreno ---------- */
  function weekDotsHTML() {
    const ws = weekStartMs(Date.now()), days = new Set(G.workouts.filter(w => w.start >= ws).map(w => localISO(w.start)));
    const today = todayISO();
    return `<div class="week-dots">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l, i) => {
      const date = localISO(ws + i * 86400000 + 3600000 * 12);
      return `<span class="wd${days.has(date) ? ' on' : ''}${date === today ? ' today' : ''}"><i>${days.has(date) ? '✓' : ''}</i>${l}</span>`;
    }).join('')}</div>`;
  }
  function gymHTML() {
    const ws = weekStartMs(Date.now()), week = G.workouts.filter(w => w.start >= ws), w = G.workouts[0];
    return `<div class="card home-card">
      <div class="hc-head"><span class="label">Entreno · esta semana</span><b>${week.length} ${week.length === 1 ? 'entreno' : 'entrenos'}</b></div>
      ${weekDotsHTML()}
      <button class="hc-last" data-quick-w="${w.id}"><span><small class="label">Último</small><b>${esc(w.title)}</b><small class="sub">${fmtWDate(w.start)} · ${fmtDur(w.end - w.start)}</small></span>${chevIcon}</button></div>`;
  }

  function render() {
    const sub = $('#ba-weight-sub');
    if (sub) {
      const last = entries[entries.length - 1];
      sub.textContent = last ? `Último: ${fmtKg(last.kg)} kg · ${last.date === todayISO() ? 'hoy' : fmtD(F.dayMon, last.date)}` : 'Apunta tu peso de hoy';
    }
    const hello = $('#home-hello');
    if (hello) hello.innerHTML = helloHTML();
    renderSteps();
    const box = $('#home-quick');
    if (!box) return;
    let html = !entries.length && !G.workouts.length ? '<div class="card welcome"><div class="welcome-icon">👋</div><h2>Te damos la bienvenida</h2><p>Anota tu peso o empieza tu primer entreno. Tu progreso aparecerá aquí.</p></div>' : '';
    if (window.WeighNudge?.show(S.reminder, entries.length ? entries[entries.length - 1].date : null, todayISO(), new Date())) {
      html += '<div class="card home-nudge"><span>⚖️ Hoy aún no te has pesado</span><button class="btn btn-small btn-primary" data-action="add-weight">Añadir</button></div>';
    }
    html += window.HevyTextUI?.homeHTML() ?? '';   // v3.15.0 · entrenos de Hevy que esperan sus series
    html += window.BackupNudgeUI?.html() ?? '';   // C80 · aviso de copia de seguridad
    html += window.WeekSummaryUI ? WeekSummaryUI.html() : '';
    if (entries.length) html += weightHTML();
    if (G.workouts.length) html += gymHTML();
    box.innerHTML = html;
  }

  document.addEventListener('click', e => {
    const w = e.target.closest('#home-quick [data-quick-w]');
    if (w) return openWorkoutDetail(w.dataset.quickW);
    if (e.target.closest('[data-home-steps]')) return window.StepsPage?.open();
  });

  return { render, renderSteps, gaugeSVG, body };
})();

// gym.js llama a renderInicio() al pintar todo.
function renderInicio() { Home.render(); }
