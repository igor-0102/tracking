/* Tracking · C78 · hitos de peso, como los logros de pasos: primer kg, cada 5 kg hacia el objetivo, mitad del camino,
   objetivo, 30 días seguidos pesándote y 100 pesos apuntados. Sirve igual si el objetivo es subir de peso.
   Para no contar los vaivenes de un día se usa la media de 7 días. Lógica pura con tests.
   Cada hito: { id, icon, title, desc, got, date (cuándo), left (lo que falta, texto) }. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dates.js'));
  else root.WeightBadges = factory(root.IsoDate);
})(typeof self !== 'undefined' ? self : globalThis, function (IsoDate) {
  'use strict';

  const kgTxt = v => `${String(Math.round(v * 10) / 10).replace('.', ',')} kg`;
  const days = n => `${n} ${n === 1 ? 'día' : 'días'}`;

  // Media de los 7 días naturales hasta cada peso (como la «Media 7 días» de la app).
  function smooth(list) {
    const out = [];
    let j = 0, sum = 0;
    for (let i = 0; i < list.length; i++) {
      sum += list[i].kg;
      while (IsoDate.addDays(list[j].date, 7) <= list[i].date) { sum -= list[j].kg; j++; }
      out.push({ date: list[i].date, kg: sum / (i - j + 1) });
    }
    return out;
  }

  // Primera fecha en la que el avance hacia el objetivo llega a `need` kg; y el mejor avance.
  function reach(avg, start, dir, need) {
    let best = 0;
    for (const a of avg) { const p = (a.kg - start) * dir; best = Math.max(best, p); if (p >= need - 1e-9) return { date: a.date, best }; }
    return { date: null, best };
  }

  function streak30(list) {
    let run = 0, best = 0, prev = null;
    for (const e of list) {
      run = prev && IsoDate.addDays(prev, 1) === e.date ? run + 1 : 1;
      prev = e.date; best = Math.max(best, run);
      if (run >= 30) return { date: e.date, best };
    }
    return { date: null, best };
  }

  const make = (id, icon, title, desc, r, left) => ({ id, icon, title, desc, got: !!r.date, date: r.date, left: r.date ? '' : left });

  function goalBadges(list, goal) {
    const start = list[0].kg, total = Math.abs(goal - start), dir = goal >= start ? 1 : -1, verb = dir > 0 ? 'Sube' : 'Baja';
    if (!(total >= 1)) return [];
    const avg = smooth(list), out = [];
    const step = (id, icon, title, desc, need) => { const r = reach(avg, start, dir, need); out.push(make(id, icon, title, desc, r, `Te faltan ${kgTxt(need - r.best)}`)); };
    step('kg1', '🌱', 'Primer kilo', `${verb} tu primer kilo desde que empezaste`, 1);
    for (let k = 5; k < total; k += 5) step(`kg${k}`, '⭐', `${k} kg`, `${verb} ${k} kg camino del objetivo`, k);
    if (total >= 2) step('half', '🏁', 'Mitad del camino', `Llega a la mitad: ${kgTxt(total / 2)}`, total / 2);
    step('goal', '🏆', 'Objetivo', `Llega a tu peso objetivo (${kgTxt(goal)})`, total - 0.1);
    return out;
  }

  function list(entries, goal) {
    const l = [...(entries || [])].filter(e => e && e.date && e.kg > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
    if (!l.length) return [];
    const out = goal > 0 ? goalBadges(l, goal) : [];
    const s = streak30(l);
    out.push(make('days30', '📅', '30 días seguidos', 'Pésate 30 días seguidos', s, `Tu mejor racha: ${days(s.best)}`));
    out.push(make('n100', '💯', '100 pesos', 'Apunta 100 pesos', { date: l.length >= 100 ? l[99].date : null }, `Llevas ${l.length}`));
    return out;
  }

  /* Los conseguidos, del más reciente al más antiguo. */
  const latest = badges => badges.filter(b => b.got).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return { list, latest };
});
