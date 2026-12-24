/* Página de una rutina: al tocarla en Entreno → Rutinas se ve la última vez que la hiciste
   (resumen, comparación y series por ejercicio) y se puede empezar desde ahí. Menú ⋯: gym-routines.js.
   Sustituye a la pestaña «Último entreno» (C4 de Codex); reutiliza su análisis del ejercicio. */
'use strict';

(() => {
  const metrics = window.GymDashboardAnalysis;
  const history = window.RoutineHistory;
  const { round1 } = window.Num;

  // Ficha → Gráfico: la última sesión en una tarjeta. Los récords no se repiten aquí: tienen su pestaña.
  function exerciseAnalysisHTML(id) {
    const data = metrics.analyzeExercise(exHist.get(id) || []);
    if (!data.sessionCount) return '';
    const unit = GymUnits.unitFor('weight'), delta = round1(data.estimated1RMDeltaKg || 0);
    const trend = delta ? `<p class="fine">Tu 1RM estimado ${delta > 0 ? 'sube' : 'baja'} ${GymUnits.formatWeight(Math.abs(delta))} ${unit} frente a la sesión anterior.</p>` : '';
    return `<section class="card exercise-analysis"><div class="card-head"><h3>Última sesión</h3><span class="sub">${esc(fmtWDate(data.latest.w.start))}</span></div>
      <div class="stats stats-2">
        <div class="stat"><div class="label">Mejor serie</div><div class="val">${esc(data.recentTopSet ? fmtSet(data.recentTopSet) : 'Sin series con carga')}</div></div>
        <div class="stat"><div class="label">Volumen</div><div class="val">${GymUnits.formatVolume(data.recentVolumeKg)} ${unit}</div></div>
      </div>${trend}</section>`;
  }

  function lastTimeCard(last) {
    if (!last) return '<div class="card dashboard-empty"><h2>Aún no has hecho esta rutina</h2><p class="sub">Cuando la termines, aquí verás qué hiciste la última vez para intentar superarlo.</p></div>';
    const data = metrics.analyzeWorkout(last, workoutPRs(last).length), kg = v => `${GymUnits.formatVolume(v)} ${GymUnits.unitFor('weight')}`;
    const facts = [fmtDur(data.durationMs), kg(data.volumeKg), nOf(data.setCount, 'serie'), data.recordCount ? `🏆 ${nOf(data.recordCount, 'récord')}` : ''].filter(Boolean).join(' · ');
    const { comparison, comparisonText } = window.GymSummaryComparison, diff = comparisonText(comparison(last, G.workouts), kg);
    return `<div class="card dashboard-latest"><div class="card-head"><div><div class="label">Última vez · ${esc(fmtWDate(last.start))}</div><h2>${esc(cap(history.daysAgoText(last.start)))}</h2></div>
        <button class="btn btn-small btn-ghost" data-rp="session">Ver sesión</button></div>
      <p class="sub">${esc(facts)}</p>${diff ? `<p class="fine">${esc(diff)}.</p>` : ''}</div>`;
  }

  function exerciseCard(routineExercise, last, prSet) {
    const done = history.exerciseInWorkout(last, routineExercise.exId);
    const muscle = exById.get(routineExercise.exId)?.muscle || '';
    const sets = done ? done.sets.map((s, i) => `<div class="det-set"><span class="set-lbl t-${s.type}">${setLabel(done, i)}</span><span>${esc(fmtSet(s))}</span><small></small></div>`).join('')
      : `<p class="sub">${last ? 'No lo hiciste la última vez' : 'Aún sin hacer'} · ${routineExercise.sets.length} ${routineExercise.sets.length === 1 ? 'serie' : 'series'} previstas</p>`;
    return `<div class="card ex-detail"><button class="ex-name" data-rp="ex" data-ex="${esc(routineExercise.exId)}">${window.ExerciseThumb?.byId(routineExercise.exId) || ''}<span>${esc(exName(routineExercise.exId))}${prSet.has(routineExercise.exId) ? ' 🏆' : ''}${window.ExerciseInsights?.dot(routineExercise.exId) || ''}<small class="sub">${esc(muscle)}</small></span></button>${sets}</div>`;
  }

  function pageHTML(routine, last) {
    const prSet = new Set(last ? workoutPRs(last).map(p => p.exId) : []);
    const sets = routine.exercises.reduce((n, e) => n + e.sets.length, 0);
    return `<div class="page-bar"><button class="icon-btn" data-rp="back" aria-label="Volver">${backIcon}</button>
        <div class="page-bar-title"><b>${esc(routine.name)}</b><small>${nOf(routine.exercises.length, 'ejercicio')} · ${nOf(sets, 'serie')}</small></div>
        <button class="btn btn-small btn-ghost" data-rp="edit">Editar</button><button class="icon-btn icon-btn-sm" data-rp="menu">${dotsIcon}</button></div>
      <div class="page-body">${lastTimeCard(last)}
        <h3 class="section-title">${last ? 'Lo que hiciste la última vez' : 'Ejercicios'}</h3>
        ${routine.exercises.map(e => exerciseCard(e, last, prSet)).join('') || '<p class="fine center">La rutina no tiene ejercicios. Toca «Editar» para añadirlos.</p>'}</div>
      <div class="routine-start"><button class="btn btn-primary btn-block" data-rp="start">Empezar rutina</button></div>`;
  }

  function openExerciseWithAnalysis(id) {
    openExercise(id);
  }

  function openRoutinePage(routine) {
    const last = history.routineWorkouts(routine, G.workouts)[0] || null;
    const pg = openPage();
    pg.el.innerHTML = pageHTML(routine, last);
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-rp]');
      if (!b) return;
      const action = b.dataset.rp;
      if (action === 'back') popLayer();
      else if (action === 'session' && last) openWorkoutDetail(last.id);
      else if (action === 'ex') openExerciseWithAnalysis(b.dataset.ex);
      else if (action === 'menu') { if (await RoutineList.menu(routine.id)) popLayer(); }
      else if (action === 'edit') { popLayer(); setTimeout(() => editRoutine(routine), 260); }
      else if (action === 'start') { popLayer(); setTimeout(() => startWorkout({ routine }), 260); }
    });
  }

  window.GymRoutinePage = Object.freeze({ openRoutinePage, exerciseAnalysisHTML });
})();
