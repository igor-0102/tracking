/* Tracking · C39 · página «Calendario de pasos»: vista por meses y por años, cada día coloreado según el % del objetivo.
   Los cálculos están en steps-calendar.js. Se abre desde la página de pasos. */
'use strict';

window.StepsCalendarUI = (() => {
  const WD = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const nf = n => Steps.fmt(n);
  const goal = () => Steps.goalOf(S.stepsGoal);
  const monName = m => cap(new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(new Date(2020, m, 1)).replace('.', ''));
  let view = 'month', cur = null, picked = null;

  function legendHTML() {
    return `<div class="stc-legend">${StepsCalendar.TONES.slice(1).map((t, i) => `<span><i class="stc-t${i + 1}" aria-hidden="true">${i === 3 ? '✓' : ''}</i>${t}</span>`).join('')}</div>`;
  }
  function sumLine(s, what) {
    return s.days ? `${s.days} ${s.days === 1 ? 'día' : 'días'} con pasos ${what} · objetivo cumplido ${s.goalDays} · media ${nf(s.avg)}` : `Sin pasos ${what}`;
  }
  function pickedHTML() {
    if (!picked) return '<p class="fine center">Toca un día para ver sus pasos.</p>';
    const n = (S.stepsLog || {})[picked] || 0, wk = Steps.walk(n, Home.body());
    return `<p class="stc-picked"><b>${esc(cap(fmtD(F.dayMonYear, picked)))}</b>${n ? `${nf(n)} pasos · ${Math.round((n / goal()) * 100)} % · ≈ ${Steps.fmtKm(wk.km)} km` : 'Sin datos'}</p>
      <button class="btn btn-small stc-hours" data-stc-hours="${picked}">Ver por horas</button>`;
  }
  // v3.9.0 · No se puede pasar del mes actual (los meses futuros siempre están vacíos).
  const isNow = (y, m) => { const n = new Date(); return y * 12 + m >= n.getFullYear() * 12 + n.getMonth(); };
  // C65 · Meses que aún no han llegado: en la vista «Año» salen atenuados y no se pueden tocar.
  const isFuture = (y, m) => { const n = new Date(); return y * 12 + m > n.getFullYear() * 12 + n.getMonth(); };
  function monthHTML() {
    const y = cur.getFullYear(), m = cur.getMonth(), d = StepsCalendar.month(S.stepsLog, y, m, goal(), todayISO());
    const cells = '<span></span>'.repeat(d.offset) + d.days.map(x => `<button class="cal-d stc-t${x.tone}${x.today ? ' today' : ''}${x.date === picked ? ' picked' : ''}" data-stc-day="${x.date}" aria-label="${x.day}: ${x.count ? `${nf(x.count)} pasos, ${StepsCalendar.TONES[x.tone].toLowerCase()}` : 'sin datos'}"><b>${x.day}${x.tone === 4 ? '<i class="stc-ok" aria-hidden="true">✓</i>' : ''}</b>${x.count ? `<small>${x.count >= 1000 ? `${Math.round(x.count / 1000)}k` : x.count}</small>` : ''}</button>`).join('');
    return `<div class="card cal-card"><div class="card-head cal-month-head">
      <button class="icon-btn icon-btn-sm" data-stc-nav="-1" aria-label="Mes anterior">‹</button>
      <button class="cal-month-title" data-stc-view="year" aria-label="Ver el año ${y}">${cap(fmtD(F.monYear, `${y}-${pad2(m + 1)}-01`)).replace(' de ', ' ')}</button>
      <button class="icon-btn icon-btn-sm" data-stc-nav="1" aria-label="Mes siguiente" ${isNow(y, m) ? 'disabled' : ''}>›</button></div>
      <div class="cal-grid">${WD.map(w => `<span class="cal-h">${w}</span>`).join('')}${cells}</div>
      ${pickedHTML()}<p class="fine center">${sumLine(d.sum, 'este mes')}</p></div>`;
  }
  function yearHTML() {
    const y = cur.getFullYear(), ys = StepsCalendar.years(S.stepsLog, new Date().getFullYear()), info = StepsCalendar.year(S.stepsLog, y, goal());
    const months = Array.from({ length: 12 }, (_, m) => {
      const d = StepsCalendar.month(S.stepsLog, y, m, goal(), todayISO());
      const days = '<span class="cal-year-day"></span>'.repeat(d.offset) + d.days.map(x => `<span class="cal-year-day stc-t${x.tone}${x.today ? ' today' : ''}">${x.day}</span>`).join('');
      const off = isFuture(y, m) ? ' disabled aria-disabled="true"' : '';
      return `<button class="cal-year-month" data-stc-month="${m}" aria-label="Ver ${monName(m)} de ${y}${off ? ' (aún no ha llegado)' : ''}"${off}><span class="cal-year-month-title">${monName(m)}</span><span class="cal-year-month-grid">${days}</span></button>`;
    }).join('');
    return `<div class="card cal-year-card"><div class="cal-year-head">
      <button class="icon-btn icon-btn-sm" data-stc-year="-1" aria-label="Año anterior" ${ys[0] >= y ? 'disabled' : ''}>‹</button><h2>${y}</h2>
      <button class="icon-btn icon-btn-sm" data-stc-year="1" aria-label="Año siguiente" ${ys[ys.length - 1] <= y ? 'disabled' : ''}>›</button></div>
      <div class="cal-year-grid">${months}</div><p class="fine center cal-year-stats">${sumLine(info.sum, `en ${y}`)} · ${nf(info.sum.total)} pasos en total</p></div>`;
  }

  function handle(e) {
    const t = e.target.closest('[data-stc-nav],[data-stc-view],[data-stc-year],[data-stc-month],[data-stc-day],[data-stc-mode]');
    if (!t) return false;
    const ds = t.dataset;
    if (ds.stcNav) { if (Number(ds.stcNav) > 0 && isNow(cur.getFullYear(), cur.getMonth())) return false; cur = new Date(cur.getFullYear(), cur.getMonth() + Number(ds.stcNav), 1); }
    else if (ds.stcView || ds.stcMode) view = ds.stcView || ds.stcMode;
    else if (ds.stcYear) cur = new Date(cur.getFullYear() + Number(ds.stcYear), cur.getMonth(), 1);
    else if (ds.stcMonth && isFuture(cur.getFullYear(), Number(ds.stcMonth))) return false;
    else if (ds.stcMonth) { cur = new Date(cur.getFullYear(), Number(ds.stcMonth), 1); view = 'month'; }
    else if (ds.stcDay) picked = picked === ds.stcDay ? null : ds.stcDay;
    return true;
  }

  function open() {
    const now = new Date();
    cur = new Date(now.getFullYear(), now.getMonth(), 1); view = 'month'; picked = null;
    const page = openPage();
    const paint = () => {
      page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-stc-close aria-label="Volver">${backIcon}</button>
        <div class="page-bar-title"><b>Calendario de pasos</b><small>Objetivo: ${nf(goal())} al día</small></div><span></span></div>
        <div class="page-body"><div class="seg seg-small stc-mode"><button data-stc-mode="month" class="${view === 'month' ? 'on' : ''}">Mes</button><button data-stc-mode="year" class="${view === 'year' ? 'on' : ''}">Año</button></div>
        ${view === 'year' ? yearHTML() : monthHTML()}${legendHTML()}</div>`;
    };
    paint();
    page.el.addEventListener('click', e => {
      if (e.target.closest('[data-stc-close]')) return popLayer();
      const h = e.target.closest('[data-stc-hours]');
      if (h) { StepsPage.openDay(h.dataset.stcHours); return popLayer(); }
      if (handle(e)) paint();
    });
  }

  return { open };
})();
