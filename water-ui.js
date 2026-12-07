/* Tracking · C68 · tarjeta «Agua» en Dieta, debajo de «Dieta cumplida»: vasos de 250 ml con ＋ y −.
   Cálculos en water.js. Se guarda en S.waterLog (va en la copia de seguridad). */
'use strict';

window.WaterUI = (() => {
  const lastKg = () => (entries.length ? entries[entries.length - 1].kg : null);

  function html() {
    const today = todayISO(), log = S.waterLog || {}, n = log[today] || 0, goal = Water.goal(lastKg());
    const pct = Math.min(100, Math.round((n / goal) * 100)), streak = Water.streak(log, today, goal);
    const note = n >= goal ? '¡Objetivo de hoy cumplido!' : `Te faltan ${goal - n} ${goal - n === 1 ? 'vaso' : 'vasos'}`;
    return `<div class="card water-card" id="water-card"><div class="card-head"><h2>💧 Agua</h2>
        <span class="stepper"><button data-water="-1" aria-label="Quitar un vaso" ${n ? '' : 'disabled'}>−</button><b aria-live="polite">${n}</b><button data-water="1" aria-label="Añadir un vaso">＋</button></span></div>
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${n}" aria-label="Vasos de agua de hoy"><div style="width:${pct}%"></div></div>
      <p class="fine water-line"><span>${n} de ${goal} vasos · ${Water.liters(n)}</span><span>${note}</span></p>
      <p class="fine" style="margin:4px 0 0">${streak > 1 ? `🔥 ${streak} días seguidos cumpliendo. ` : ''}Objetivo orientativo: 35 ml por kg de peso${lastKg() ? '' : ' (sin peso apuntado, 8 vasos)'}; un vaso son 250 ml.</p></div>`;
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

  return { html };
})();
