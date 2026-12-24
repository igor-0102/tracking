/* Tracking · C68 · «Agua» en Dieta, en una línea: vasos de 250 ml con ＋ y −. Los litros, la racha y de dónde sale el
   objetivo están en «Ver más datos» (detailHTML, 3.17.0).
   Cálculos en water.js. Se guarda en S.waterLog (va en la copia de seguridad). */
'use strict';

window.WaterUI = (() => {
  const lastKg = () => (entries.length ? entries[entries.length - 1].kg : null);

  const today = () => { const log = S.waterLog || {}; return { log, n: log[todayISO()] || 0, goal: Water.goal(lastKg()) }; };

  function html() {
    const { n, goal } = today();
    return `<div class="card water-card" id="water-card"><h2>💧 Agua <small aria-live="polite">${n >= goal ? `${n} vasos ✓` : `${n} de ${goal} vasos`}</small></h2>
      ${n ? '<button class="btn btn-small btn-ghost" data-water="-1" aria-label="Quitar un vaso">−</button>' : ''}<button class="btn btn-small btn-secondary" data-water="1" aria-label="Añadir un vaso">＋ Vaso</button></div>`;
  }
  function detailHTML() {
    const { log, n, goal } = today(), streak = Water.streak(log, todayISO(), goal);
    return `<div class="card"><h2>Agua</h2><p class="fine">Hoy: ${n} de ${goal} vasos · ${Water.liters(n)}${streak > 1 ? ` · 🔥 ${streak} días seguidos cumpliendo` : ''}</p>
      <p class="fine">Objetivo orientativo: 35 ml por kg de peso${lastKg() ? '' : ' (sin peso apuntado, 8 vasos)'}; un vaso son 250 ml.</p></div>`;
  }

  async function change(delta) {
    S.waterLog = Water.add(S.waterLog, todayISO(), delta);
    const card = document.getElementById('water-card');
    if (card) card.outerHTML = html();
    if (delta > 0) navigator.vibrate?.(10);
    await saveSettings();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('#water-card [data-water]');
    if (b) change(Number(b.dataset.water));
  });

  return { html, detailHTML };
})();
