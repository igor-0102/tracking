/* Tracking · Hevy sin Hevy Pro: en Hevy, entreno → Compartir → «Copiar texto»; aquí entra solo al abrir la app de Android
   (v3.18.0, hevy-clip-ui.js) o con «Pegar», que lo enseña antes de guardarlo (v3.15.0).
   Cómo se lee el texto y qué marcas llevan los entrenos: hevy-text.js. Si coincide con otro tuyo: hevy-clash.js.
   Se entra desde Inicio (cuando Health Connect trae un entreno de Hevy, que llega sin series), desde Entreno y desde Ajustes → Hevy. */
'use strict';

window.HevyTextUI = (() => {
  const MIN = 60000, DAYS = 7, MAX_MIN = 600, LONG = 240 * MIN, NOTICE = 8000;
  const cfg = () => S.hevy || {};
  const save = patch => { S.hevy = { ...cfg(), ...patch }; return saveSettings(); };
  // ¿Sabe hacer esto la app de Android instalada? (readClipboard y openHevy llegan con el APK 3.15.0)
  const can = method => hasPlugin(TN) && window.Capacitor.PluginHeaders.some(h => h.name === TN && (h.methods || []).some(m => m.name === method));

  /* Lo copiado → { text, at (cuándo se copió, si Android lo dice) }, o null si no se puede leer (APK anterior, navegador sin
     permiso): entonces se pega a mano. */
  async function copied() {
    try {
      if (isNative()) return can('readClipboard') ? await nativeCall(TN, 'readClipboard') : null;
      return navigator.clipboard && navigator.clipboard.readText ? { text: await navigator.clipboard.readText() } : null;
    } catch (error) { console.warn('Leer lo copiado:', error && error.message); return null; }
  }
  async function openHevy() {
    const r = await callNative(TN, 'openHevy');
    if (!r || !r.opened) toast('No encuentro Hevy en este móvil');
  }
  /* El último entreno copiado que se ha visto: así no entra otra vez al volver a la app. */
  const markOf = clip => HevyText.hash(clip.text) + (clip.at ? `@${clip.at}` : '');
  const seen = clip => save({ clip: markOf(clip) });

  /* ---------- Página 1: cómo se copia (si lo copiado no era un entreno) ---------- */
  const bar = sub => `<div class="page-bar"><button class="icon-btn" data-ht="back" aria-label="Volver">${backIcon}</button><div class="page-bar-title"><b>Pegar de Hevy</b><small>${sub}</small></div><span></span></div>`;
  const box = '<textarea id="ht-text" rows="5" aria-label="Texto copiado de Hevy" placeholder="Mantén pulsado aquí y elige «Pegar»" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><p class="fine bad" id="ht-bad" hidden>Eso no parece un entreno de Hevy.</p>';
  function stepsHTML(text) {
    const reads = text != null, auto = HevyClipUI.on(), problem = !text ? '' : HevyText.isLink(text) ? 'Has copiado el enlace. Hace falta el texto:' : 'Lo último que has copiado no es un entreno de Hevy.';
    const button = (act, label, main) => `<button class="btn ${main ? 'btn-primary btn-big' : 'btn-ghost'} btn-block" data-ht="${act}">${label}</button>`;
    const paste = reads ? button('paste', 'Pegar', !auto) : box, hevy = can('openHevy') ? button('hevy', 'Abrir Hevy', auto) : '';
    return `${bar('Gratis, sin Hevy Pro')}<div class="page-body">
      ${problem ? `<p><b>${problem}</b></p>` : ''}
      <ol class="run-steps"><li>En Hevy, abre el entreno y toca <b>Compartir</b>.</li><li>Elige <b>Copiar texto</b>.</li><li>${auto ? 'Vuelve a Tracking: <b>entra solo</b>.' : `Vuelve aquí y ${reads ? 'toca <b>Pegar</b>' : 'pégalo en el cuadro'}.`}</li></ol>
      ${auto ? '<p class="fine">Hazlo antes de una hora: después, Android borra lo copiado.</p>' : ''}
      ${auto ? hevy + paste : paste + hevy}
      ${reads ? `<details class="ht-manual"><summary>Pegarlo a mano</summary>${box}</details>` : ''}</div>`;
  }

  /* ---------- Página 2: el entreno, antes de guardarlo ---------- */
  // La duración no viene en el texto: la del que ya tenías, la de Health Connect, la de tus últimos entrenos con ese título o una hora.
  function duration(s, old, stub) {
    const mins = ms => Math.max(1, Math.round(ms / MIN));
    if (old && old.end - old.start <= MAX_MIN * MIN) return { minutes: mins(old.end - old.start), guess: !!old.hevyEst, why: '' };
    if (stub) return { minutes: mins(stub.end - s.start), guess: false, why: 'De Health Connect' };
    const alike = G.workouts.filter(w => w.source !== 'health' && !w.hevyEst && norm(w.title) === norm(s.title)).map(w => ({ ...w, routineId: 1 }));
    return { minutes: RoutineDuration.estimate(alike, 1) || 60, guess: true, why: cfg().hc ? 'Se corrige sola con Health Connect' : 'Hevy no la copia: pon la tuya' };
  }
  /* Qué va a pasar con lo copiado. old: ya lo tienes; mine: los de aquí que son ese mismo entreno (old, el primero) y mode, con
     cuál se queda; stub: el de Health Connect sin series, que se sustituye. */
  function prepare(read, start = read.s.start) {
    const s = { ...read.s, start }, all = HevyClashUI.workouts(), map = { ...(cfg().map || {}) };
    const old = start == null ? null : HevyText.already(s, all, read.link), stub = start == null || old ? null : HevyText.stubFor(s, all);
    const time = duration(s, old, stub), mine = start == null ? [] : HevyText.mineOf(HevyText.timed(s, start, time.minutes), all, read.link);
    // Coincide con uno tuyo del que sí se sabe cuándo acabó: mejor eso que una duración aproximada.
    const real = time.guess && !old && mine.find(w => !w.hevyEst && w.end - start <= LONG);
    if (real) Object.assign(time, { minutes: Math.max(1, Math.round((real.end - start) / MIN)), guess: false, why: 'La del que ya tenías' });
    return { read, s, old, same: !!old && mine.length === 1 && HevyText.same(old, s), stub, mine, mode: HevyClash.pick(HevyClashUI.mode(), mine), map, ex: HevyApi.matchExercises([s], map, G.exercises), ...time };
  }
  const time = ms => new Date(ms).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const day = ms => (localISO(ms) === todayISO() ? 'hoy' : fmtWDate(ms));
  const yours = x => !x.same && x.mine.some(HevyClash.own);             // coincide con uno que es tuyo: hay que elegir
  function warnHTML({ unread, more }) {
    const one = unread.length === 1;
    return `${unread.length ? `<p class="bad">No he entendido ${one ? 'esta línea' : 'estas líneas'}: ${esc(unread.slice(0, 5).join(' · '))}. ${one ? 'Se guarda' : 'Se guardan'} en las notas.</p>` : ''}
      ${more ? '<p class="bad">Has copiado varios entrenos: este es el primero. Pega los demás de uno en uno.</p>' : ''}`;
  }
  function formHTML(x) {
    const when = x.s.start == null ? '' : `${localISO(x.s.start)}T${time(x.s.start)}`;
    return `${yours(x) ? HevyClashUI.cardHTML(x.mine, x.mode) : ''}
      <div class="card form-card">${x.read.s.start == null ? `<label class="field"><span>Día y hora</span><input type="datetime-local" id="ht-when" class="date-inline ht-when" value="${when}"></label>` : ''}
        <label class="field"><span>Duración${x.why ? `<small class="sub ht-why">${x.why}</small>` : ''}</span><span class="input-unit"><input id="ht-min" type="text" inputmode="numeric" autocomplete="off" value="${x.minutes}"><em>min</em></span></label></div>
      ${HevyLinkUI.matchHTML(x.ex.filter(e => e.how === 'similar'))}
      <button class="btn btn-primary btn-block btn-big" data-ht="save">${x.old && !yours(x) ? 'Actualizar' : 'Guardar entreno'}</button>`;
  }
  function listHTML({ s, ex }) {
    const fresh = new Set(ex.filter(e => e.how === 'new').map(e => e.tid)), sets = e => e.sets.map(x => fmtSet(x).replace(/ · /g, ', ')).join(' · ');
    return `<div class="card">${s.exercises.map(e => `<div class="ht-ex"><b>${esc(e.name)}${fresh.has(e.tid) ? ' <span class="ht-new">nuevo</span>' : ''}</b><small>${esc(sets(e))}</small></div>`).join('')}</div>`;
  }
  function reviewHTML(x) {
    const s = x.s, sets = s.exercises.reduce((n, e) => n + e.sets.length, 0), known = x.same ? 'Ya tienes este entreno.' : x.old && !yours(x) ? 'Ya lo tienes, pero lo copiado es distinto.' : '';
    return `${bar(x.same ? 'Ya está en Tracking' : 'Revísalo y guárdalo')}<div class="page-body">
      <div class="card"><div class="quick-val">${esc(s.title)}</div><p class="sub">${s.start == null ? '' : `${cap(day(s.start))} · ${time(s.start)} · `}${nOf(s.exercises.length, 'ejercicio')} · ${nOf(sets, 'serie')}</p>
        ${known ? `<p><b>${known}</b></p>` : ''}</div>
      ${warnHTML(x.read)}
      ${x.same ? `<button class="btn btn-primary btn-block btn-big" data-ht="view">Ver entreno</button><button class="btn btn-ghost btn-block" data-ht="paste">Pegar otro</button><p class="fine">Para traer otro, cópialo antes en Hevy: Compartir → Copiar texto.</p>` : formHTML(x)}
      ${listHTML(x)}<div style="height:40px"></div></div>`;
  }

  /* ---------- Guardar (también lo usa hevy-clip-ui.js) ---------- */
  /* x: lo preparado; mode: con cuál se queda si coincide con otro tuyo. → { w: el que queda, before: los que había, how }. */
  async function keep(x, minutes, mode) {
    const mine = mode === 'mine', s = HevyLinkUI.joinNotes(HevyText.timed(x.s, x.s.start, minutes), x.stub), stubs = x.stub && !mine ? [x.stub] : [];
    const w = HevyText.toWorkout(s, mine ? e => e.tid : HevyLinkUI.finder(x.map), { link: x.read.link, guess: x.guess && minutes === x.minutes });
    w.routineId = HevyLinkUI.routineOf(w);
    const { save: kept, drop } = HevyClash.settle(mode, w, x.mine), how = !x.mine.length ? 'new' : x.mine.some(HevyClash.own) || mine ? mode : 'update';
    await HevyLinkUI.store([kept], [...drop, ...stubs]);
    await save({ map: x.map });
    return { w: kept, before: [...x.mine, ...stubs], how };
  }
  const SAID = { new: 'Entreno de Hevy guardado', update: 'Entreno de Hevy actualizado', hevy: 'El de Hevy sustituye al tuyo', join: 'El de Hevy y el tuyo, juntos en uno', mine: 'Coincide con uno tuyo: se queda el tuyo', stay: 'Coincide con uno de Hevy: se queda el tuyo' };
  function announce({ w, before, how }) {
    const back = async () => { await HealthUI.alone(() => HevyClashUI.undo(w.id, before)); toast('Deshecho'); };
    toast(SAID[how], { ms: NOTICE, action: 'Ver', onAction: () => openWorkoutDetail(w.id), ...(how === 'mine' ? {} : { second: 'Deshacer', onSecond: back }) });
    // Por si Health Connect ya sabe la duración. Cuando se vaya el aviso, para no taparlo con otro.
    if (w.hevyEst && HealthUI.steps().connected) setTimeout(() => HealthUI.sync({ quiet: true }), NOTICE);
  }
  // Lo escrito → minutos, o 0 si no vale.
  const minutesOf = text => { const n = Math.round(Number(String(text).replace(',', '.'))); return n >= 1 && n <= MAX_MIN ? n : 0; };
  async function submit(pg, x) {
    const minutes = minutesOf(pg.el.querySelector('#ht-min').value);
    if (x.s.start == null) return toast('Pon el día y la hora del entreno');
    if (!minutes) return toast('Pon la duración en minutos');
    HevyLinkUI.readMatch(pg.el, x.ex, x.map);
    const r = await HealthUI.alone(() => {
      const now = { ...prepare(x.read, x.s.start), map: x.map };        // mientras lo mirabas puede haber llegado algo de Health Connect
      return keep(now, minutes === x.minutes ? now.minutes : minutes, HevyClashUI.picked(pg.el) || x.mode);
    });
    popLayer();
    return announce(r);
  }

  /* ---------- La duración, si entró con una aproximada: en la página del entreno ---------- */
  const durationRow = w => (w.hevyEst ? Nav.row(`data-ht-min="${esc(w.id)}"`, 'Duración aproximada', `Hevy no la copia: ${cfg().hc ? 'se corrige sola con Health Connect, o ponla tú' : 'toca para poner la tuya'}`) : '');
  async function askMinutes(id) {
    const w = G.workouts.find(x => x.id === id), text = w && await promptText('¿Cuántos minutos duró?', String(Math.round((w.end - w.start) / MIN)), 'numeric');
    if (text == null) return null;
    const minutes = minutesOf(text), { hevyEst, ...rest } = w, next = { ...rest, end: w.start + minutes * MIN };
    if (!minutes) return toast('Pon la duración en minutos');
    await patch([HevyClash.own(w) ? next : { ...next, hevySig: HevyClash.sig(next) }]);      // sigue siendo el de Hevy, tal como vino
    return renderDetail(id);
  }

  /* ---------- Abrir ---------- */
  let page = null;                                                     // la página abierta: una sola a la vez
  function show(pg, clip) {
    const read = clip && clip.text ? HevyText.parse(clip.text) : null;
    pg.clip = clip;
    pg.x = read && prepare(read);
    pg.el.innerHTML = read ? reviewHTML(pg.x) : stepsHTML(clip && clip.text);
    if (read) seen(clip);
  }
  async function tap(pg, b) {
    const act = b.dataset.ht;
    if (act === 'back') return popLayer();
    if (act === 'hevy') return openHevy();
    if (act === 'paste') {
      const clip = await copied();
      return clip && pg.clip && clip.text === pg.clip.text ? toast('Sigue copiado lo mismo. Cópialo otra vez en Hevy') : show(pg, clip);
    }
    if (act === 'view') { const { id } = pg.x.old; popLayer(); return setTimeout(() => openWorkoutDetail(id), 300); }
    b.disabled = true;
    try { await submit(pg, pg.x); } catch (error) { toast('No se pudo guardar el entreno'); console.warn('Guardar el entreno pegado:', error); }
    b.disabled = false;
    return null;
  }
  function listen(pg) {
    pg.el.addEventListener('click', e => { const b = e.target.closest('[data-ht]'); if (b) tap(pg, b); });
    pg.el.addEventListener('input', e => {                             // pegado a mano: sigue solo en cuanto es un entreno
      if (e.target.id !== 'ht-text') return;
      if (HevyText.parse(e.target.value)) show(pg, { text: e.target.value });
      else pg.el.querySelector('#ht-bad').hidden = !e.target.value.trim();
    });
    pg.el.addEventListener('change', e => {
      const start = e.target.id === 'ht-when' ? new Date(e.target.value).getTime() : NaN;
      if (start) { pg.x = prepare(pg.x.read, start); pg.el.innerHTML = reviewHTML(pg.x); }
    });
  }
  let opening = false;                                                // dos toques seguidos: una sola página
  /* given: lo copiado, si ya se ha leído (hevy-clip-ui.js). */
  async function open(given = null) {
    if (opening) return null;
    opening = true;
    const clip = given || await copied();
    opening = false;
    if (!page) {
      page = openPage();
      page.onClose = () => { page = null; };
      listen(page);
    }
    show(page, clip);
    return page;
  }
  /* La página de cómo se copia está abierta: si el entreno entra solo, ya no hace falta. */
  const waitingFor = () => !!page && !page.x;
  const closeSteps = () => { if (waitingFor()) popLayer(); };

  /* ---------- Inicio y Entreno ---------- */
  // Si a esa hora hay otro entreno con sus series, no falta nada.
  const waiting = () => (cfg().key ? [] : G.workouts.filter(w => w.hevyWait && HevyApi.isStub(w) && Date.now() - w.start < DAYS * 864e5 && !HevyClash.clashes(w, G.workouts).length));
  function homeHTML() {
    const [w, ...more] = waiting(), auto = HevyClipUI.on();
    if (!w) return '';
    const button = (attr, label, main) => `<button class="btn btn-small ${main ? 'btn-primary' : 'btn-secondary'}" ${attr}>${label}</button>`;
    const paste = button('data-ht-paste', 'Pegar', !auto), hevy = can('openHevy') ? button('data-ht-hevy', 'Abrir Hevy', auto) : '';
    return `<div class="card backup-nudge"><span class="bn-ico" aria-hidden="true">🏋️</span><span class="bn-text"><b>Faltan las series de tu entreno de Hevy</b><small>${esc(w.title)} · ${day(w.start)}${more.length ? ` (y ${more.length} más)` : ''}. En Hevy: Compartir → Copiar texto${auto ? ', y vuelve' : ''}.</small></span>
      <button class="icon-btn icon-btn-sm" data-ht-hide aria-label="Ocultar este aviso">✕</button>
      <span class="bn-go ht-go">${auto ? hevy + paste : paste + hevy}</span></div>`;
  }
  // En Entreno, solo si usas Hevy (y no llegan solos con Hevy Pro).
  const usesHevy = () => !cfg().key && G.workouts.some(w => w.hevyWait != null || HevyClash.fromHevy(w));
  const buttonHTML = () => (usesHevy() ? '<button class="btn btn-ghost btn-block" data-ht-paste>Pegar entreno de Hevy</button>' : '');

  async function patch(list) {
    if (!list.length) return;
    await DB.putMany('workouts', list);
    const by = new Map(list.map(w => [w.id, w]));
    G.workouts = G.workouts.map(w => by.get(w.id) || w);
    gymDerive(); gymRenderAll();
  }
  const hide = () => patch(waiting().map(w => ({ ...w, hevyWait: false })));
  /* La llama health-ui.js con lo que acaba de leer de Health Connect. */
  async function fromHealth(sessions) {
    if (!cfg().hc && (sessions || []).some(h => h && h.app === 'com.hevy')) await save({ hc: true });
    await patch(HevyText.fromHealth(sessions, G.workouts, Date.now(), DAYS));
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ht-paste], [data-ht-hevy], [data-ht-hide], [data-ht-min]');
    if (!b) return;
    if ('htPaste' in b.dataset) open(); else if ('htHevy' in b.dataset) openHevy(); else if ('htMin' in b.dataset) askMinutes(b.dataset.htMin); else hide();
  });
  return { can, open, waitingFor, closeSteps, markOf, seen, prepare, keep, announce, usesHevy, durationRow, homeHTML, buttonHTML, fromHealth };
})();
