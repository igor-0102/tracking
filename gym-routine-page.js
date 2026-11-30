/* Página de una rutina: al tocarla en Entreno → Rutinas se ve la última vez que la hiciste
   (resumen, comparación y series por ejercicio) y se puede empezar desde ahí.
   Sustituye a la pestaña «Último entreno» (C4 de Codex); reutiliza su análisis del ejercicio. */
'use strict';

(() => {
  const metrics = window.GymDashboardAnalysis;
  const history = window.RoutineHistory;
  const round1 = n => Math.round(n * 10) / 10;

  function exerciseAnalysisCard(id) {
    const data = metrics.analyzeExercise(exHist.get(id) || []);
    if (!data.sessionCount) return null;
    const best = data.personalBest1RM;
    const trend = data.estimated1RMDeltaKg == null ? 'Registra otra sesión para comparar tu progreso.'
      : `1RM estimado frente a la sesión anterior: ${data.estimated1RMDeltaKg >= 0 ? '+' : '−'}${GymUnits.formatWeight(Math.abs(round1(data.estimated1RMDeltaKg)))} ${GymUnits.unitFor('weight')}.`;
    const card = document.createElement('section');
    card.className = 'card exercise-analysis';
    card.innerHTML = `<div class="card-head"><h3>Análisis del ejercicio</h3><span class="sub">${data.sessionCount} ${data.sessionCount === 1 ? 'sesión' : 'sesiones'}</span></div>
      <div class="stats stats-2">
        <div class="stat"><div class="label">Récord estimado (1RM)</div><div class="val">${best ? `${GymUnits.formatWeight(round1(best.kg))} ${GymUnits.unitFor('weight')}` : '—'}</div><small class="sub">${best?.workout ? `Mejor marca: ${esc(fmtWDate(best.workout.start))}` : ''}</small></div>
        <div class="stat"><div class="label">Peso máximo</div><div class="val">${GymUnits.formatWeight(data.maxWeightKg)} ${GymUnits.unitFor('weight')}</div></div>
        <div class="stat"><div class="label">Volumen de la última sesión</div><div class="val">${GymUnits.formatWeight(data.recentVolumeKg)} ${GymUnits.unitFor('weight')}</div><small class="sub">${data.recentSetCount} series de trabajo</small></div>
        <div class="stat"><div class="label">Mejor serie reciente</div><div class="val">${esc(data.recentTopSet ? fmtSet(data.recentTopSet) : 'Sin series con carga')}</div></div>
      </div><p class="fine">${esc(trend)}</p>`;
    return card;
  }

  function lastTimeCard(last) {
    if (!last) return '<div class="card dashboard-empty"><h2>Aún no has hecho esta rutina</h2><p class="sub">Cuando la termines, aquí verás qué hiciste la última vez para intentar superarlo.</p></div>';
    const data = metrics.analyzeWorkout(last, workoutPRs(last).length);
    return `<div class="card dashboard-latest">
      <div class="card-head"><div><div class="label">Última vez</div><h2>${esc(cap(history.daysAgoText(last.start)))}</h2><p class="sub">${esc(fmtWDate(last.start))}</p></div>
        <button class="btn btn-small btn-ghost" data-rp="session">Ver sesión</button></div>
      <div class="stats stats-2">
        <div class="stat"><div class="label">Duración</div><div class="val">${esc(fmtDur(data.durationMs))}</div></div>
        <div class="stat"><div class="label">Volumen</div><div class="val">${esc(GymUnits.formatWeight(data.volumeKg))} ${GymUnits.unitFor('weight')}</div></div>
        <div class="stat"><div class="label">Series de trabajo</div><div class="val">${data.setCount}</div></div>
        <div class="stat"><div class="label">Récords</div><div class="val">${data.recordCount ? `🏆 ${data.recordCount}` : '—'}</div></div>
      </div></div>`;
  }

  function exerciseCard(routineExercise, last, prSet) {
    const done = history.exerciseInWorkout(last, routineExercise.exId);
    const muscle = exById.get(routineExercise.exId)?.muscle || '';
    const sets = done ? done.sets.map((s, i) => `<div class="det-set"><span class="set-lbl t-${s.type}">${setLabel(done, i)}</span><span>${esc(fmtSet(s))}</span><small></small></div>`).join('')
      : `<p class="sub">${last ? 'No lo hiciste la última vez' : 'Aún sin hacer'} · ${routineExercise.sets.length} ${routineExercise.sets.length === 1 ? 'serie' : 'series'} previstas</p>`;
    return `<div class="card ex-detail"><button class="ex-name" data-rp="ex" data-ex="${esc(routineExercise.exId)}">${esc(exName(routineExercise.exId))}${prSet.has(routineExercise.exId) ? ' 🏆' : ''}<small class="sub">${esc(muscle)}</small></button>${sets}</div>`;
  }

  function pageHTML(routine, last) {
    const prSet = new Set(last ? workoutPRs(last).map(p => p.exId) : []);
    const sets = routine.exercises.reduce((n, e) => n + e.sets.length, 0);
    return `<div class="page-bar"><button class="icon-btn" data-rp="back" aria-label="Volver">${backIcon}</button>
        <div class="page-bar-title"><b>${esc(routine.name)}</b><small>${routine.exercises.length} ejercicios · ${sets} series</small></div>
        <button class="btn btn-small btn-ghost" data-rp="edit">Editar</button></div>
      <div class="page-body">${lastTimeCard(last)}<div data-rp-comparison></div>
        <h3 class="section-title">${last ? 'Lo que hiciste la última vez' : 'Ejercicios'}</h3>
        ${routine.exercises.map(e => exerciseCard(e, last, prSet)).join('') || '<p class="fine center">La rutina no tiene ejercicios. Toca «Editar» para añadirlos.</p>'}</div>
      <div class="routine-start"><button class="btn btn-primary btn-block" data-rp="start">Empezar rutina</button></div>`;
  }

  function openExerciseWithAnalysis(id) {
    openExercise(id);
    const body = [...document.querySelectorAll('body > .page')].at(-1)?.querySelector('.page-body');
    const anchor = body?.querySelector('.stats') || body?.querySelector('.exercise-guide');
    const card = exerciseAnalysisCard(id);
    if (anchor && card) anchor.before(card);
  }

  function openRoutinePage(routine) {
    const last = history.routineWorkouts(routine, G.workouts)[0] || null;
    const pg = openPage();
    pg.el.innerHTML = pageHTML(routine, last);
    const comparison = last && window.GymSummaryComparison?.comparisonCard(window.GymSummaryComparison.comparison(last, G.workouts));
    if (comparison) pg.el.querySelector('[data-rp-comparison]').append(comparison);
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-rp]');
      if (!b) return;
      const action = b.dataset.rp;
      if (action === 'back') popLayer();
      else if (action === 'session' && last) openWorkoutDetail(last.id);
      else if (action === 'ex') openExerciseWithAnalysis(b.dataset.ex);
      else if (action === 'edit') { popLayer(); setTimeout(() => editRoutine(routine), 260); }
      else if (action === 'start') { popLayer(); setTimeout(() => startWorkout({ routine }), 260); }
    });
  }

  // Tocar la tarjeta de una rutina (fuera de sus botones) abre su página.
  document.querySelector('#gym-rutinas')?.addEventListener('click', e => {
    if (e.target.closest('[data-g]')) return;
    const card = e.target.closest('.routine[data-rid]');
    const routine = card && G.routines.find(r => r.id === card.dataset.rid);
    if (routine) openRoutinePage(routine);
  });

  window.GymRoutinePage = Object.freeze({ openRoutinePage, exerciseAnalysisCard });
})();
