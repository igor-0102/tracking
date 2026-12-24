/* Tracking · C75 · resumen del mes de entreno: se abre con «Resumen del mes» bajo el calendario de Historial.
   Cálculos en gym-month.js. «Compartir» manda un texto sin notas privadas (como el resumen de un entreno, C10a). */
'use strict';

window.GymMonthUI = (() => {
  const kg = v => `${GymUnits.formatWeight(v)} ${GymUnits.unitFor('weight')}`;
  const label = (y, m) => cap(fmtD(F.monYear, `${y}-${pad2(m + 1)}-01`));
  const box = (title, val, sub) => `<div class="card stat"><div class="label">${title}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
  const vs = (a, b) => {
    const d = Math.round((a - b) * 10) / 10, n = String(Math.abs(d)).replace('.', ',');
    return d > 0 ? `${n} más que el mes anterior` : d < 0 ? `${n} menos que el mes anterior` : 'igual que el mes anterior';
  };
  const big = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  // Un ejercicio con récord de peso y de 1RM estimado sale en una sola fila.
  function recRows(records) {
    const by = new Map();
    for (const r of records) by.set(r.exId, { ...(by.get(r.exId) || {}), [r.kind]: r.value });
    return [...by].map(([id, r]) => `<div class="pr-row"><span>${esc(exName(id))}<small>${[r.kg != null ? `Peso máximo ${kg(r.kg)}` : '', r.e1rm != null ? `1RM estimado ${kg(r.e1rm)}` : ''].filter(Boolean).join(' · ')}</small></span><b>${kg(r.kg ?? r.e1rm)}</b></div>`).join('');
  }

  function bodyHTML(s) {
    const recs = s.records.length ? `<div class="card list-wrap">${recRows(s.records)}</div>`
      : '<p class="fine center">Este mes no has batido récords. ¡El siguiente!</p>';
    return `<div class="stats stats-2">${box('Entrenos', s.workouts, vs(s.workouts, s.prev.workouts))}${box('Horas', String(s.hours).replace('.', ','), vs(s.hours, s.prev.hours))}
      ${box('Series', s.sets, vs(s.sets, s.prev.sets))}${box('Volumen', `${big(GymUnits.unitFor('weight') === 'lb' ? s.volume * 2.20462 : s.volume)} ${GymUnits.unitFor('weight')}`, 'peso × repeticiones')}</div>
      <div class="card-head" style="margin-top:16px"><h2>🏆 Récords del mes</h2><span class="sub">${new Set(s.records.map(r => r.exId)).size} ejercicios</span></div>${recs}
      <button class="btn btn-primary btn-block" data-gm-share style="margin-top:16px">Compartir</button>
      <p class="fine center">Se comparte un texto con estos números. Tus notas no se incluyen.</p>`;
  }

  async function share(text) {
    try {
      if (typeof isNative === 'function' && isNative()) await nativeCall('Share', 'share', { title: 'Mi mes de entreno', text, dialogTitle: 'Compartir' });
      else if (navigator.share) await navigator.share({ title: 'Mi mes de entreno', text });
      else { toast(legacyCopy(text) ? 'Resumen copiado' : 'No se pudo copiar'); }
    } catch (error) { if (!/abort|cancel/i.test(String(error && (error.name || error.message)))) toast('No se pudo compartir el resumen'); }
  }

  // Sin decir mes (desde la lupa), el de ahora.
  function open(y = new Date().getFullYear(), m = new Date().getMonth()) {
    const s = GymMonth.summary(G.workouts, y, m), page = openPage();
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-gm-close aria-label="Volver">${backIcon}</button>
      <div class="page-bar-title"><b>Resumen del mes</b><small>${label(y, m)}</small></div><span></span></div><div class="page-body">${bodyHTML(s)}</div>`;
    page.el.addEventListener('click', e => {
      if (e.target.closest('[data-gm-close]')) return popLayer();
      if (e.target.closest('[data-gm-share]')) share(GymMonth.shareText(s, label(y, m), exName, kg));
    });
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-gym-month]');
    if (!b) return;
    const [y, m] = b.dataset.gymMonth.split('-').map(Number);
    open(y, m - 1);
  });

  return { open };
})();
