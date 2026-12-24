/* Tracking · v3.19.0 · «Tus músculos»: el cuerpo pintado con lo que has entrenado (la semana o 30 días) y tu nivel de
   fuerza (strength-ui.js). También la fila de Inicio y el dibujo que se repite en cada entreno. Sin metas: solo enseña lo
   hecho y hace cuántos días. Cálculos en muscle-map.js; el dibujo es body-map.js. */
'use strict';

window.MusclesUI = (() => {
  const TABS = [['week', 'Esta semana'], ['month', '30 días'], ['strength', 'Fuerza']];
  const LEGEND = { week: ['1–4', '5–9', '10 series o más'], month: ['1–19', '20–39', '40 series o más'] };

  /* ---------- Zonas de cada ejercicio ---------- */
  const NONE = Object.freeze({ primary: [], secondary: [] }), memo = new Map();
  // Con los músculos que ayudan (los tuyos o los de la guía). El cardio no cuenta: esto va de fuerza.
  function regionsOf(id) {
    const ex = exById.get(id);
    if (!ex) return NONE;
    const muscle = ExerciseMuscleGuess.label(ex), own = ex.guide?.secondaryMuscles || [], key = `${ex.name}|${muscle}|${own}`, old = memo.get(id);
    if (old && old.key === key) return old.regions;
    const secondaryMuscles = own.length ? own : GymExerciseGuide.find(ex.name)?.secondary || [];
    const regions = muscle === 'Cardio' ? NONE : ExerciseRegions.userRegions({ name: ex.name, muscle, guide: { secondaryMuscles } });
    memo.set(id, { key, regions });
    return regions;
  }
  const count = workouts => MuscleMap.count(workouts, regionsOf);
  const lasts = workouts => MuscleMap.last(workouts, regionsOf);
  const weekWorkouts = now => MuscleMap.since(G.workouts, weekStartMs(now));

  /* ---------- Piezas ---------- */
  // Los dos cuerpos (frente y espalda) con las zonas pintadas por nivel; van dentro de algo con la clase «mm» o «lv».
  const pair = levels => `<span class="mm-pair">${BodyMap.svg('front', { levels })}${BodyMap.svg('back', { levels })}</span>`;
  const legend = (labels, vars) => `<div class="mm-legend">${labels.map((label, i) => `<span><i style="--c:var(${vars[i]})"></i>${label}</span>`).join('')}</div>`;
  const nameList = '<p class="mm-names" aria-hidden="true"><span>Frente</span><span>Espalda</span></p>';
  // El dibujo de un solo entreno: ahí 6 series de un músculo ya son muchas.
  const workoutPair = workout => `<span class="mm">${pair(MuscleMap.paint(count([workout]).zones, MuscleMap.STEPS.one))}</span>`;

  /* ---------- Inicio ---------- */
  function homeRow(now = Date.now()) {
    const recent = MuscleMap.lastDays(G.workouts, now), some = lasts(recent), last = Object.keys(some).length ? some : lasts(G.workouts), days = Object.values(last);
    if (!days.length) return '';                             // aún no hay entrenos de fuerza
    const top = MuscleMap.longest(last, now), named = top && !top.all;
    const text = named ? ['Más días sin entrenar', MuscleMap.names(top.names), RoutineHistory.daysAgoText(top.last, now)]
      : ['Tus músculos', 'Último entreno', RoutineHistory.daysAgoText(Math.max(...days), now)];
    return `<button class="mus-row mm" data-muscles="week">${pair(MuscleMap.paint(count(weekWorkouts(now)).zones))}
      <span><small class="label">${text[0]}</small><b>${text[1]}</b><small class="sub">${text[2]}</small></span>${chevIcon}</button>`;
  }

  /* ---------- Página ---------- */
  const setsText = n => (n ? `<b>${n}</b> ${n === 1 ? 'serie' : 'series'}` : 'nada');
  const groupRow = g => `<button class="hist-row nav-row" data-mu-group="${g.name}"><span class="hist-date">${g.name}<small>${g.last ? RoutineHistory.daysAgoText(g.last) : 'sin entrenar todavía'}</small></span>
      <span class="mu-n">${setsText(g.sets)}</span>${chevIcon}</button>`;
  function workedHTML(view) {
    const now = Date.now(), last = lasts(G.workouts);
    if (!Object.keys(last).length) return '<div class="card empty-card"><p>Aquí verás qué músculos has trabajado cuando apuntes o traigas tu primer entreno.</p></div>';
    const { zones, groups } = count(view === 'week' ? weekWorkouts(now) : MuscleMap.lastDays(G.workouts, now));
    return `<section class="card mm mm-card">${pair(MuscleMap.paint(zones, MuscleMap.STEPS[view]))}${nameList}${legend(['Nada', ...LEGEND[view]], ['--mf', '--m1', '--m2', '--m3'])}</section>
      <h3 class="section-title">Primero, lo que lleva más días</h3>
      <div class="card list-wrap">${MuscleMap.rows(groups, last, now).map(groupRow).join('')}</div>
      <p class="fine">Cuentan las series sin calentamiento: una para el músculo principal y media para los que ayudan.</p>`;
  }
  const segHTML = view => `<div class="seg seg-small seg-block">${TABS.map(([id, label]) => `<button data-mu-tab="${id}" class="${id === view ? 'on' : ''}">${label}</button>`).join('')}</div>`;
  function open(tab) {
    let view = TABS.some(([id]) => id === tab) ? tab : 'week';
    const pg = Nav.page({ title: 'Tus músculos', cls: 'mu-page', body: () => `${segHTML(view)}${view === 'strength' ? StrengthUI.html() : workedHTML(view)}` });
    pg.el.addEventListener('click', e => {
      const b = e.target.closest('[data-mu-tab], [data-mu-group]');
      if (!b) return;
      if (b.dataset.muGroup) return view === 'strength' ? StrengthUI.openGroup(b.dataset.muGroup) : openGroup(b.dataset.muGroup);
      view = b.dataset.muTab;
      pg.draw(); pg.body.scrollTop = 0;
    });
  }
  const openStrength = () => open('strength');

  /* ---------- Un grupo: tus ejercicios, del más reciente al más antiguo ---------- */
  function exerciseRow({ ex, last }) {
    const top = esc(fmtSet(bestSet(last.ex.sets))).replace(/ /g, '\u00a0');        // «110 kg × 10» no se parte en dos líneas
    return `<button class="hist-row nav-row" data-mu-ex="${esc(ex.id)}">${ExerciseThumb.byId(ex.id)}<span class="hist-date">${esc(ex.name)}<small>${RoutineHistory.daysAgoText(last.w.start)} · mejor ${top}</small></span>${chevIcon}</button>`;
  }
  // Cuánto haces: esta semana y la media de las 4 anteriores (lo tuyo de siempre, no una meta).
  function weekStats(name) {
    const { cur, avg } = MuscleWeek.split(G.workouts, weekStartMs(Date.now()), list => count(list).groups), n = v => String(Math.round((v || 0) * 2) / 2).replace('.', ',');
    const box = (label, value, sub) => `<div class="card stat"><div class="label">${label}</div><div class="val">${value} <small>series</small></div><div class="sub">${sub}</div></div>`;
    return cur[name] || avg[name] ? `<div class="stats stats-2">${box('Esta semana', n(cur[name]), 'de lunes a hoy')}${box('Tu media', n(avg[name]), 'por semana, las 4 anteriores')}</div>` : '';
  }
  function groupHTML(name) {
    const list = G.exercises.filter(ex => MuscleMap.groupsOf(regionsOf(ex.id).primary).includes(name))
      .map(ex => ({ ex, last: (exHist.get(ex.id) || []).find(h => workSets(h.ex.sets).length) })).filter(x => x.last)
      .sort((a, b) => b.last.w.start - a.last.w.start);
    return `${weekStats(name)}${list.length ? `<h3 class="section-title">Tus ejercicios</h3><div class="card list-wrap">${list.map(exerciseRow).join('')}</div>` : '<p class="fine center">Aún no has hecho ningún ejercicio de este grupo.</p>'}
      <div class="card list-wrap">${Nav.row('data-mu-more', 'Más ejercicios', `Todos los que trabajan ${name.toLowerCase()}`)}</div>`;
  }
  function openGroup(name) {
    const last = lasts(G.workouts)[name];
    const pg = Nav.page({ title: name, sub: last ? `Último entreno: ${RoutineHistory.daysAgoText(last)}` : '', body: () => groupHTML(name) });
    pg.el.addEventListener('click', e => {
      const ex = e.target.closest('[data-mu-ex]');
      if (ex) openExercise(ex.dataset.muEx);
      else if (e.target.closest('[data-mu-more]')) GymMuscleSearch.open(BodyMap.regionsFor(name));
    });
  }

  // Tarjeta para Estadísticas: el dibujo de la semana, que lleva a la página.
  const statsCard = () => `<section class="card mm mm-card small"><div class="card-head"><h2>Tus músculos</h2><span class="sub">esta semana</span></div>
      ${pair(MuscleMap.paint(count(weekWorkouts(Date.now())).zones))}<button class="btn btn-ghost btn-block" data-muscles="week">Ver cada músculo</button></section>`;

  document.addEventListener('click', e => { const b = e.target.closest('[data-muscles]'); if (b) open(b.dataset.muscles); });
  return Object.freeze({ regionsOf, count, pair, legend, nameList, workoutPair, homeRow, statsCard, open, openStrength });
})();
