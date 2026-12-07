/* Tracking · C10e/f · interruptores de Ajustes → Entrenamiento → «Pantalla del entreno» (lógica en workout-view.js). */
'use strict';

(() => {
  const controls = { previous: '#set-wk-prev', suggestions: '#set-wk-sug', notes: '#set-wk-notes' };

  function sync() {
    if (!dbReady) return;
    const p = WorkoutView.prefs(S);
    for (const [key, sel] of Object.entries(controls)) {
      const c = document.querySelector(sel);
      if (c) { c.checked = p[key]; c.disabled = false; }
    }
  }

  for (const [key, sel] of Object.entries(controls)) {
    const c = document.querySelector(sel);
    if (!c) continue;
    c.addEventListener('change', async () => {
      if (!dbReady) return;
      S[WorkoutView.KEYS[key]] = c.checked;
      await saveSettings();
      if (typeof renderWk === 'function') renderWk();
    });
  }

  window.WorkoutViewUI = Object.freeze({ sync });
})();
