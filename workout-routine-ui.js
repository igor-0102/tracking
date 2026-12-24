/* Tracking · v3.18.0 · La rutina que falta: si un entreno de Hevy no es de ninguna de tus rutinas, Inicio propone crearla con un
   toque, y también la página de ese entreno. Cuál falta y cómo se hace: workout-routine.js.
   S.hevy.noRoutine: nombres a los que ya dijiste que no. */
'use strict';

window.WorkoutRoutineUI = (() => {
  const MAX_HIDDEN = 50;
  const hidden = () => (S.hevy || {}).noRoutine || [];
  function homeHTML() {
    const w = WorkoutRoutine.offer(G.workouts, G.routines, { now: Date.now(), hidden: hidden() });
    if (!w) return '';
    return `<div class="card backup-nudge"><span class="bn-ico" aria-hidden="true">📋</span><span class="bn-text"><b>¿Guardo «${esc(w.title)}» como rutina?</b><small>Con los ${nOf(w.exercises.length, 'ejercicio')} de tu entreno de Hevy, para repetirla con un toque.</small></span>
      <button class="icon-btn icon-btn-sm" data-wr="hide" data-id="${esc(w.id)}" aria-label="No crear esta rutina">✕</button>
      <span class="bn-go"><button class="btn btn-small btn-primary" data-wr="make" data-id="${esc(w.id)}">Crear rutina</button></span></div>`;
  }
  // En la página de un entreno de Hevy que no es de ninguna rutina.
  const buttonHTML = w => (HevyClash.fromHevy(w) && WorkoutRoutine.missing(w, G.routines) ? `<button class="btn btn-secondary btn-block" data-wr="make" data-id="${esc(w.id)}">Crear rutina con este entreno</button>` : '');

  async function make(w) {
    if (!WorkoutRoutine.missing(w, G.routines)) return;                // dos toques seguidos
    const r = WorkoutRoutine.make(w, { id: uid(), order: G.routines.length });
    G.routines.push(r);
    const list = WorkoutRoutine.sameName(r, G.workouts);
    list.forEach(x => { x.routineId = r.id; });
    await DB.put('routines', r);
    await DB.putMany('workouts', list);
    gymDerive(); gymRenderAll();
    if (curDetail && curDetail.wid === w.id) renderDetail(w.id);
    toast(`Rutina «${r.name}» creada`, { ms: 5000, action: 'Ver', onAction: () => GymRoutinePage.openRoutinePage(r) });
  }
  async function hide(w) {
    S.hevy = { ...(S.hevy || {}), noRoutine: [...hidden(), WorkoutRoutine.key(w.title)].slice(-MAX_HIDDEN) };
    await saveSettings();
    Home.renderNotices();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-wr]'), w = b && G.workouts.find(x => x.id === b.dataset.id);
    if (w) (b.dataset.wr === 'make' ? make(w) : hide(w)).catch(error => { toast('No se pudo guardar'); console.warn('Rutina de un entreno:', error); });
  });
  return Object.freeze({ homeHTML, buttonHTML });
})();
