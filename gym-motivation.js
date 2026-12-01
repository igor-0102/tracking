/* Preferencias para ocultar avisos positivos sin cambiar los datos del entreno o del peso. */
'use strict';

(() => {
  const motivationEnabled = value => value !== false;
  const control = document.querySelector('#set-motivation');
  const enabled = () => motivationEnabled(S.motivation);

  function sync() {
    if (!control || !dbReady) return;
    control.checked = enabled();
    control.disabled = false;
  }

  if (control) control.addEventListener('change', async () => {
    if (!dbReady) return;
    S.motivation = control.checked;
    await saveSettings();
    toast(control.checked ? 'Avisos de progreso activados' : 'Avisos de progreso desactivados');
  });

  window.GymMotivation = Object.freeze({ enabled, sync });
})();
