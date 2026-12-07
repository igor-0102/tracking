/* Tracking · interfaz del calendario mensual y anual de entrenos.
   v3.7.0: cada día entrenado es un círculo con el color de su grupo muscular principal (workout-muscle.js) y leyenda. */
(function (root, factory) {
  const api = factory();
  root.GymCalendar = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const weekdays = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  let calMonth = null, yearCursor = null, view = 'month';
  const isoDates = () => G.workouts.map(w => localISO(w.start));
  const workoutsByDay = () => {
    const map = new Map();
    for (const workout of G.workouts) {
      const iso = localISO(workout.start);
      if (!map.has(iso)) map.set(iso, []);
      map.get(iso).push(workout);
    }
    return map;
  };
  // Grupo principal de cada día y su color (los de la ficha del ejercicio, ExerciseTabs.COLORS).
  const COLORS = () => window.ExerciseTabs?.COLORS || {};
  const colorOf = m => COLORS()[m] || COLORS().Otro || '#8b93a7';
  const muscleOf = id => { const ex = exById.get(id); return ex ? (window.ExerciseMuscleGuess ? ExerciseMuscleGuess.label(ex) : ex.muscle) : 'Otro'; };
  const dayInfo = () => WorkoutMuscle.byDay(G.workouts, muscleOf, localISO);
  function legendHTML(info, prefix) {
    const items = WorkoutMuscle.legend(info, prefix);
    if (!items.length) return '';
    return `<div class="cal-legend">${items.map(i => `<span><i style="--mc:${colorOf(i.muscle)}"></i>${esc(i.muscle)}</span>`).join('')}</div>`;
  }
  function initState() {
    const now = new Date();
    if (!calMonth) calMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    if (yearCursor == null) yearCursor = calMonth.getFullYear();
  }
  function monthLabel(month) {
    return cap(new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(new Date(2020, month, 1)).replace('.', ''));
  }
  function monthCells(year, month, info) {
    const offset = (new Date(year, month, 1).getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate(), today = localISO(Date.now());
    let html = '<span></span>'.repeat(offset);
    for (let day = 1; day <= count; day++) {
      const iso = `${year}-${pad2(month + 1)}-${pad2(day)}`, d = info.get(iso);
      const label = d ? `${day}: ${d.muscles.slice(0, 3).join(', ')}${d.count > 1 ? ` (${d.count} entrenos)` : ''}` : `${day}: sin entreno`;
      html += `<button class="cal-d cal-dot${d ? ' on' : ''}${iso === today ? ' today' : ''}" ${d ? `data-cal="${iso}" style="--mc:${colorOf(d.muscle)}"` : 'disabled'} aria-label="${esc(label)}"><b>${day}</b>${d && d.count > 1 ? `<small>×${d.count}</small>` : ''}</button>`;
    }
    return html;
  }
  function monthHTML() {
    const year = calMonth.getFullYear(), month = calMonth.getMonth();
    const prefix = `${year}-${pad2(month + 1)}`, byDay = workoutsByDay(), info = dayInfo();
    const count = [...byDay.keys()].filter(key => key.startsWith(prefix)).reduce((sum, key) => sum + byDay.get(key).length, 0);
    const weeks = G.workouts.map(w => GymCalc.weekOfDay(isoToIdx(localISO(w.start))));
    const streak = GymCalc.streakWeeks(weeks, GymCalc.weekOfDay(isoToIdx(localISO(Date.now()))));
    return `<div class="card cal-card"><div class="card-head cal-month-head">
      <button class="icon-btn icon-btn-sm" data-cal-month-nav="-1" aria-label="Mes anterior">‹</button>
      <button class="cal-month-title" data-cal-view="year" aria-label="Ver el año ${year}">${cap(fmtD(F.monYear, `${prefix}-01`)).replace(' de ', ' ')}</button>
      <button class="icon-btn icon-btn-sm" data-cal-month-nav="1" aria-label="Mes siguiente">›</button>
      <button class="icon-btn icon-btn-sm" data-cal-full aria-label="Ver el calendario por años en grande">⤢</button>
    </div><div class="cal-grid">${weekdays.map(day => `<span class="cal-h">${day}</span>`).join('')}${monthCells(year, month, info)}</div>
    ${legendHTML(info, prefix)}<p class="fine center">${count} ${count === 1 ? 'entreno' : 'entrenos'} este mes · Racha: <b>${streak}</b> ${streak === 1 ? 'semana' : 'semanas'} seguidas</p>
    ${count ? `<button class="btn btn-small btn-ghost btn-block" data-gym-month="${prefix}">📊 Resumen de ${fmtD(F.monYear, `${prefix}-01`).split(' ')[0]}</button>` : ''}</div>`;
  }
  function yearMonths(year, big) {
    const dates = isoDates(), today = localISO(Date.now()), info = dayInfo();
    return Array.from({ length: 12 }, (_, month) => {
      const data = GymCalendarCalc.monthView(year, month, dates, today);
      const blank = '<span class="cal-year-day"></span>'.repeat(data.offset);
      const days = Array.from({ length: data.dayCount }, (v, i) => {
        const n = i + 1, active = data.markedDays.has(n), isToday = data.todayDay === n;
        const d = active ? info.get(`${year}-${pad2(month + 1)}-${pad2(n)}`) : null;
        return `<span class="cal-year-day cal-dot${active ? ' on' : ''}${isToday ? ' today' : ''}"${d ? ` style="--mc:${colorOf(d.muscle)}"` : ''}>${n}</span>`;
      }).join('');
      const headings = weekdays.map(day => `<span class="cal-year-day cal-year-weekday">${day}</span>`).join('');
      return `<button class="cal-year-month" data-cal-month="${month}" aria-label="Ver ${monthLabel(month)} de ${year}"><span class="cal-year-month-title">${monthLabel(month)}</span><span class="cal-year-month-grid">${headings}${blank}${days}</span></button>`;
    }).join('');
  }
  function yearPosition(years) { return Math.max(0, years.indexOf(yearCursor)); }
  function nearestYear(years, desired) {
    return years.reduce((near, year) => Math.abs(year - desired) < Math.abs(near - desired) ? year : near, years[0]);
  }
  function yearHTML(big = false) {
    const years = GymCalendarCalc.yearsWithWorkouts(isoDates(), new Date().getFullYear());
    if (!years.includes(yearCursor)) yearCursor = nearestYear(years, calMonth.getFullYear());
    const pos = yearPosition(years), summary = GymCalendarCalc.yearSummary(isoDates(), yearCursor);
    const label = `${summary.workouts} ${summary.workouts === 1 ? 'entreno' : 'entrenos'} · ${summary.days} ${summary.days === 1 ? 'día entrenado' : 'días entrenados'} · ${summary.weeks} ${summary.weeks === 1 ? 'semana con entreno' : 'semanas con entreno'} · Mejor racha: ${summary.bestStreak} ${summary.bestStreak === 1 ? 'semana' : 'semanas'}`;
    return `<div class="card cal-year-card${big ? ' cal-year-big' : ''}"><div class="cal-year-head">
      <button class="icon-btn icon-btn-sm" data-cal-year-nav="-1" aria-label="Año anterior" ${pos === 0 ? 'disabled' : ''}>‹</button>
      <h2>${yearCursor}</h2>
      <button class="icon-btn icon-btn-sm" data-cal-year-nav="1" aria-label="Año siguiente" ${pos === years.length - 1 ? 'disabled' : ''}>›</button>
      ${big ? '' : '<button class="icon-btn icon-btn-sm" data-cal-full aria-label="Ver calendario en grande">⤢</button>'}
    </div><div class="cal-year-grid">${yearMonths(yearCursor, big)}</div>${legendHTML(dayInfo(), `${yearCursor}-`)}<p class="fine center cal-year-stats">${label}</p></div>`;
  }
  function renderHTML() {
    if (!G.workouts.length) return '';
    initState();
    return view === 'year' ? yearHTML() : monthHTML();
  }
  function moveYear(amount) {
    const years = GymCalendarCalc.yearsWithWorkouts(isoDates(), new Date().getFullYear());
    const target = Math.max(0, Math.min(years.length - 1, yearPosition(years) + amount));
    yearCursor = years[target];
  }
  function openFullscreen() {
    initState();
    yearCursor = calMonth.getFullYear();
    const page = openPage('fs-page');
    const draw = () => {
      page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-cal-close aria-label="Cerrar">${backIcon}</button><div class="page-bar-title"><b>Calendario de entrenos</b><small>Elige un mes para ver sus días</small></div></div><div class="page-body cal-year-page">${yearHTML(true)}</div>`;
    };
    draw();
    page.el.addEventListener('click', event => {
      if (handleClick(event, true) && !event.target.closest('[data-cal-close], [data-cal-month]')) draw();
    });
  }
  function handleClick(event, fullscreen = false) {
    const target = event.target.closest('[data-cal-month-nav], [data-cal-view], [data-cal-full], [data-cal-year-nav], [data-cal-month], [data-cal-close]');
    if (!target) return false;
    if (target.hasAttribute('data-cal-close')) { if (fullscreen) popLayer(); return true; }
    if (target.hasAttribute('data-cal-full')) { openFullscreen(); return true; }
    if (target.hasAttribute('data-cal-view')) { view = 'year'; yearCursor = calMonth.getFullYear(); renderGymHistory(); return true; }
    if (target.hasAttribute('data-cal-month-nav')) {
      calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + Number(target.dataset.calMonthNav), 1);
      yearCursor = calMonth.getFullYear();
      renderGymHistory();
      return true;
    }
    if (target.hasAttribute('data-cal-year-nav')) {
      moveYear(Number(target.dataset.calYearNav));
      if (fullscreen) return true;
      renderGymHistory();
      return true;
    }
    if (target.hasAttribute('data-cal-month')) {
      calMonth = new Date(yearCursor, Number(target.dataset.calMonth), 1);
      view = 'month';
      if (fullscreen) popLayer();
      renderGymHistory();
      return true;
    }
    return false;
  }

  return { renderHTML, handleClick, workoutsByDay };
});
