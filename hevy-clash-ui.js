/* Tracking · v3.18.0 · Entrenos repetidos, en pantalla (las reglas, en hevy-clash.js): el ajuste de Ajustes → Hevy, la tarjeta para
   elegir con cuál te quedas (al pegar o importar), volver al tuyo desde la página del entreno y deshacer.
   Al revés también: si terminas uno aquí y el de Hevy de ese rato ya había entrado, queda uno solo. */
'use strict';

window.HevyClashUI = (() => {
  const TEXT = {
    hevy: ['Manda Hevy', 'El suyo sustituye al tuyo, y puedes volver al tuyo cuando quieras'],
    join: ['Juntarlos en uno', 'Con los ejercicios de los dos. Los que estén en ambos, con tus series'],
    mine: ['Manda el mío', 'El tuyo se queda como está'],
    ask: ['Preguntarme cada vez', 'Eliges antes de guardarlo'],
  };
  const mode = () => HevyClash.modeOf((S.hevy || {}).clash);
  // Los que cuentan para comparar: una carrera con su recorrido no es el mismo entreno, aunque empiece a la vez.
  const workouts = () => G.workouts.filter(w => !TracksStore.has(w.id));

  /* ---------- Ajuste ---------- */
  const settingHTML = () => `<button class="row-btn" data-hc="setting"><span>Si coincide con otro tuyo</span><small>${TEXT[mode()][0]}: toca para cambiarlo</small></button>`;
  async function pickMode() {
    const v = await actionSheet('Si un entreno de Hevy coincide con otro tuyo', HevyClash.MODES.map(m => ({ label: TEXT[m][0], sub: TEXT[m][1], value: m, on: m === mode() })));
    if (!v) return;
    S.hevy = { ...(S.hevy || {}), clash: v };
    await saveSettings();
    HevyLinkUI.render();
  }

  /* ---------- Elegir ---------- */
  const time = ms => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const about = w => `${time(w.start)} · ${fmtDur(w.end - w.start)} · ${nOf(w.exercises.length, 'ejercicio')}`;
  /* «A esa hora ya tienes…» con sus tres opciones. picked: la marcada al salir ('ask' sale como «El de Hevy»). many: de cuántos se habla. */
  function cardHTML(mine, picked, { app = 'Hevy', many = 0 } = {}) {
    const names = many ? [`Los de ${app}`, 'Juntarlos', 'Los míos'] : [`El de ${app}`, 'Juntarlos', 'El mío'], on = picked === 'ask' ? 'hevy' : picked;
    const what = many ? `${nOf(many, 'coincide', 'coinciden')} en hora con otros que ya tienes` : `A esa hora ya tienes ${mine.map(w => `«${esc(w.title)}»`).join(' y ')}`;
    return `<div class="card clash-card"><b>${what}</b><p class="sub">${many ? 'Para que no salgan repetidos, elige con cuáles te quedas.' : `${esc(mine.map(about).join(' y '))}. ¿Con cuál te quedas?`}</p>
      <div class="seg seg-small seg-block">${['hevy', 'join', 'mine'].map((m, i) => `<button data-hc-pick="${m}" class="${m === on ? 'on' : ''}" aria-pressed="${m === on}">${esc(names[i])}</button>`).join('')}</div></div>`;
  }
  const picked = el => el.querySelector('[data-hc-pick].on')?.dataset.hcPick;
  /* Con la clave no hay página donde elegir: se pregunta con un panel. Si lo cierras, se queda el tuyo. */
  async function choose(s, mine) {
    const v = await actionSheet(`«${s.title}» de Hevy coincide con ${mine.map(w => `«${w.title}»`).join(' y ')} de Tracking`, [
      { label: 'Quedarme con el de Hevy', sub: about(s), value: 'hevy' }, { label: 'Juntarlos en uno', sub: TEXT.join[1], value: 'join' }, { label: 'Quedarme con el mío', sub: mine.map(about).join(' y '), value: 'mine' }]);
    return v || 'mine';
  }

  /* ---------- Deshacer y volver ---------- */
  /* Quita el entreno que entró y devuelve los que había. */
  async function undo(id, before) {
    if (!before.some(w => w.id === id)) await DB.del('workouts', id);
    await DB.putMany('workouts', before);
    const out = new Set([id, ...before.map(w => w.id)]);
    G.workouts = G.workouts.filter(w => !out.has(w.id)).concat(before);
    gymDerive(); gymRenderAll();
  }
  /* En la página del entreno: poner la duración, si es aproximada, y volver al tuyo, si este lo sustituyó. */
  function detailHTML(w) {
    const list = w.hevyBefore || [];
    const back = list.length ? Nav.row(`data-hc="back" data-id="${esc(w.id)}"`, list.length > 1 ? 'Volver a los tuyos' : 'Volver al tuyo', `Este sustituyó a ${list.map(b => `«${esc(b.title)}»`).join(' y ')}`) : '';
    const rows = HevyTextUI.durationRow(w) + back;
    return rows && `<div class="card list-wrap">${rows}</div>`;
  }
  async function goBack(id) {
    const w = G.workouts.find(x => x.id === id), { save } = HevyClash.restore(w || {});
    if (!save.length) return;
    const names = save.map(b => `«${b.title}» (${nOf(b.exercises.length, 'ejercicio')})`).join(' y ');
    if (!(await ask({ title: '¿Volver al tuyo?', message: `Se quita este y ${save.length > 1 ? 'vuelven' : 'vuelve'} ${names}, como ${save.length > 1 ? 'estaban' : 'estaba'}.`, ok: 'Volver', cancel: 'Cancelar' }))) return;
    await undo(id, save);
    renderDetail(save[0].id);
    toast('Vuelve a estar el tuyo', { action: 'Deshacer', ms: 6000, onAction: () => putBack(w, save) });
  }
  async function putBack(w, gone) {
    for (const b of gone) if (b.id !== w.id) await DB.del('workouts', b.id);
    G.workouts = G.workouts.filter(x => !gone.some(b => b.id === x.id));
    await undo(w.id, [w]);
    renderDetail(w.id);
  }

  /* Acabas de terminar w aquí y ya había entrado el de Hevy de ese rato: se decide igual, según el ajuste. */
  async function finished(w) {
    const [h] = HevyClash.clashes(w, workouts().filter(x => x.id !== w.id && HevyClash.fromHevy(x) && !HevyClash.own(x)));
    if (!h) return;
    const wanted = HevyClash.pick(mode(), [w]), how = wanted === 'ask' ? await choose(h, [w]) : wanted;
    const { save } = HevyClash.settle(how, h, [w]);
    await HealthUI.alone(() => HevyLinkUI.store([save], [h]));
    HevyTextUI.announce({ w: save, before: [w, h], how: how === 'mine' ? 'stay' : how });
  }

  document.addEventListener('click', e => {
    const pick = e.target.closest('[data-hc-pick]'), b = e.target.closest('[data-hc]');
    if (pick) pick.parentElement.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === pick); x.setAttribute('aria-pressed', String(x === pick)); });
    if (b) (b.dataset.hc === 'back' ? goBack(b.dataset.id) : pickMode());
  });
  return { mode, workouts, settingHTML, pickMode, cardHTML, picked, choose, undo, detailHTML, finished };
})();
