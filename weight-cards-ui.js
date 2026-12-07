/* Tracking · Peso → Resumen, debajo del ritmo y el objetivo: «Tu semana de peso» (C79, weight-trend.js) y
   hitos de peso (C78, weight-badges.js): las 3 últimas y «Ver todas». */
'use strict';

window.WeightCardsUI = (() => {
  const kg = v => `${String(Math.abs(v).toFixed(1)).replace('.', ',')} kg`;
  const badges = () => WeightBadges.list(entries, S.goal);

  function weekHTML() {
    const w = WeightTrend.week(D.idx, entries.map(e => e.kg), isoToIdx(todayISO()), weekday);
    if (!w) return '';
    const flat = Math.abs(w.diff) < 0.05;
    const val = flat ? 'Igual que la semana pasada' : `${w.diff < 0 ? '−' : '+'}${kg(w.diff)} de media`;
    return `<div class="card wk-weight"><div class="card-head"><h2>Tu semana de peso</h2><b class="${flat ? 'neutral' : tone(w.diff)}">${val}</b></div>
      <p class="fine">Media de esta semana: ${fmtKg(w.cur)} kg (${w.n} pesos) · la pasada: ${fmtKg(w.prev)} kg.
      El peso de un día sube y baja por el agua y la sal; lo que cuenta es la media.</p></div>`;
  }

  const itemHTML = b => `<li class="badge${b.got ? ' got' : ''}" aria-label="${esc(b.title)}: ${b.got ? `conseguido el ${fmtD(F.dayMonYear, b.date)}` : esc(b.left)}">
      <span class="badge-ico" aria-hidden="true">${b.got ? b.icon : '🔒'}</span>
      <span><b>${esc(b.title)}</b><small>${esc(b.desc)}</small><small class="badge-state">${b.got ? `✓ ${esc(fmtD(F.dayMonYear, b.date))}` : esc(b.left)}</small></span></li>`;

  function badgesHTML() {
    const all = badges(), got = WeightBadges.latest(all);
    if (!all.length) return '';
    const body = got.length ? `<ul class="badge-list">${got.slice(0, 3).map(itemHTML).join('')}</ul>`
      : '<p class="fine">Aún no tienes hitos. El primero llega con tu primer kilo hacia el objetivo o 30 días seguidos pesándote.</p>';
    return `<div class="card wk-badges"><div class="card-head"><h2>Hitos</h2><button class="link" data-wbadges>Ver todos (${got.length} de ${all.length})</button></div>${body}</div>`;
  }

  function openAll() {
    const all = badges(), page = openPage();
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-wb-close aria-label="Volver">${backIcon}</button>
      <div class="page-bar-title"><b>Hitos de peso</b><small>${all.filter(b => b.got).length} de ${all.length} conseguidos</small></div><span></span></div>
      <div class="page-body"><ul class="badge-list">${all.map(itemHTML).join('')}</ul>
      <p class="fine">Los kilos cuentan con la media de 7 días, para que un día suelto no cuente.${S.goal == null ? ' Con un peso objetivo verás también los hitos de kilos.' : ''}</p></div>`;
    page.el.addEventListener('click', e => { if (e.target.closest('[data-wb-close]')) popLayer(); });
  }

  document.addEventListener('click', e => { if (e.target.closest('[data-wbadges]')) openAll(); });

  const html = () => weekHTML() + badgesHTML();
  return { html, openAll };
})();
