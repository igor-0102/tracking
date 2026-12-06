/* Tracking · Entreno → Rutinas → «Ver rutinas de ejemplo» (C34). Datos en routine-templates.js. */
'use strict';

window.RoutineTemplatesUI = (() => {
  const T = window.RoutineTemplates, catalog = () => window.ExerciseCatalog.exercises;
  const item = id => catalog().find(c => c.id === id);
  const regions = groups => [...new Set(groups.flatMap(m => BodyMap.regionsFor(m)))];
  const bar = title => `<div class="page-bar"><button class="icon-btn" data-tp="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>${esc(title)}</b></div><span></span></div>`;

  const buttonHTML = () => '<button class="btn btn-ghost btn-block btn-small" data-tpl="open">Ver rutinas de ejemplo</button>';

  function listHTML() {
    return `${bar('Rutinas de ejemplo')}<div class="page-body"><p class="fine">Plantillas pensadas para empezar. Elige una y se añade a tus rutinas; luego puedes cambiar lo que quieras.</p>
      ${T.TEMPLATES.map(t => `<button class="card tpl-card" data-tp="open" data-id="${t.id}"><b>${esc(t.name)}</b>
        <small class="sub">${t.days} días por semana · ${esc(t.level)} · ${t.routines.length} rutinas</small><small class="sub">${esc(t.who)}</small></button>`).join('')}
      <div style="height:40px"></div></div>`;
  }

  function mapsHTML(t) {
    const m = T.muscles(t, catalog()), primary = regions(m.primary);
    const opts = { primary, secondary: regions(m.secondary).filter(r => !primary.includes(r)) };
    const view = (side, text) => `<figure>${BodyMap.svg(side, { ...opts, label: `${text}. Músculos que trabaja: ${m.primary.join(', ')}` })}<small class="view-note">${text}</small></figure>`;
    return `<div class="card"><div class="muscle-views">${view('front', 'vista frontal')}${view('back', 'vista de espaldas')}</div>
      <small class="map-legend"><i class="map-key primary-key"></i> Principal <i class="map-key secondary-key"></i> Secundario</small></div>`;
  }

  function detailHTML(t) {
    return `${bar(t.name)}<div class="page-body"><p class="sub">${t.days} días por semana · ${esc(t.level)}</p><p>${esc(t.who)}</p>${mapsHTML(t)}
      ${t.routines.map(r => `<h3 class="section-title">${esc(r.name)}</h3><div class="card list-wrap">${r.exercises.map(([id, sets, reps, rest]) =>
        `<div class="pr-row"><span>${esc(item(id)?.name || id)}<small class="sub"> · ${esc(item(id)?.muscle || '')}</small></span><b>${sets} × ${reps}</b><small>${fmtRest(rest)}</small></div>`).join('')}</div>`).join('')}
      <button class="btn btn-primary btn-block" data-tp="add" data-id="${t.id}">Añadir a mis rutinas</button><div style="height:40px"></div></div>`;
  }

  async function addTemplate(t) {
    const ids = new Map();
    for (const r of t.routines) for (const [cid] of r.exercises) if (!ids.has(cid)) ids.set(cid, await GymExercisePicker.storeSelection('catalog:' + cid));
    const made = t.routines.map((r, i) => T.toRoutine(r, cid => ids.get(cid), uid, G.routines.length + i));
    for (const r of made) { G.routines.push(r); await DB.put('routines', r); }
    gymDerive(); gymRenderAll();
    toast(`${made.length} rutinas añadidas a «Mis rutinas»`);
  }

  function open(id) {
    const t = id && T.TEMPLATES.find(x => x.id === id);
    const pg = openPage();
    pg.el.innerHTML = t ? detailHTML(t) : listHTML();
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-tp]');
      if (!b) return;
      if (b.dataset.tp === 'back') popLayer();
      else if (b.dataset.tp === 'open') open(b.dataset.id);
      else if (b.dataset.tp === 'add') {
        b.disabled = true;
        try { await addTemplate(t); popLayer(); setTimeout(popLayer, 300); } catch (error) { b.disabled = false; toast(error.message || 'No se pudo añadir'); }
      }
    });
  }

  document.querySelector('#gym-rutinas')?.addEventListener('click', e => { if (e.target.closest('[data-tpl="open"]')) open(); });
  return { buttonHTML, open };
})();
