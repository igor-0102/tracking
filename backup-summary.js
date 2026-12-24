/* Tracking · C82 · qué trae una copia antes de importarla: fecha y cuántos pesos, entrenos, rutinas, dietas, días de
   pasos y medidas. Vale también para copias de las versiones 1.x (solo pesos) y 2.x. Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BackupSummary = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const len = v => (Array.isArray(v) ? v.length : 0);
  const okWeight = e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.kg === 'number';

  function count(d) {
    const st = (d && d.settings) || {};
    const date = d && typeof d.exported === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d.exported) ? d.exported.slice(0, 10) : null;
    return {
      date, weights: (Array.isArray(d && d.entries) ? d.entries : []).filter(okWeight).length,
      workouts: len(d && d.workouts), routines: len(d && d.routines), diets: len(d && d.diets),
      steps: st.stepsLog && typeof st.stepsLog === 'object' ? Object.keys(st.stepsLog).length : 0,
      measures: len(d && d.measures), active: !!(d && d.activeWorkout),
    };
  }

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /* Frase para el aviso. fmtDate: 'AAAA-MM-DD' → texto. Solo nombra lo que trae (los pesos siempre). */
  function text(c, fmtDate) {
    const parts = [plural(c.weights, 'peso', 'pesos')];
    if (c.workouts) parts.push(plural(c.workouts, 'entreno', 'entrenos'));
    if (c.routines) parts.push(plural(c.routines, 'rutina', 'rutinas'));
    if (c.diets) parts.push(plural(c.diets, 'dieta', 'dietas'));
    if (c.steps) parts.push(plural(c.steps, 'día de pasos', 'días de pasos'));
    if (c.measures) parts.push(plural(c.measures, 'medida', 'medidas'));
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}` : parts[0];
    const when = c.date ? `Esta copia es del ${fmtDate(c.date)} y tiene` : 'Esta copia tiene';
    return `${when} ${list}${c.active ? ', además de un entreno en curso' : ''}. Se suman a lo que ya tienes (no se borra nada).`;
  }

  /* v3.16.0 · Huella corta de un texto: la copia automática no se escribe otra vez si no ha cambiado nada. */
  function fingerprint(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return `${s.length}-${(h >>> 0).toString(36)}`;
  }

  return { count, text, fingerprint };
});
