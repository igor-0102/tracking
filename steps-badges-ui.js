/* Tracking · C50 · página «Logros» de pasos y aviso al conseguir uno nuevo (respeta GymMotivation).
   Los cálculos están en steps-badges.js. Los vistos se guardan en S.stepsBadgesSeen (ids). */
'use strict';

window.StepsBadgesUI = (() => {
  const nf = n => Steps.fmt(n);
  const list = () => StepsBadges.list(S.stepsLog, Steps.goalOf(S.stepsGoal));
  const monthName = ym => cap(fmtD(F.monYear, `${ym}-01`));

  function itemHTML(b) {
    return `<li class="badge${b.got ? ' got' : ''}" aria-label="${esc(b.title)}: ${b.got ? `conseguido el ${fmtD(F.dayMonYear, b.date)}` : esc(b.left)}">
      <span class="badge-ico" aria-hidden="true">${b.got ? b.icon : '🔒'}</span>
      <span><b>${esc(b.title)}</b><small>${esc(b.desc)}</small><small class="badge-state">${b.got ? `✓ ${esc(fmtD(F.dayMonYear, b.date))}` : esc(b.left)}</small></span></li>`;
  }

  function open() {
    const r = list(), got = r.badges.filter(b => b.got).length;
    const page = openPage();
    const month = r.bestMonth ? `<div class="card badge-month"><span aria-hidden="true">🏆</span><span><b>Tu mejor mes</b><small>${esc(monthName(r.bestMonth.month))} · ${nf(r.bestMonth.count)} pasos</small></span></div>` : '';
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-bg-close aria-label="Volver">${backIcon}</button>
      <div class="page-bar-title"><b>Logros de pasos</b><small>${got} de ${r.badges.length} conseguidos</small></div><span></span></div>
      <div class="page-body">${month}<ul class="badge-list">${r.badges.map(itemHTML).join('')}</ul>
      <p class="fine">Cuentan todos tus pasos guardados, también los del historial de Health Connect.</p></div>`;
    page.el.addEventListener('click', e => { if (e.target.closest('[data-bg-close]')) popLayer(); });
    markSeen(r.badges);
  }

  async function markSeen(badges) {
    const ids = badges.filter(b => b.got).map(b => b.id);
    if (ids.every(id => (S.stepsBadgesSeen || []).includes(id))) return;
    S.stepsBadgesSeen = [...new Set([...(S.stepsBadgesSeen || []), ...ids])];
    await saveSettings();
  }

  /* Tras traer pasos: si hay un logro nuevo, aviso suave. La primera vez solo apunta los que ya tenías. */
  async function check() {
    if (typeof dbReady !== 'undefined' && !dbReady) return;
    const r = list();
    if (!Array.isArray(S.stepsBadgesSeen)) return markSeen(r.badges);
    const fresh = StepsBadges.fresh(r.badges, S.stepsBadgesSeen);
    if (!fresh.length) return;
    if (Nav.asking()) { setTimeout(check, 9000); return; }             // hay otro aviso con botones: se espera
    await markSeen(r.badges);
    if (window.GymMotivation && !GymMotivation.enabled()) return;
    toast(`${fresh[0].icon} ¡Logro nuevo! ${fresh[0].title}`, { action: 'Ver', onAction: open, ms: 4500 });
  }

  return { open, check };
})();
