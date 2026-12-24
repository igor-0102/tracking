/* Tracking · v3.14.0 · Ajustes → Hevy: pegar la clave una vez y los entrenos llegan solos (solo lectura).
   Lógica en hevy-api.js y, si un entreno coincide con otro tuyo, en hevy-clash.js. Las llamadas van por el cliente nativo de la
   app Android (el navegador no puede hablar con Hevy).
   S.hevy = { key, user, last, lastSummary, map: { ejercicio de Hevy: ejercicio de aquí }, removed: [ids borrados en Hevy],
              seen: [ids de la última lectura: si aquí ya no están, es que los borraste tú y no vuelven],
              clash: quién manda (hevy-clash.js), auto y clip (hevy-clip-ui.js), noRoutine (workout-routine-ui.js) }.
   La clave se guarda en este móvil: no va en la copia que exporta Tracking (backup.js) ni sale en ningún mensaje.
   Sin Hevy Pro, los entrenos se pegan como texto (hevy-text-ui.js), que comparte con esta pantalla el guardado y `map`. */
'use strict';

window.HevyLinkUI = (() => {
  const HTTP = 'CapacitorHttp', HOUR = 3600e3;
  const mock = () => window.__hevyMock;                       // simulación para probar en el navegador
  const available = () => !!mock() || hasPlugin(HTTP);
  const cfg = () => S.hevy || {};
  const save = patch => { S.hevy = { ...cfg(), ...patch }; return saveSettings(); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let busy = '';

  /* ---------- Llamadas ---------- */
  async function get(url, key = cfg().key) {
    for (let i = 0; ; i++) {
      const r = mock() ? await mock()(url, key) : await nativeCall(HTTP, 'request', { url, method: 'GET', headers: { 'api-key': key, accept: 'application/json' }, responseType: 'json', connectTimeout: 15000, readTimeout: 30000 });
      if (r.status === 429 && i < 3) { await wait(2000 * 2 ** i); continue; }
      if (r.status === 404) return null;                      // no hay más páginas
      const text = HevyApi.problem(r.status);
      if (text) throw Object.assign(new Error(text), { hevy: true });
      return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    }
  }
  const say = error => { toast(error && error.hevy ? error.message : 'No se pudo hablar con Hevy. ¿Tienes internet?', { ms: 5000 }); console.warn('Hevy:', error && error.message); };
  // Todas las páginas de una lista. onPage(página, total) para enseñar el progreso.
  async function pages(urlOf, field, onPage) {
    const out = [];
    for (let page = 1, total = 1; page <= total; page++) {
      const r = await get(urlOf(page));
      if (!r) break;
      out.push(...(r[field] || []));
      total = Number(r.page_count) || 1;
      onPage?.(page, total);
    }
    return out;
  }

  /* ---------- Guardar (también lo usan hevy-text-ui.js y gym-hevy.js) ---------- */
  const joinNotes = (s, stub) => (stub && /ppm/.test(stub.notes || '') ? { ...s, notes: [s.notes, stub.notes].filter(Boolean).join('\n') } : s);
  const routineOf = w => (WorkoutRoutine.find(w, G.routines) || {}).id || null;
  /* map: qué ejercicio tuyo es cada uno de Hevy; los que falten se crean con el nombre de Hevy. */
  const finder = map => e => { if (!map[e.tid] || !exById.has(map[e.tid])) map[e.tid] = findOrCreateExercise(e.name).id; return map[e.tid]; };
  /* Has unido dos ejercicios tuyos: lo que llegue de Hevy del que desaparece va al otro (si no, se crearía otra vez). */
  function moveExercise(from, to) {
    const map = { ...(cfg().map || {}), [HevyText.tidOf(exName(from))]: to };
    for (const tid of Object.keys(map)) if (map[tid] === from) map[tid] = to;
    return save({ map });
  }
  /* Guarda esos entrenos y quita los que sustituyen (nunca uno de los que acaba de guardar). */
  async function store(list, gone) {
    const kept = new Set(list.map(w => w.id)), out = new Set([...kept, ...gone.map(w => w.id)]);
    await DB.putMany('exercises', G.exercises);
    await DB.putMany('workouts', list);
    for (const id of out) if (!kept.has(id)) await DB.del('workouts', id);
    G.workouts = G.workouts.filter(w => !out.has(w.id)).concat(list);
    gymDerive(); gymRenderAll();
  }
  /* modeOf(s): con cuál se queda si coincide con otro tuyo. */
  async function apply(p, map, modeOf) {
    const list = p.link.map(({ s, w }) => HevyApi.linked(s, w)), gone = [];
    for (const { s, stub = null, mine = [] } of [...p.add, ...p.change.map(c => ({ s: c.s, mine: [c.w] })), ...p.clash]) {
      const mode = HevyClash.pick(modeOf(s), mine), w = HevyApi.toWorkout(joinNotes(s, stub), mode === 'mine' ? e => e.tid : finder(map));
      w.routineId = routineOf(w);
      const r = HevyClash.settle(mode, w, mine);
      list.push(r.save); gone.push(...r.drop, ...(stub && mode !== 'mine' ? [stub] : []));
    }
    await store(list, gone);
    await save({ map });
  }
  const summary = p => [p.add.length && nOf(p.add.length, 'entreno nuevo', 'entrenos nuevos'), p.change.length && nOf(p.change.length, 'cambiado', 'cambiados'),
    p.clash.length && nOf(p.clash.length, 'coincidía con otro tuyo', 'coincidían con otros tuyos')].filter(Boolean).join(' · ') || 'Nada nuevo';
  const incoming = p => [...p.add, ...p.change, ...p.clash].map(x => x.s);

  /* ---------- Conectar ---------- */
  const bar = title => `<div class="page-bar"><button class="icon-btn" data-hv="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>${title}</b><small>Solo se lee: en Hevy no se cambia nada</small></div><span></span></div>`;
  function openConnect() {
    const pg = openPage();
    pg.el.innerHTML = `${bar('Conectar con Hevy')}<div class="page-body">
      <p>Tus entrenos de Hevy llegarán solos a Tracking, con sus series, kilos y repeticiones.</p>
      <ol class="run-steps"><li>Hace falta <b>Hevy Pro</b>: Hevy solo da la clave a esas cuentas.</li><li>Entra en <b>hevy.com</b> → Ajustes (Settings) → <b>Developer</b> y crea tu clave (API key).</li><li>Cópiala y pégala aquí.</li></ol>
      <div class="card form-card"><label class="field"><span>Clave</span><input id="hv-key" class="hv-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Pega tu clave"></label></div>
      <button class="btn btn-primary btn-block btn-big" data-hv="save">Conectar</button>
      <p class="fine">La clave es como una contraseña: se guarda en este móvil, no va en el archivo de copia que exportas y puedes anularla en hevy.com cuando quieras.</p>
      <p class="fine">¿Sin Hevy Pro? No necesitas la clave: usa «Pegar un entreno».</p></div>`;
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-hv]');
      if (!b) return;
      if (b.dataset.hv === 'back') return popLayer();
      const key = HevyApi.cleanKey(pg.el.querySelector('#hv-key').value);
      if (!key) return toast('Esa clave no parece completa');
      b.disabled = true; b.textContent = 'Comprobando…';
      if (await check(key)) { popLayer(); setTimeout(firstLoad, 300); } else { b.disabled = false; b.textContent = 'Conectar'; }
    });
  }
  async function check(key) {
    try {
      const r = await get(HevyApi.url.user(), key), user = (r && (r.data || r)) || {};
      await save({ key, user: String(user.username || user.name || '') });
      return true;
    } catch (error) { say(error); return false; }
  }

  /* ---------- Primera carga: se enseña lo que va a entrar antes de guardar ---------- */
  async function firstLoad() {
    if (busy) return;
    const started = Date.now();
    busy = 'Leyendo tus entrenos…'; render();
    try {
      const list = await pages(HevyApi.url.workouts, 'workouts', (n, total) => { busy = `Leyendo tus entrenos… ${n} de ${total}`; render(); });
      busy = ''; render();
      review(list.map(HevyApi.toSession).filter(Boolean), started);
    } catch (error) { busy = ''; render(); say(error); }
  }
  /* Lo que hay que mirar de los ejercicios: los que se parecen a uno tuyo (con interruptor) y los nuevos. */
  function matchHTML(ex) {
    const same = ex.filter(x => x.how === 'similar'), fresh = ex.filter(x => x.how === 'new');
    return `${same.length ? `<h3 class="section-title">¿Son el mismo ejercicio?</h3><p class="fine">Hevy los llama de otra forma. Deja marcados los que sean iguales; los demás se crean aparte.</p>
      <div class="card list-wrap">${same.map(x => `<label class="check-row"><input type="checkbox" class="switch" data-hv-same="${esc(x.tid)}" checked><span>${esc(x.name)}<small class="accent">→ ${esc(exName(x.exId))}</small></span></label>`).join('')}</div>` : ''}
      ${fresh.length ? `<h3 class="section-title">Ejercicios nuevos</h3><p class="fine">Se crean con el nombre de Hevy: ${esc(fresh.slice(0, 12).map(x => x.name).join(', '))}${fresh.length > 12 ? ` y ${fresh.length - 12} más` : ''}.</p>` : ''}`;
  }
  function readMatch(el, ex, map) {
    const no = new Set([...el.querySelectorAll('[data-hv-same]')].filter(i => !i.checked).map(i => i.dataset.hvSame));
    for (const x of ex) if (x.exId && !no.has(x.tid)) map[x.tid] = x.exId;
  }
  function reviewHTML(p, ex) {
    const had = p.link.length + p.change.length, clash = p.clash.filter(c => HevyClash.undecided(c.mine)).length;
    return `${bar('Entrenos de Hevy')}<div class="page-body"><div class="card"><div class="quick-val">${nOf(p.add.length, 'entreno nuevo', 'entrenos nuevos')}</div>
        <p class="sub">${had ? `${nOf(had, 'ya lo tenías', 'ya los tenías')} en Tracking: se enlazan, no se repiten.` : clash ? '' : 'Ninguno está todavía en Tracking.'}</p></div>
      ${clash ? HevyClashUI.cardHTML([], HevyClashUI.mode(), { many: clash }) : ''}
      ${matchHTML(ex)}
      <button class="btn btn-primary btn-block btn-big" data-hv="go">${p.add.length ? `Añadir ${nOf(p.add.length, 'entreno')}` : 'Enlazar y terminar'}</button><div style="height:40px"></div></div>`;
  }
  function review(sessions, started) {
    const plan = () => HevyApi.plan(sessions, HevyClashUI.workouts()), p = plan(), map = { ...HevyApi.learn(p.link), ...(cfg().map || {}) };
    const ex = HevyApi.matchExercises(incoming(p), map, G.exercises), pg = openPage();
    pg.el.innerHTML = reviewHTML(p, ex);
    pg.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-hv]');
      if (!b) return;
      if (b.dataset.hv === 'back') return popLayer();
      b.disabled = true; b.textContent = 'Guardando…';
      readMatch(pg.el, ex, map);
      try {
        const mode = HevyClashUI.picked(pg.el) || 'hevy';
        await HealthUI.alone(() => apply(plan(), map, () => mode));
        await save({ last: started, lastSummary: summary(p), seen: sessions.slice(0, HevyApi.PAGE).map(s => s.hid) });
        popLayer(); render(); toast(`Hevy: ${summary(p)}`);
      } catch (error) { b.disabled = false; b.textContent = 'Reintentar'; toast('No se pudieron guardar los entrenos'); console.warn('Guardar entrenos de Hevy:', error); }
    });
  }

  /* ---------- Después: solo lo que ha cambiado ---------- */
  /* Con «Preguntarme cada vez»: con cuál quedarse en cada caso → Map(hid → modo), o null si ahora no se puede (hay algo abierto). */
  const toAsk = c => HevyClash.pick(HevyClashUI.mode(), c.mine) === 'ask';
  async function askEach(list) {
    const out = new Map();
    for (const { s, mine } of list.filter(toAsk)) {
      if (layers.length || dialogDone) return null;
      out.set(s.hid, await HevyClashUI.choose(s, mine));
    }
    return out;
  }
  async function sync({ quiet = false } = {}) {
    const c = cfg();
    if (busy || !available() || !c.key) return;
    if (!c.last) { if (!quiet) firstLoad(); return; }
    const started = Date.now();
    busy = 'Trayendo…'; render();
    try {
      const { sessions, deleted } = HevyApi.readEvents(await pages(n => HevyApi.url.events(n, c.last - HevyApi.OVERLAP_MS), 'events'));
      const plan = () => HevyApi.plan(sessions, HevyClashUI.workouts(), { since: c.last, seen: c.seen }), asked = await askEach(plan().clash);
      const p = await HealthUI.alone(async () => {
        const now = plan(), map = { ...(c.map || {}), ...HevyApi.learn(now.link) };
        if (!asked) now.clash = now.clash.filter(x => !toAsk(x));      // esos, la próxima vez
        for (const x of HevyApi.matchExercises(incoming(now), map, G.exercises)) if (x.exId) map[x.tid] = x.exId;
        if (now.link.length || incoming(now).length) await apply(now, map, s => (asked && asked.get(s.hid)) || HevyClashUI.mode());
        return now;
      });
      const removed = [...new Set([...(c.removed || []), ...deleted])].filter(id => G.workouts.some(w => w.hevyId === id));
      await save({ last: asked ? started : c.last, lastSummary: summary(p), removed, seen: sessions.filter(s => asked || G.workouts.some(w => w.hevyId === s.hid)).map(s => s.hid) });
      if (!quiet || p.add.length || p.clash.length) toast(`Hevy: ${summary(p)}`);
    } catch (error) { if (quiet) console.warn('Hevy:', error && error.message); else say(error); }
    busy = ''; render();
  }
  // Lo borrado en Hevy no se borra aquí sin preguntar.
  async function reviewRemoved() {
    const list = G.workouts.filter(w => (cfg().removed || []).includes(w.hevyId)), names = list.slice(0, 5).map(w => `${w.title} (${fmtWDate(w.start)})`).join(', ');
    if (!list.length) return save({ removed: [] });
    if (await ask({ title: 'Borrados en Hevy', message: `${names}${list.length > 5 ? ` y ${list.length - 5} más` : ''}. ¿Borrar también de Tracking?`, ok: 'Borrar aquí', cancel: 'Conservar', danger: true })) {
      for (const w of list) await DB.del('workouts', w.id);
      G.workouts = G.workouts.filter(w => !list.includes(w)); gymDerive(); gymRenderAll(); toast(`${nOf(list.length, 'entreno borrado', 'entrenos borrados')}`);
    }
    await save({ removed: [] });
    return render();
  }
  async function disconnect() {
    if (!(await ask({ title: '¿Desconectar Hevy?', message: 'Se borra la clave de este móvil. Los entrenos que ya han llegado se quedan.', ok: 'Desconectar', cancel: 'Cancelar', danger: true }))) return;
    const { key, user, last, lastSummary, removed, seen, ...rest } = cfg();
    S.hevy = rest;
    await saveSettings();
    render(); toast('Hevy desconectado');
  }

  /* ---------- Tarjeta ---------- */
  function boxHTML() {
    const c = cfg(), row = (act, title, sub, cls = '') => `<button class="row-btn${cls}" data-hevy="${act}" ${busy ? 'disabled' : ''}><span>${title}</span><small>${sub}</small></button>`;
    if (!c.key) return `${HevyClipUI.settingHTML()}<button class="row-btn" data-ht-paste><span>Pegar un entreno</span><small>Gratis: en Hevy, Compartir → Copiar texto, y aquí lo pegas</small></button>
      <button class="row-btn" data-action="import-file"><span>Traer todo mi historial</span><small>Gratis: el archivo CSV que exportas desde Hevy</small></button>
      ${HevyClashUI.settingHTML()}
      ${available() ? row('connect', 'Conectar con Hevy Pro', 'Si pagas Hevy Pro, tus entrenos llegan solos') : ''}`;
    const n = (c.removed || []).length;
    return `${row('sync', busy ? esc(busy) : c.last ? 'Traer ahora' : 'Traer mis entrenos', c.last ? `Última vez: ${esc(fmtD(F.dayMonYear, localISO(c.last)))} · ${esc(c.lastSummary || '')} · se mira solo al abrir la app` : 'Falta la primera carga: verás lo que entra antes de guardarlo')}
      ${n ? row('removed', `${nOf(n, 'entreno borrado', 'entrenos borrados')} en Hevy`, 'Aquí siguen: toca para decidir') : ''}
      ${HevyClashUI.settingHTML()}
      ${row('off', 'Desconectar Hevy', c.user ? `Conectado como ${esc(c.user)}` : 'Conectado', ' danger')}`;
  }
  function render() {
    const c = cfg(), box = document.getElementById('hevy-box'), state = document.getElementById('hevy-state');
    if (box) box.innerHTML = boxHTML();
    if (state) state.textContent = c.key ? `Conectado${c.user ? ` como ${c.user}` : ''}` : 'Trae tus entrenos, también gratis';
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-hevy]');
    if (!b) return;
    ({ connect: openConnect, sync: () => sync(), removed: reviewRemoved, off: disconnect })[b.dataset.hevy]?.();
  });
  // Al abrir la app y al volver a ella, como mucho una vez cada hora y solo si hay internet.
  const auto = () => { if (cfg().last && navigator.onLine !== false && Date.now() - cfg().last > HOUR) sync({ quiet: true }); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') whenReady(auto); });
  window.addEventListener('load', () => setTimeout(() => whenReady(auto), 2500));
  return { render, sync, firstLoad, joinNotes, routineOf, finder, moveExercise, store, matchHTML, readMatch };
})();
