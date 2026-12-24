/* Tracking · pestaña Peso → Fotos: calendario con miniaturas (mes, año y en grande) (C18b).
   Reutiliza GymCalendarCalc (C17) para los días de cada mes y los años con datos. */
'use strict';

window.PhotosCalendar = (() => {
  const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const THUMB = 160;
  let all = [], urls = [], month = null, year = null, view = 'month';
  const box = () => $('#photos-calendar');

  // Miniatura cuadrada recortada del centro (JPEG ~160 px).
  async function makeThumb(blob) {
    const image = await createImageBitmap(blob);
    try {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = THUMB;
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, THUMB, THUMB);
      return await new Promise((ok, ko) => canvas.toBlob(b => (b ? ok(b) : ko(new Error('Sin miniatura'))), 'image/jpeg', 0.8));
    } finally { image.close(); }
  }
  // Fotos guardadas antes de esta versión: se les crea la miniatura una vez (sin tocar la foto).
  async function migrateThumbs(list) {
    let changed = false;
    for (const photo of list.filter(p => !p.thumb && p.blob)) {
      try { photo.thumb = await makeThumb(photo.blob); await PhotosStore.put(photo); changed = true; }
      catch (error) { console.warn('No se pudo crear la miniatura:', error); }
    }
    return changed;
  }
  const urlFor = photo => {
    const url = URL.createObjectURL(photo.thumb || photo.blob);
    urls.push(url);
    return url;
  };
  const freeUrls = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };

  function dayCell(iso, day, covers, small) {
    const c = covers.get(iso), today = iso === todayISO() ? ' today' : '';
    if (!c) return `<span class="${small ? 'cal-year-day' : 'cal-d ph-d'}${today}">${day}</span>`;
    if (small) return `<span class="cal-year-day on${today}">${day}</span>`;
    return `<button class="cal-d ph-d has${today}" data-ph-day="${iso}" aria-label="Fotos del ${fmtD(F.dayMonYear, iso)}">
      <img src="${urlFor(c.photo)}" alt="" loading="lazy"><b>${day}</b>${c.count > 1 ? `<i>${c.count}</i>` : ''}</button>`;
  }
  function monthHTML(covers) {
    const y = month.getFullYear(), m = month.getMonth(), prefix = `${y}-${pad2(m + 1)}`;
    const data = GymCalendarCalc.monthView(y, m, [], todayISO()), n = Photos.countIn(all, prefix);
    let cells = '<span></span>'.repeat(data.offset);
    for (let d = 1; d <= data.dayCount; d++) cells += dayCell(`${prefix}-${pad2(d)}`, d, covers, false);
    return `<div class="card-head cal-month-head">
      <button class="icon-btn icon-btn-sm" data-ph-month="-1" aria-label="Mes anterior">‹</button>
      <button class="cal-month-title" data-ph-view="year" aria-label="Ver el año ${y}">${cap(fmtD(F.monYear, `${prefix}-01`)).replace(' de ', ' ')}</button>
      <button class="icon-btn icon-btn-sm" data-ph-month="1" aria-label="Mes siguiente">›</button>
      <button class="icon-btn icon-btn-sm" data-ph-full aria-label="Ver el calendario de fotos en grande">⤢</button>
    </div><div class="cal-grid">${WEEKDAYS.map(d => `<span class="cal-h">${d}</span>`).join('')}${cells}</div>
    <p class="fine center">${n.photos ? `${n.photos} ${n.photos === 1 ? 'foto' : 'fotos'} en ${n.days} ${n.days === 1 ? 'día' : 'días'} este mes` : 'Sin fotos este mes'}</p>`;
  }
  function yearHTML(covers, big) {
    const years = GymCalendarCalc.yearsWithWorkouts(all.map(p => p.date), new Date().getFullYear());
    if (!years.includes(year)) year = years[years.length - 1];
    const pos = years.indexOf(year), n = Photos.countIn(all, year);
    const months = Array.from({ length: 12 }, (_, m) => {
      const data = GymCalendarCalc.monthView(year, m, [], todayISO());
      let cells = WEEKDAYS.map(d => `<span class="cal-year-day cal-year-weekday">${d}</span>`).join('') + '<span class="cal-year-day"></span>'.repeat(data.offset);
      for (let d = 1; d <= data.dayCount; d++) cells += dayCell(`${year}-${pad2(m + 1)}-${pad2(d)}`, d, covers, true);
      const name = cap(new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(new Date(2020, m, 1)).replace('.', ''));
      return `<button class="cal-year-month" data-ph-goto="${m}" aria-label="Ver ${name} de ${year}"><span class="cal-year-month-title">${name}</span><span class="cal-year-month-grid">${cells}</span></button>`;
    }).join('');
    return `<div class="cal-year-head">
      <button class="icon-btn icon-btn-sm" data-ph-year="-1" aria-label="Año anterior" ${pos <= 0 ? 'disabled' : ''}>‹</button>
      <h2>${year}</h2>
      <button class="icon-btn icon-btn-sm" data-ph-year="1" aria-label="Año siguiente" ${pos >= years.length - 1 ? 'disabled' : ''}>›</button>
      ${big ? '' : '<button class="icon-btn icon-btn-sm" data-ph-full aria-label="Ver el calendario de fotos en grande">⤢</button>'}
    </div><div class="cal-year-grid">${months}</div>
    <p class="fine center cal-year-stats">${n.photos} ${n.photos === 1 ? 'foto' : 'fotos'} · ${n.days} ${n.days === 1 ? 'día' : 'días'} con fotos</p>`;
  }

  function paint() {
    const el = box();
    if (!el) return;
    freeUrls();
    if (!month) { const now = new Date(); month = new Date(now.getFullYear(), now.getMonth(), 1); year = now.getFullYear(); }
    const covers = Photos.coverByDate(all);
    el.innerHTML = view === 'year' ? yearHTML(covers, false) : monthHTML(covers);
  }
  async function render(list) {
    all = list;
    paint();
    if (await migrateThumbs(list)) paint();
  }

  function openBig() {
    const page = openPage('fs-page');
    const draw = () => {
      page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-ph-close aria-label="Cerrar">${backIcon}</button><div class="page-bar-title"><b>Calendario de fotos</b><small>Elige un mes para ver sus fotos</small></div><span></span></div>
        <div class="page-body cal-year-page"><div class="card cal-year-card cal-year-big">${yearHTML(Photos.coverByDate(all), true)}</div></div>`;
    };
    draw();
    page.el.addEventListener('click', e => {
      if (e.target.closest('[data-ph-close]')) return popLayer();
      const nav = e.target.closest('[data-ph-year]');
      if (nav) { moveYear(+nav.dataset.phYear); return draw(); }
      const go = e.target.closest('[data-ph-goto]');
      if (go) { month = new Date(year, +go.dataset.phGoto, 1); view = 'month'; popLayer(); paint(); }
    });
  }
  function moveYear(step) {
    const years = GymCalendarCalc.yearsWithWorkouts(all.map(p => p.date), new Date().getFullYear());
    year = years[Math.max(0, Math.min(years.length - 1, years.indexOf(year) + step))];
  }
  function openDay(iso) {
    const list = Photos.groupByDate(all).find(g => g.date === iso);
    if (!list) return;
    if (list.photos.length === 1) return window.PhotosUI.open(list.photos[0]);
    actionSheet(cap(fmtD(F.wdDayMon, iso)), list.photos.map(p => ({ label: window.PhotosUI.postureName(p.posture), value: p.id })))
      .then(id => { const p = list.photos.find(x => x.id === id); if (p) window.PhotosUI.open(p); });
  }

  function onClick(e) {
    const t = e.target.closest('[data-ph-month],[data-ph-view],[data-ph-year],[data-ph-goto],[data-ph-full],[data-ph-day]');
    if (!t) return;
    const d = t.dataset;
    if (d.phMonth) { month = new Date(month.getFullYear(), month.getMonth() + +d.phMonth, 1); year = month.getFullYear(); }
    else if (d.phView) { view = 'year'; year = month.getFullYear(); }
    else if (d.phYear) moveYear(+d.phYear);
    else if (d.phGoto != null) { month = new Date(year, +d.phGoto, 1); view = 'month'; }
    else if (t.hasAttribute('data-ph-full')) return openBig();
    else if (d.phDay) return openDay(d.phDay);
    paint();
  }
  document.addEventListener('click', e => { if (e.target.closest('#photos-calendar')) onClick(e); });

  return { render, makeThumb, freeUrls };
})();
