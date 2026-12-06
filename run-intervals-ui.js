/* Tracking · intervalos en «Grabar actividad» (C35): elegir o crear un plan, fase actual en grande con aviso
   por voz y vibración, y tabla de ritmos por repetición en la pantalla de la actividad. Lógica en intervals.js. */
'use strict';

window.RunIntervals = (() => {
  const I = window.Intervals;
  const plans = () => [...I.TEMPLATES, ...(S.runIntervals || [])];
  const amountText = a => (a.m ? `${a.m} m` : a.sec % 60 ? `${a.sec} s` : `${a.sec / 60} min`);
  const planText = p => `${p.warmSec ? `${Math.round(p.warmSec / 60)} min suave · ` : ''}${p.reps} × ${amountText(p.work)} (descanso ${amountText(p.rest)})${p.coolSec ? ` · ${Math.round(p.coolSec / 60)} min suave` : ''}`;

  const chooserHTML = st => (st.started ? '' : `<button class="btn btn-secondary btn-block" data-rec="intervals">${st.intervals ? `Intervalos: ${esc(st.intervals.plan.name)}` : 'Intervalos: no'}</button>`);

  async function choose(st) {
    const list = plans();
    const v = await actionSheet('Entreno por intervalos', [{ label: 'Sin intervalos', value: 'none', on: !st.intervals },
      ...list.map(p => ({ label: p.name, sub: planText(p), value: p.id, on: st.intervals?.plan.id === p.id })),
      { label: '＋ Crear intervalos', value: 'new' }, ...((S.runIntervals || []).length ? [{ label: 'Borrar uno mío', value: 'del', danger: true }] : [])]);
    if (v == null) return;
    if (v === 'none') st.intervals = null;
    else if (v === 'new') { const p = await create(); if (p) st.intervals = fresh(p); }
    else if (v === 'del') await removeOwn();
    else st.intervals = fresh(list.find(p => p.id === v));
  }
  const fresh = plan => ({ plan, phases: I.phases(plan), samples: [], marks: [] });

  async function removeOwn() {
    const v = await actionSheet('Borrar intervalos', S.runIntervals.map(p => ({ label: p.name, value: p.id, danger: true })));
    if (!v) return;
    S.runIntervals = S.runIntervals.filter(p => p.id !== v); saveSettings(); toast('Intervalos borrados');
  }

  function create() {
    return new Promise(resolve => {
      const pg = openPage();
      let result = null;
      const row = (label, html) => `<label class="field"><span>${label}</span>${html}</label>`;
      const num = (id, v) => `<input class="iv-in" id="${id}" type="number" inputmode="numeric" min="0" value="${v}">`;
      const unit = id => `<select class="iv-sel" id="${id}"><option value="sec">segundos</option><option value="m">metros</option></select>`;
      pg.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-iv="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Crear intervalos</b></div><button class="btn btn-small btn-primary" data-iv="save">Guardar</button></div>
        <div class="page-body"><input class="big-name" id="iv-name" placeholder="Nombre (p. ej. 8 × 200 m)">
        <div class="card form-card">${row('Calentamiento (min)', num('iv-warm', 10))}${row('Repeticiones', num('iv-reps', 6))}
        ${row('Rápido', `<span class="iv-pair">${num('iv-work', 400)}${unit('iv-work-u')}</span>`)}${row('Suave entre medias', `<span class="iv-pair">${num('iv-rest', 90)}${unit('iv-rest-u')}</span>`)}
        ${row('Vuelta a la calma (min)', num('iv-cool', 5))}</div><p class="fine">«Rápido» es la parte intensa; «suave» es para recuperar (andando o trotando).</p></div>`;
      pg.el.querySelector('#iv-work-u').value = 'm';
      pg.onClose = () => resolve(result);
      pg.el.addEventListener('click', e => {
        const b = e.target.closest('[data-iv]');
        if (!b) return;
        if (b.dataset.iv === 'save') { result = readForm(pg.el); if (!result) return; S.runIntervals = [...(S.runIntervals || []), result]; saveSettings(); }
        popLayer();
      });
    });
  }
  function readForm(el) {
    const v = id => Math.max(0, Math.round(+el.querySelector('#' + id).value || 0)), u = id => el.querySelector('#' + id).value;
    const reps = v('iv-reps'), work = v('iv-work'), rest = v('iv-rest');
    if (!reps || !work) { toast('Pon cuántas repeticiones y cuánto dura la parte rápida'); return null; }
    const amt = (n, k) => (k === 'm' ? { m: n } : { sec: n || 1 });
    const plan = { id: uid(), warmSec: v('iv-warm') * 60, reps, work: amt(work, u('iv-work-u')), rest: amt(rest, u('iv-rest-u')), coolSec: v('iv-cool') * 60 };
    plan.name = el.querySelector('#iv-name').value.trim().slice(0, 40) || `${reps} × ${amountText(plan.work)}`;
    return plan;
  }

  function announce(p) {
    navigator.vibrate?.(p ? (p.kind === 'work' ? [300, 100, 300] : [400]) : [200, 100, 200, 100, 600]);
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(p ? `${I.title(p)}. ${amountText(p)}` : 'Intervalos terminados. Buen trabajo.');
    u.lang = 'es-ES'; speechSynthesis.speak(u);
  }
  // Se llama cada segundo con el tiempo en movimiento y la distancia: avanza de fase y avisa.
  function update(st, tSec, dM) {
    const iv = st.intervals;
    if (!iv || !st.started) return;
    if (st.running && !st.autoPaused) iv.samples.push({ t: Math.round(tSec), d: Math.round(dM) });
    const r = I.progress(iv.phases, iv.samples), lastMark = iv.marks[iv.marks.length - 1];
    const idx = r.finished ? iv.phases.length : r.index;
    if (!lastMark || lastMark.i !== idx) {
      iv.marks.push({ i: idx, at: Date.now() });
      if (lastMark || idx > 0) announce(r.phase);
    }
    iv.now = r;
  }
  function boxHTML(st) {
    const r = st.intervals?.now;
    if (!r || !st.started) return '';
    if (r.finished) return '<div class="iv-box done"><b>Intervalos terminados</b><small>Sigue grabando o termina la actividad</small></div>';
    const left = r.remaining.m != null ? `quedan ${r.remaining.m} m` : `quedan ${fmtClock(r.remaining.sec)}`;
    return `<div class="iv-box ${r.phase.kind}"><b>${I.title(r.phase)}</b><small>${left}</small></div>`;
  }
  // Lo que se guarda con la actividad.
  function forSave(st) {
    const iv = st.intervals;
    if (!iv || !iv.marks.length) return null;
    return { name: iv.plan.name, phases: iv.phases, marks: iv.marks.filter(m => m.i < iv.phases.length) };
  }

  function tableHTML(t, points) {
    const iv = t.intervals;
    if (!iv || !iv.marks?.length) return '';
    const end = points.length ? points[points.length - 1].t : iv.marks[iv.marks.length - 1].at;
    const rows = I.phaseStats(iv.phases, iv.marks, points, end, Geo.distanceMeters).filter(s => s.kind === 'work');
    if (!rows.length) return '';
    const pace = s => (s.paceSecPerKm ? RunUI.fmtPace(GymUnits.unitFor('distance') === 'mi' ? s.paceSecPerKm * 1.609344 : s.paceSecPerKm).replace(/ min.*/, '') : '—');
    return `<section class="card"><div class="card-head"><h2>Intervalos</h2><span class="sub">${esc(iv.name)}</span></div><div class="run-splits">
      <span class="label">Rep.</span><span class="label">Distancia</span><span class="label">Tiempo</span><span class="label">Ritmo</span>
      ${rows.map(s => `<span>${s.rep}</span><span>${s.m} m</span><span>${fmtClock(s.sec)}</span><span>${pace(s)}</span>`).join('')}</div></section>`;
  }

  return { chooserHTML, choose, update, boxHTML, forSave, tableHTML };
})();
