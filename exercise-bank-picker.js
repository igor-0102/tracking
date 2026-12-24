/* Tracking · elegir a mano la foto de un ejercicio del banco de fotos (v3.6.0).
   - ExerciseBankPicker.open(exId): buscador del banco (en inglés o español) con las fotos en cuadrícula.
   - ExerciseBankPicker.openMissing(): lista de tus ejercicios sin foto (Ajustes → Entreno).
   La foto elegida se guarda en S.exImgPick (va en la copia de seguridad). */
'use strict';

window.ExerciseBankPicker = (() => {
  let prepared = null;
  const prep = () => (prepared || (prepared = ExerciseBankMatch.prepare(ExerciseBank.items)));
  const bar = (title, sub) => `<div class="page-bar"><button class="icon-btn" data-bk-close aria-label="Volver">${backIcon}</button>
    <div class="page-bar-title"><b>${esc(title)}</b><small>${esc(sub)}</small></div><span></span></div>`;

  // C42 · filtros de material y grupo (exercise-bank-filter.js). Sin texto: los del grupo del ejercicio.
  const flt = { equip: '', muscle: '', start: '' };
  function chipsHTML() {
    const chip = (kind, v) => `<button class="chip${flt[kind] === v ? ' on' : ''}" data-bk-f="${kind}" data-v="${esc(v)}" aria-pressed="${flt[kind] === v}">${esc(v)}</button>`;
    return `<div class="chips bank-chips" aria-label="Material">${ExerciseBankFilter.EQUIP.map(v => chip('equip', v)).join('')}</div>
      <div class="chips bank-chips" aria-label="Grupo muscular">${ExerciseBankFilter.MUSCLES.map(v => chip('muscle', v)).join('')}</div>`;
  }
  function resultsHTML(text) {
    const q = String(text || '').trim(), muscle = flt.muscle || (q ? '' : flt.start);
    const ids = ExerciseBankFilter.filter(ExerciseBank.items, { ids: q ? ExerciseBankMatch.search(q, prep(), 400) : null, equip: flt.equip, muscle });
    if (!ids.length) return `<p class="fine center">${q ? 'Nada con ese nombre y esos filtros. Prueba en inglés, con menos palabras («curl», «press», «row») o quita algún filtro.' : 'Nada con esos filtros.'}</p>`;
    return `<div class="bank-grid">${ids.map(id => {
      const it = ExerciseBank.byId.get(id), src = ExerciseBank.get(id);
      return `<button class="bank-item" data-bk-pick="${esc(id)}"><img src="${src[0]}" alt="" loading="lazy" width="150" height="100"><span>${esc(it.name)}</span><small>${esc(it.equipment || it.muscle)}</small></button>`;
    }).join('')}</div>`;
  }

  function open(exId, onDone) {
    const ex = exById.get(exId);
    if (!ex) return;
    const page = openPage();
    const picked = !!ExerciseThumb.picks()[exId];
    flt.equip = ''; flt.muscle = ''; flt.start = ExerciseBankFilter.startMuscle(window.ExerciseMuscleGuess ? ExerciseMuscleGuess.label(ex) : ex.muscle);
    page.el.innerHTML = `${bar('Elegir foto', ex.name)}<div class="page-body">
      <div class="search"><input type="search" data-bk-q value="${esc(ex.name)}" placeholder="Busca: bench press, curl, sentadilla…" autocomplete="off" aria-label="Buscar foto"></div>
      ${picked ? '<button class="btn btn-ghost btn-block" data-bk-pick="">Quitar la foto elegida</button>' : ''}
      <div data-bk-chips>${chipsHTML()}</div>
      <p class="fine">Fotos del banco libre free-exercise-db. Los nombres están en inglés. Sin texto se ven los de su grupo muscular.</p><div data-bk-res>${resultsHTML(ex.name)}</div></div>`;
    const input = page.el.querySelector('[data-bk-q]'), res = page.el.querySelector('[data-bk-res]');
    input.addEventListener('input', () => { res.innerHTML = resultsHTML(input.value); });
    page.el.addEventListener('click', e => {
      if (e.target.closest('[data-bk-close]')) return popLayer();
      const f = e.target.closest('[data-bk-f]');
      if (f) {
        flt[f.dataset.bkF] = flt[f.dataset.bkF] === f.dataset.v ? '' : f.dataset.v;
        page.el.querySelector('[data-bk-chips]').innerHTML = chipsHTML();
        res.innerHTML = resultsHTML(input.value);
        return;
      }
      const b = e.target.closest('[data-bk-pick]');
      if (!b) return;
      ExerciseThumb.setPick(exId, b.dataset.bkPick);
      popLayer();
      toast(b.dataset.bkPick ? 'Foto elegida' : 'Foto quitada');
      if (typeof renderAll === 'function') renderAll();
      if (onDone) onDone();
    });
  }

  function missingHTML() {
    const list = ExerciseThumb.missing();
    if (!list.length) return '<div class="card center"><p>🎉 Todos tus ejercicios tienen foto.</p></div>';
    return `<p class="fine">Toca uno para elegirle una foto. Los que creaste tú a mano pueden quedarse sin foto.</p>
      ${list.map(ex => `<button class="row-btn" data-bk-ex="${esc(ex.id)}"><span>${ExerciseThumb.byId(ex.id)} ${esc(ex.name)}</span><small>${ex.custom ? 'Creado por ti' : 'Sin foto'}</small></button>`).join('')}`;
  }
  function openMissing() {
    const page = openPage();
    const paint = () => { page.el.innerHTML = `${bar('Ejercicios sin foto', `${ExerciseThumb.missing().length} sin foto`)}<div class="page-body">${missingHTML()}</div>`; };
    paint();
    page.el.addEventListener('click', e => {
      if (e.target.closest('[data-bk-close]')) return popLayer();
      const b = e.target.closest('[data-bk-ex]');
      if (b) open(b.dataset.bkEx, paint);
    });
  }

  // Fila de Ajustes → Entreno (en index.html: botón #set-ex-missing). Se cuenta con el bloque abierto: hay que buscar
  // la foto de cada ejercicio.
  function renderSetting() {
    const el = document.getElementById('set-ex-missing-n');
    if (!el || !el.closest('details')?.open) return;
    const n = ExerciseThumb.missing().length;
    el.textContent = n ? `${n} sin foto` : 'Todos con foto';
  }
  document.getElementById('settings-training')?.addEventListener('toggle', renderSetting);
  document.addEventListener('click', e => { if (e.target.closest('#set-ex-missing')) openMissing(); });

  return { open, openMissing, renderSetting };
})();
