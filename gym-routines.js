/* Tracking · v3.17.0 · Entreno → Rutinas: tus rutinas en una lista corta (nombre, última vez y «Empezar»).
   Tocar una abre su página (gym-routine-page.js), donde están «Editar» y el menú ⋯ (duplicar, subir y borrar).
   El editor de rutinas (editRoutine) sigue en gym.js. */
'use strict';

window.RoutineList = (() => {
  const LONG = 4 * 3600000;                                  // más de 4 h: se olvidó «Terminar» y no dice nada
  const keys = new Map();                                    // título → título sin acentos ni mayúsculas (son pocos y se repiten)
  const key = title => { if (!keys.has(title)) keys.set(title, norm(title || '')); return keys.get(title); };
  // La última vez que se hizo: por la rutina o, si el entreno vino de otra app, por llamarse igual (como en su página).
  const lastOf = r => { const name = key(r.name); return G.workouts.find(w => w.routineId === r.id || (name && key(w.title) === name)); };

  function lastText(r) {
    const last = lastOf(r);
    if (!last) return `${nOf(r.exercises.length, 'ejercicio')} · sin hacer todavía`;
    const day = localISO(last.start), ms = last.end - last.start;
    const when = fmtD(day.slice(0, 4) === todayISO().slice(0, 4) ? F.dayMon : F.dayMonYear, day);
    return `Última vez: ${when}${ms >= 60000 && ms <= LONG ? ` · ${fmtDur(ms)}` : ''}`;
  }
  const rowHTML = r => `<div class="hist-row routine" data-rid="${esc(r.id)}">
      <button class="routine-open" data-g="open"><b>${esc(r.name)}</b><small>${lastText(r)}</small></button>
      <button class="btn btn-primary btn-small" data-g="start" aria-label="Empezar ${esc(r.name)}">Empezar</button></div>`;
  const emptyHTML = () => `<div class="card empty-card"><p>Una rutina guarda tus ejercicios y series para repetirlos con un toque.</p>
      <button class="btn btn-primary btn-block" data-g="blank">Crear una rutina</button>
      <button class="btn btn-ghost btn-block" data-tpl="open">Ver rutinas de ejemplo</button></div>`;
  // Quien entrena con Hevy pega aquí sus entrenos; a los demás se les dice dónde se vincula.
  function hevyHTML() {
    const paste = HevyTextUI.buttonHTML();
    if (paste || (S.hevy && S.hevy.key)) return paste;
    return `<div class="card list-wrap">${Nav.row('data-goto="ajustes:hevy"', '¿Entrenas con Hevy?', 'Trae aquí tus entrenos, también gratis')}</div>`;
  }
  function html() {
    const some = G.routines.length > 0;
    return `<div class="card-head list-head"><h2>Mis rutinas</h2>${some ? '<button class="link" data-g="new">＋ Nueva</button>' : ''}</div>
      ${some ? `<div class="card list-wrap">${G.routines.map(rowHTML).join('')}</div>` : emptyHTML()}
      <button class="btn btn-secondary btn-block" data-g="empty">Entrenar sin rutina</button>${hevyHTML()}${DeloadUI.html()}`;
  }

  async function addNew() {
    const v = await actionSheet('Nueva rutina', [
      { label: 'Empezar de cero', sub: 'Tú eliges los ejercicios', value: 'blank' },
      { label: 'Elegir una de ejemplo', sub: 'Ya hechas, para 3 o 4 días por semana', value: 'example' },
    ]);
    if (v === 'blank') editRoutine(null);
    else if (v === 'example') RoutineTemplatesUI.open();
  }

  /* ---------- Menú ⋯ de su página ---------- */
  async function duplicate(r) {
    const copy = { ...JSON.parse(JSON.stringify(r)), id: uid(), name: `${r.name} (copia)`, order: G.routines.length };
    G.routines.push(copy);
    await DB.put('routines', copy);
    toast('Rutina duplicada');
  }
  async function moveUp(r) {
    const i = G.routines.indexOf(r);
    [G.routines[i - 1], G.routines[i]] = [G.routines[i], G.routines[i - 1]];
    G.routines.forEach((x, k) => { x.order = k; });
    await DB.putMany('routines', G.routines);
    toast(`«${r.name}» sube al puesto ${i}`);
  }
  async function remove(r) {
    const ok = await ask({ title: `¿Borrar «${r.name}»?`, message: 'Los entrenos ya hechos con esta rutina no se borran.', ok: 'Borrar', cancel: 'Cancelar', danger: true });
    if (!ok) return false;
    G.routines = G.routines.filter(x => x !== r);
    await DB.del('routines', r.id);
    toast('Rutina borrada');
    return true;
  }
  /* Devuelve true si hay que cerrar la página (la rutina ya no está o hay una nueva que ver en la lista). */
  async function menu(id) {
    const r = G.routines.find(x => x.id === id);
    if (!r) return true;
    const v = await actionSheet(r.name, [{ label: 'Duplicar', value: 'dup' },
      ...(G.routines.indexOf(r) > 0 ? [{ label: 'Subir en la lista', value: 'up' }] : []),
      { label: 'Borrar', value: 'del', danger: true }]);
    if (!v) return false;
    let close = v === 'dup';
    if (v === 'dup') await duplicate(r); else if (v === 'up') await moveUp(r); else close = await remove(r);
    gymDerive(); gymRenderAll();
    return close;
  }

  document.getElementById('gym-rutinas').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'), action = b && b.dataset.g;
    if (!b) return;
    const r = G.routines.find(x => x.id === (b.closest('[data-rid]') || { dataset: {} }).dataset.rid);
    if (action === 'empty') startWorkout();
    else if (action === 'new') addNew();
    else if (action === 'blank') editRoutine(null);
    else if (r && action === 'open') GymRoutinePage.openRoutinePage(r);
    else if (r && action === 'start') startWorkout({ routine: r });
  });
  return Object.freeze({ html, menu });
})();

/* La llama gymRenderAll (gym.js) y paint.js la aplaza si no se ve. */
function renderRoutines() { document.getElementById('gym-rutinas').innerHTML = RoutineList.html(); }
