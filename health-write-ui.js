/* Tracking · Ajustes → Vinculaciones → Health Connect → «Mandar pesos y entrenos» (lógica en health-write.js).
   Necesita el APK 3.13.0 (métodos connectWrite y write de HealthBridge). Solo se manda lo nuevo desde que se activa;
   «Mandar también el historial» manda lo anterior. Lo que se manda vuelve con la marca de Tracking y no se importa otra vez. */
(function () {
  'use strict';

  const DELAY = 3000;
  let busy = false, timer = null;
  const hc = () => window.HealthUI;
  const status = () => (hc() && hc().status()) || null;
  const saved = () => HealthWrite.state(S.healthWrite);
  const isRun = id => !!(window.TracksStore && TracksStore.has(id));

  function html(st) {
    if (!st || !st.available) return '';
    if (st.write == null) return '<p class="fine">Para mandar tus pesos y entrenos a Health Connect (y verlos en Samsung Health) hace falta la app de Android 3.13.0: Ajustes → «Buscar actualizaciones».</p>';
    const s = saved(), on = s.on && st.write;
    const since = s.sinceDay ? `Se manda lo nuevo desde el ${esc(fmtD(F.dayMonYear, s.sinceDay))}` : 'Se manda todo, también lo antiguo';
    return `<label class="field"><span>Mandar pesos y entrenos<small class="fine"> · Para verlos en Samsung Health</small></span><input type="checkbox" class="switch" data-hw="toggle" ${on ? 'checked' : ''}></label>
      ${on ? `<button class="row-btn" data-hw="history"><span>Mandar también el historial</span><small>${since}</small></button>` : ''}`;
  }

  async function push({ quiet = true } = {}) {
    const st = status();
    if (busy || !saved().on || !st || !st.write) return;
    const p = HealthWrite.plan(S.healthWrite, entries, G.workouts, isRun);
    if (HealthWrite.isEmpty(p)) return;
    busy = true;
    try {
      await hc().call('write', p);
      S.healthWrite = HealthWrite.applied(S.healthWrite, p, G.workouts);
      await saveSettings();
      const msg = HealthWrite.summary(p);
      if (!quiet && msg) toast(msg);
    } catch (error) {
      console.warn('Health Connect, escribir:', error);
      if (!quiet) toast('No se pudo mandar a Health Connect');
    }
    busy = false;
  }
  // Tras guardar un peso o terminar un entreno: se espera un poco para mandar todo junto.
  function later() {
    if (!saved().on) return;
    clearTimeout(timer);
    timer = setTimeout(push, DELAY);
  }

  async function turnOn() {
    let st = status() || {};
    if (!st.write) {
      try { await hc().call('connectWrite'); } catch (error) { console.warn('Health Connect, permiso de escribir:', error); }
      await hc().refresh();
      st = status();
    }
    if (!st || !st.write) { toast('Sin el permiso de Health Connect no se puede mandar nada'); return hc().refresh(); }
    S.healthWrite = HealthWrite.turnOn(S.healthWrite, Date.now(), todayISO());
    await saveSettings();
    toast('Desde hoy, tus pesos y entrenos nuevos también irán a Health Connect');
    await hc().refresh();
    push({ quiet: false });
  }
  async function turnOff() {
    S.healthWrite = HealthWrite.turnOff();
    await saveSettings();
    toast('Ya no se manda nada. Lo ya mandado sigue en Health Connect');
    hc().refresh();
  }
  async function history() {
    const ok = await ask({ title: 'Mandar el historial', message: 'Se mandan todos tus pesos y entrenos anteriores. Si ya los tenías en Samsung Health (por ejemplo, de la báscula), algunos pesos pueden salir dos veces.', ok: 'Mandar', cancel: 'Cancelar' });
    if (!ok) return;
    S.healthWrite = HealthWrite.allHistory(S.healthWrite);
    await saveSettings();
    await push({ quiet: false });
    hc().refresh();
  }

  document.addEventListener('change', e => {
    const t = e.target.closest('[data-hw="toggle"]');
    if (t) (t.checked ? turnOn : turnOff)();
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-hw="history"]')) history();
  });
  window.HealthWriteUI = Object.freeze({ html, push, later });
})();
