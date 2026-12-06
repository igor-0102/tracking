/* Tracking · elegir la actividad semanal (lista clásica o personalizada).
   Personalizada: días de entreno, minutos por sesión y tipo de trabajo → factor exacto (Nutri.detailedFactor). */
'use strict';

window.ActivityUI = (() => {
  const comma = n => String(n).replace('.', ',');
  const DEFAULT = { days: 3, minutes: 60, job: 'sentado' };

  // Días distintos con entreno en las últimas 4 semanas, como media por semana.
  function recentDaysPerWeek() {
    if (typeof G === 'undefined' || !G.workouts) return null;
    const from = Date.now() - 28 * 864e5;
    const days = new Set(G.workouts.filter(w => w.start >= from).map(w => localISO(w.start)));
    return days.size ? Math.min(7, Math.round(days.size / 4)) : null;
  }

  async function pick() {
    const items = Nutri.ACTIVITY.map(a => ({ label: `${a.label} · ×${comma(a.factor)}`, sub: a.desc, value: a.id, on: a.id === S.activity }));
    items.push({ label: 'Personalizada…', sub: 'Elige cuántos días entrenas, cuánto dura cada sesión y tu tipo de trabajo', value: 'detalle', on: S.activity === 'detalle' });
    const v = await actionSheet('Actividad semanal', items);
    if (v === 'detalle') return openDetail();
    if (v) { S.activity = v; saveProfile(); }
  }

  const segHTML = (key, list, cur) => `<div class="seg seg-small seg-block act-seg" data-act="${key}">${list.map(o =>
    `<button type="button" data-v="${o.v}" class="${o.v === cur ? 'on' : ''}">${o.label}</button>`).join('')}</div>`;

  function sheetHTML(d) {
    const recent = recentDaysPerWeek();
    const job = Nutri.JOBS.find(j => j.id === d.job);
    const bmr = profileCalc().bmr, f = Nutri.detailedFactor(d);
    return `<div class="grabber"></div><h2>Actividad personalizada</h2>
      <p class="label act-q">¿Cuántos días por semana entrenas?</p>
      ${segHTML('days', [0, 1, 2, 3, 4, 5, 6, 7].map(n => ({ v: n, label: n })), d.days)}
      ${recent != null && recent !== d.days ? `<p class="fine">Según tus entrenos de las últimas 4 semanas: unos ${recent} días. <button class="link" style="padding:0" type="button" data-act-recent="${recent}">Usar</button></p>` : ''}
      <p class="label act-q">¿Cuánto dura cada sesión?</p>
      ${segHTML('minutes', Nutri.SESSION_MINUTES.map(n => ({ v: n, label: `${n} min` })), d.minutes)}
      <p class="label act-q">El resto del día, tu trabajo es…</p>
      ${segHTML('job', Nutri.JOBS.map(j => ({ v: j.id, label: j.label })), d.job)}
      <p class="fine">${job.desc}.</p>
      <div class="pf-result"><div><span class="label">Factor de actividad</span><b>×${comma(f)}</b></div>
        ${bmr != null ? `<div><span class="label">Gasto total (GET)</span><b>${Nutri.fmtKcal(bmr * f)} kcal</b></div>` : ''}</div>
      <p class="fine">Es una estimación: cada hora de entreno a la semana suma un poco al gasto. Con «Dieta cumplida» la app puede calcular tu gasto real.</p>
      <button class="btn btn-primary btn-block" type="button" data-act-save>Guardar</button>`;
  }

  function openDetail() {
    const d = { ...DEFAULT, ...(S.activityDetail || {}) };
    const sheet = $('#sheet-gen');
    const paint = () => { sheet.innerHTML = sheetHTML(d); };
    paint();
    sheet.onclick = e => {
      const b = e.target.closest('[data-act] [data-v]');
      if (b) {
        const key = b.closest('[data-act]').dataset.act;
        d[key] = key === 'job' ? b.dataset.v : Number(b.dataset.v);
        return paint();
      }
      const r = e.target.closest('[data-act-recent]');
      if (r) { d.days = Number(r.dataset.actRecent); return paint(); }
      if (e.target.closest('[data-act-save]')) {
        S.activity = 'detalle'; S.activityDetail = { ...d };
        closeSheet(); saveProfile('Actividad guardada');
      }
    };
    openSheet(sheet, () => { sheet.onclick = null; });
  }

  return { pick, openDetail, recentDaysPerWeek };
})();
