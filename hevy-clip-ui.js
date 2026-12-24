/* Tracking · v3.18.0 · «Copiar y abrir»: en Hevy tocas Compartir → «Copiar texto», abres Tracking y el entreno entra solo, sin
   «Pegar». Gratis, sin Hevy Pro. Solo en la app de Android: un navegador no deja leer lo copiado sin que lo pidas.
   Se mira al abrir la app y al volver a ella. Si lo copiado no es un entreno de Hevy, ni se guarda, ni se enseña, ni se apunta.
   Si está claro (con su fecha, todo entendido y ejercicios que ya conoces) se guarda y se avisa, con «Ver» y «Deshacer»; si no,
   se enseña antes de guardarlo (hevy-text-ui.js).
   S.hevy.auto: true o false si lo has elegido en Ajustes; sin elegir, encendido cuando ya usas Hevy.
   S.hevy.clip: huella del último entreno copiado que se ha visto, para que no entre dos veces. */
'use strict';

window.HevyClipUI = (() => {
  const MIN = 60000, TRIES = [0, 400, 1200];
  const cfg = () => S.hevy || {}, pause = ms => new Promise(done => setTimeout(done, ms));
  const can = () => HevyTextUI.can('readClipboard') && !cfg().key;
  const on = () => can() && (cfg().auto ?? HevyTextUI.usesHevy());
  let busy = false;

  /* Lo copiado, o null. Al volver a la app, Android tarda un momento en dejar leerlo: se prueba tres veces.
     Con auto, el APK 3.18.0 no toca lo que otra app ha marcado como privado (contraseñas) ni lo que no es texto: skip. */
  async function read() {
    for (const ms of TRIES) {
      await pause(ms);
      const clip = await callNative(TN, 'readClipboard', { auto: true });
      if (clip && (clip.text || clip.skip)) return clip.text ? clip : null;
    }
    return null;
  }
  // ¿Se puede guardar sin enseñarlo antes? Si se queda el tuyo, da igual lo que traiga.
  const clear = x => x.mode === 'mine' || (x.s.start != null && x.s.start < Date.now() && !x.read.unread.length && !x.read.more && x.mode !== 'ask' && x.ex.every(e => e.how === 'known'));
  /* true si ya está resuelto; false si hay que mirarlo antes de guardarlo. */
  async function take(found) {
    const x = HevyTextUI.prepare(found);
    if (!x.same && !clear(x)) return false;
    HevyTextUI.closeSteps();
    if (x.same) toast('Ese entreno de Hevy ya lo tenías', { ms: 5000, action: 'Ver', onAction: () => openWorkoutDetail(x.old.id) });
    else HevyTextUI.announce(await HevyTextUI.keep(x, x.minutes, x.mode));
    return true;
  }
  // Con algo abierto no se tapa: se avisa y se enseña cuando quieras.
  function look(clip) {
    if (!dialogDone && (!layers.length || HevyTextUI.waitingFor())) return HevyTextUI.open(clip);
    return toast('Has copiado un entreno de Hevy', { ms: 8000, action: 'Ver', onAction: async () => {
      if (openSheetEl) { closeSheet(); await pause(300); }
      HevyTextUI.open(clip);
    } });
  }
  async function check() {
    if (busy || !on() || document.visibilityState !== 'visible') return;
    busy = true;
    try {
      const clip = await read(), found = clip && HevyText.parse(clip.text);
      if (found && HevyTextUI.markOf(clip) !== cfg().clip) {
        if (await HealthUI.alone(() => take(found))) await HevyTextUI.seen(clip); else look(clip);
      }
    } catch (error) { console.warn('Entreno copiado en Hevy:', error); }
    busy = false;
  }

  /* ---------- Ajustes → Hevy ---------- */
  const settingHTML = () => (can() ? `<label class="field" id="hevy-auto"><span>Que entren solos al copiarlos<small>En Hevy: Compartir → Copiar texto, y abre Tracking. Android avisa al leer lo copiado</small></span><input type="checkbox" class="switch" data-hevy-auto ${on() ? 'checked' : ''}></label>` : '');
  document.addEventListener('change', async e => {
    if (!e.target.closest('[data-hevy-auto]')) return;
    S.hevy = { ...cfg(), auto: e.target.checked };
    await saveSettings();
    Home.renderNotices();
    if (e.target.checked) check();
  });

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') whenReady(check); });
  window.addEventListener('load', () => setTimeout(() => whenReady(check), 1200));
  return { on, check, settingHTML };
})();
