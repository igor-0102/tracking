/* Tracking · pestaña Inicio (v3.6.0). Desde la v3.17.0, de arriba abajo: tu peso con «Añadir peso», un solo aviso
   (los demás, al tocar «N avisos más»), el velocímetro de pasos y el entreno de la semana, con tus músculos (v3.19.0).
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
    return `<p class="home-hello">${hi} · ${esc(day)}</p>`;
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
      ${v.count ? `<small class="gauge-walk">≈ ${Steps.fmtKm(wk.km)} km andados</small>` : ''}<small class="gauge-walk gauge-pace" id="home-pace"></small></button>`;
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
  function change30() {
    const n = entries.length;
    for (let i = n - 1; i >= 0; i--) if (D.idx[i] <= D.idx[n - 1] - 30) return D.trend[n - 1] - D.trend[i];
    return null;
  }
  function weightHTML() {
    const n = entries.length, last = entries[n - 1], today = todayISO();
    if (!last) return `<div class="card home-card"><span class="label">Peso</span><p class="home-empty">Apunta tu peso y aquí verás cómo cambia.</p>
      <button class="btn btn-primary btn-block" data-action="add-weight">＋ Añadir peso</button></div>`;
    const d30 = change30(), late = window.WeighNudge?.show(S.reminder, last.date, today, new Date());
    return `<div class="card home-card"><button class="hc-open" data-goto="peso">
      <div class="hc-head"><span class="label">Peso · ${last.date === today ? 'hoy' : fmtD(F.dayMon, last.date)}</span>${chevIcon}</div>
      <div class="hc-row"><div><div class="hc-kg">${fmtKg(last.kg)} <small>kg</small></div><small class="sub">Media 7 días: ${fmt1(D.trend[n - 1])} kg</small></div>
      ${d30 != null ? `<div class="hc-delta"><b class="${tone(d30)}">${fmtSigned(d30)}</b><small>30 días</small></div>` : ''}</div>
      ${sparkSVG()}</button>
      ${late ? '<p class="hc-late">Hoy aún no te has pesado</p>' : ''}
      ${last.date === today ? '<button class="btn btn-secondary btn-block" data-home-edit>Cambiar el de hoy</button>' : '<button class="btn btn-primary btn-block" data-action="add-weight">＋ Añadir peso</button>'}</div>`;
  }

  /* ---------- Entreno ---------- */
  // La semana; un día con ✓ abre lo que hiciste ese día.
  function weekDotsHTML(week, ws) {
    const days = new Set(week.map(w => localISO(w.start))), today = todayISO();
    return `<div class="week-dots">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((l, i) => {
      const date = localISO(ws + i * 86400000 + 3600000 * 12), cls = `wd${date === today ? ' today' : ''}`;
      return days.has(date) ? `<button class="${cls} on" data-home-day="${date}" aria-label="Ver el entreno del ${esc(fmtD(F.longDate, date))}"><i>✓</i>${l}</button>` : `<span class="${cls}"><i></i>${l}</span>`;
    }).join('')}</div>`;
  }
  // «Empezar Tirón» (la rutina que hace más que no haces) y, al lado, las demás.
  function startHTML() {
    const next = !G.active && RoutineHistory.next(G.routines, G.workouts);
    if (!next) return `<button class="btn btn-gym btn-block" data-action="start-workout">${G.active ? 'Seguir con el entreno' : 'Empezar entreno'}</button>`;
    return `<div class="start-row"><button class="btn btn-gym" data-home-start="${esc(next.id)}">Empezar ${esc(next.name)}</button><button class="btn btn-ghost" data-action="start-workout">Otro</button></div>`;
  }
  function gymHTML() {
    const ws = weekStartMs(Date.now()), week = G.workouts.filter(w => w.start >= ws);
    return `<div class="card home-card">
      <div class="hc-head"><span class="label">Entreno · esta semana</span><b>${week.length} ${week.length === 1 ? 'entreno' : 'entrenos'}</b></div>
      ${weekDotsHTML(week, ws)}${MusclesUI.homeRow()}${startHTML()}</div>`;
  }
  // La llama gym.js al empezar, acabar o esconder un entreno.
  function renderGym() {
    const el = document.getElementById('home-quick');
    if (el) el.innerHTML = gymHTML();
  }

  /* ---------- Avisos: uno a la vez; los demás salen al tocar «N avisos más» ---------- */
  let allNotices = false;
  function notices() {
    const list = [window.HevyTextUI?.homeHTML(), window.WorkoutRoutineUI?.homeHTML(), window.YearReviewUI?.homeHTML(), window.BackupNudgeUI?.html(), window.WeekSummaryUI?.html()].filter(Boolean);
    const apk = window.ApkNotice?.current();
    if (apk) list[apk.required ? 'unshift' : 'push'](apk.html);
    return list;
  }
  function renderNotices() {
    const el = document.getElementById('home-notices');
    if (!el) return;
    const list = notices(), more = list.length - 1;
    const label = allNotices ? 'Ver menos avisos' : more === 1 ? '1 aviso más' : `${more} avisos más`;
    el.innerHTML = (allNotices ? list : list.slice(0, 1)).join('') + (more > 0 ? `<button class="btn btn-ghost btn-block" data-home-notices aria-expanded="${allNotices}">${label}</button>` : '');
  }

  function render() {
    const hello = document.getElementById('home-hello'), weight = document.getElementById('home-weight');
    if (hello) hello.innerHTML = helloHTML();
    if (weight) weight.innerHTML = weightHTML();
    renderNotices();
    renderSteps();
    renderGym();
  }

  document.addEventListener('click', e => {
    const day = e.target.closest('[data-home-day]'), start = e.target.closest('[data-home-start]');
    if (day) return WorkoutPage.openDay(day.dataset.homeDay);
    if (start) return startWorkout({ routine: G.routines.find(r => r.id === start.dataset.homeStart) });
    if (e.target.closest('[data-home-steps]')) return window.StepsPage?.open();
    if (e.target.closest('[data-home-edit]')) return openEdit(todayISO());
    if (e.target.closest('[data-home-notices]')) { allNotices = !allNotices; renderNotices(); }
  });

  return { render, renderSteps, renderGym, renderNotices, gaugeSVG, body };
})();

// gym.js llama a renderInicio() al pintar todo.
function renderInicio() { Home.render(); }
