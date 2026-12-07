/* Tracking · v3.7.0 · tarjeta «Por horas» de la página de pasos: barras de las 24 horas de un día, hora punta,
   horas activas y de qué app vienen los pasos (Samsung Health con el reloj, Google Fit…). Los datos los lee
   HealthUI.hours (Health Connect, APK 3.7.0); los cálculos están en steps-hours.js. */
'use strict';

window.StepsDayUI = (() => {
  const nf = n => Steps.fmt(n);
  const hh = h => `${pad2(h)}:00`;

  function barsSVG(s, now) {
    const W = 320, H = 110, base = H - 16, max = Math.max(500, ...s.hours) * 1.1, bw = W / 24;
    const bars = s.hours.map((n, h) => {
      const height = n ? Math.max(2, (n / max) * (base - 6)) : 0, future = now != null && h > now;
      return `<rect x="${(h * bw + bw * 0.15).toFixed(1)}" y="${(base - height).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${height.toFixed(1)}" rx="2" class="st-bar${h === s.peak ? ' done' : ''}${future ? ' future' : ''}"><title>${hh(h)}: ${nf(n)} pasos</title></rect>`;
    }).join('');
    const labels = [0, 6, 12, 18, 23].map(h => `<text x="${h === 23 ? W - 1 : h ? (h * bw + bw / 2).toFixed(1) : 1}" y="${H - 3}" class="st-axis${h === 23 ? ' st-end' : h ? '' : ' st-start'}">${h}h</text>`).join('');
    return `<svg class="st-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pasos por horas. ${s.hours.map((n, h) => (n ? `${h} h: ${nf(n)}` : '')).filter(Boolean).join('; ') || 'Sin pasos'}">${bars}${labels}</svg>`;
  }

  function originHTML(list) {
    const names = StepsHours.origins(list);
    if (!names.length) return '';
    return `<p class="fine st-origin">Vienen de: <b>${names.map(esc).join(', ')}</b>.${names.length > 1 ? ' Health Connect los junta sin contarlos dos veces, según el orden de prioridad de las apps.' : ''}
      <button class="link-btn" data-st-origin-help>¿Y mi reloj?</button></p>`;
  }

  function cardHTML(date, data) {
    const title = date === todayISO() ? 'Hoy por horas' : `${cap(fmtD(F.dayMon, date))} por horas`;
    if (!data) return `<div class="card"><div class="card-head"><h2>${esc(title)}</h2></div>
      <p class="fine">Para ver tus pasos hora a hora hace falta la app de Android 3.7.0 o posterior conectada a Health Connect.</p></div>`;
    const s = StepsHours.summary(data.hours), now = date === todayISO() ? new Date().getHours() : null;
    const facts = s.total ? `Hora punta: <b>${hh(s.peak)}</b> (${nf(s.peakCount)}) · ${s.active} ${s.active === 1 ? 'hora activa' : 'horas activas'} · de ${hh(s.first)} a ${hh(s.last + 1 > 23 ? 23 : s.last + 1)}` : 'Sin pasos ese día.';
    return `<div class="card"><div class="card-head"><h2>${esc(title)}</h2>${date !== todayISO() ? '<button class="link-btn" data-st-day="today">Hoy</button>' : ''}</div>
      ${barsSVG(s, now)}<p class="fine">${facts}</p><p class="fine">Hora activa: 250 pasos o más en esa hora. Toca una barra de «Pasos por día» para ver otro día.</p>${originHTML(data.origins)}</div>`;
  }

  /* Pinta la tarjeta en `el` («Cargando…» solo si está vacía; si no, deja la de antes hasta que lleguen los datos,
     para que la página no dé un salto al cambiar de día). */
  async function render(el, date) {
    if (!el) return;
    if (!el.innerHTML.trim()) el.innerHTML = `<div class="card"><p class="fine">Cargando los pasos por horas…</p></div>`;
    const data = window.HealthUI ? await HealthUI.hours(date) : null;
    if (el.isConnected) el.innerHTML = cardHTML(date, data);
  }

  function originHelp() {
    infoPage('¿Cuenta los pasos del reloj?', `
      <p>Sí, si tu reloj sincroniza con Samsung Health (Galaxy Watch) o con su propia app (Fitbit, Garmin, Zepp…). Esa app junta los pasos del reloj y del móvil sin contarlos dos veces y los pasa a Health Connect, que es de donde los lee Tracking.</p>
      <p><b>Para que salgan los del reloj:</b></p>
      <ol class="fine-list"><li>Samsung Health → ⋮ → Ajustes → Health Connect: activa «Pasos».</li>
      <li>Health Connect (Ajustes del móvil → Health Connect) → Datos y acceso → Actividad → Pasos → «Prioridad de las apps»: pon Samsung Health la primera.</li>
      <li>Vuelve a Tracking: en unos minutos se actualizan solos.</li></ol>
      <p class="fine">Si ves menos pasos que en el reloj, suele ser porque el reloj aún no ha sincronizado: abre Samsung Health un momento.</p>`);
  }
  // Página sencilla de texto con «Volver».
  function infoPage(title, html) {
    const page = openPage();
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-info-close aria-label="Volver">${backIcon}</button>
      <div class="page-bar-title"><b>${esc(title)}</b></div><span></span></div><div class="page-body"><div class="card info-text">${html}</div></div>`;
    page.el.addEventListener('click', e => { if (e.target.closest('[data-info-close]')) popLayer(); });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-st-origin-help]')) originHelp(); });

  return { render, cardHTML, originHelp, infoPage };
})();
