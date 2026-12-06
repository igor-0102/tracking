/* Tracking · «Añadir calentamiento» en el menú de cada ejercicio del entreno en curso (C31).
   Los cálculos están en warmup.js; aquí solo se elige el peso de trabajo y se meten las series. */
'use strict';

window.GymWarmup = (() => {
  const LB = 2.2046226218;
  const lbMode = () => GymUnits.unitFor('weight') === 'lb';

  function equipmentOf(exId) {
    const ex = exById.get(exId) || {};
    const item = ex.catalogId && window.ExerciseCatalog?.exercises.find(c => c.id === ex.catalogId);
    return { equipment: item?.equipment || ex.guide?.equipment || '', name: ex.name || '' };
  }

  // Peso de trabajo: el escrito en la primera serie de trabajo de hoy; si no hay, el mayor de la última vez.
  function workWeight(ex) {
    const typed = ex.sets.find(s => s.type !== 'warmup' && s.kg);
    if (typed) return typed.kg;
    const prev = (prevSetsFor(ex.exId, wkMode === 'edit' ? wkData.id : null) || []).filter(s => s.type !== 'warmup' && s.kg);
    if (prev.length) return Math.max(...prev.map(s => s.kg));
    const hint = ex.sets.find(s => s.type !== 'warmup' && s.ph?.kg);
    return hint ? hint.ph.kg : 0;
  }

  function planKg(ex) {
    const { equipment, name } = equipmentOf(ex.exId);
    const lb = lbMode(), work = workWeight(ex);
    const bar = lb ? Math.round(S.bar * LB / 5) * 5 : S.bar;
    const sets = Warmup.plan({ work: lb ? work * LB : work, barbell: Warmup.isBarbell(equipment, name), bar, step: lb ? 10 : 5, round: lb ? 2 : 1 });
    return sets.map(s => ({ kg: lb ? Math.round(s.kg / LB * 100) / 100 : s.kg, reps: s.reps }));
  }

  const menuItem = ex => (GymUnits.isDistanceExercise(ex.exId) ? [] : [{ label: 'Añadir calentamiento', sub: 'Series ligeras antes de las de trabajo', value: 'warmup' }]);

  async function add(ex) {
    const plan = planKg(ex);
    if (!plan.length) { toast('Escribe antes el peso de la primera serie (tiene que ser mayor que la barra)'); return; }
    const pending = ex.sets.filter(s => s.type === 'warmup' && !s.done);
    if (ex.sets.some(s => s.type === 'warmup')) {
      const ok = await ask({ title: 'Ya hay calentamiento', message: '¿Sustituir las series de calentamiento sin marcar por las nuevas? Las ya marcadas no se tocan.', ok: 'Sustituir', cancel: 'Cancelar' });
      if (!ok) return;
      ex.sets = ex.sets.filter(s => !pending.includes(s));
    }
    const at = Warmup.insertIndex(ex.sets);
    ex.sets.splice(at, 0, ...plan.map(s => ({ type: 'warmup', kg: s.kg, reps: s.reps, done: false, ph: { kg: s.kg, reps: s.reps } })));
    wkChanged(); renderWk();
    toast(`${plan.length} ${plan.length === 1 ? 'serie' : 'series'} de calentamiento añadidas`);
  }

  return { menuItem, add, planKg };
})();
