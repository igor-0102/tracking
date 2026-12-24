/* Tracking · v3.15.0 · Hevy sin Hevy Pro: lee el texto que da Hevy en un entreno → Compartir → «Copiar texto».
   Lógica pura con tests; la pantalla, en hevy-text-ui.js. Forma del texto (los datos son inventados):
     Pierna
     lunes, 5 de oct de 2026 a las 18:30
     (línea en blanco)
     Sentadilla (Barra)
     Serie 1: 80.5 kg x 8
     …
     @hevyapp
     https://hevy.com/workout/AbC123
   No trae la duración. Lo que no se entiende no se pierde: queda en las notas y la pantalla avisa.
   La sesión que sale de aquí tiene la forma de hevy-api.js, y su entreno, el mismo id que daría el CSV de Hevy.
   Marcas que puede llevar un entreno guardado:
     hevyLink  su página en hevy.com (para reconocerlo aunque en Hevy le cambies el título o la hora)
     hevyEst   true si la duración es aproximada: se corrige sola cuando llegue la de Health Connect
     hevyWait  en uno que trajo Health Connect sin series: true = pedirlas en Inicio, false = aviso cerrado */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./hevy-api.js'), require('./health-import.js'), require('./hevy-clash.js'));
  else root.HevyText = factory(root.HevyApi, root.HealthImport, root.HevyClash);
})(typeof self !== 'undefined' ? self : globalThis, function (HevyApi, HealthImport, Clash) {
  'use strict';

  const MIN = 60000, LB = 0.45359237, MILE = 1609.344, YARD = 0.9144, FOOT = 0.3048;
  const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const tidOf = name => `name:${plain(name)}`;                             // el texto no trae el id del ejercicio: vale su nombre
  const clean = text => String(text || '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '');

  /* Resumen corto de un texto (FNV-1a). El id de un entreno de Hevy sale de su título y su hora: así el mismo entreno
     copiado y después importado en CSV (gym-hevy.js) es uno solo. */
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  const hidOf = (title, start) => hash(`${title}|${start}`);

  /* ---------- Fecha ---------- */
  const MONTHS = [['ene', 'jan', 'gen'], ['feb', 'fev'], ['mar', 'mrz'], ['abr', 'apr', 'avr'], ['may', 'mai', 'mag'], ['jun', 'juin', 'giu'],
    ['jul', 'juil', 'lug'], ['ago', 'aug', 'aou'], ['sep', 'set'], ['oct', 'out', 'ott', 'okt'], ['nov'], ['dic', 'dec', 'dez']];
  const monthOf = t => MONTHS.findIndex(names => names.some(n => t.startsWith(n))) + 1;
  // Cada forma → [año, mes, día]. El mes va pegado al día: así «martes» no se lee como marzo.
  const DATES = [
    [/(\d{1,2})\.?\s+(?:de\s+)?([a-z]{3,})\.?,?\s+(?:del?\s+)?(\d{4})/, m => [m[3], monthOf(m[2]), m[1]]],
    [/([a-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/, m => [m[3], monthOf(m[1]), m[2]]],
    [/(\d{4})-(\d{1,2})-(\d{1,2})/, m => [m[1], m[2], m[3]]],
    [/(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/, m => [m[3], m[2], m[1]]],
  ];
  /* «miércoles, 7 de oct de 2026 a las 19:42» o «Wednesday, Oct 7, 2026 at 7:42pm» → ms; null si falta el día o la hora. */
  function readDate(line) {
    const t = line.length > 80 ? '' : plain(line);
    for (const [re, pick] of DATES) {
      const m = t.match(re);
      if (!m) continue;
      const [y, mo, d] = pick(m).map(Number), h = t.replace(m[0], ' ').match(/(\d{1,2})\s?[:.h]\s?(\d{2})(?::\d{2})?\s*(?:([ap])\.?\s?m\b)?/);
      if (!mo || !h) continue;
      const hour = h[3] ? (Number(h[1]) % 12) + (h[3] === 'p' ? 12 : 0) : Number(h[1]), out = new Date(y, mo - 1, d, hour, Number(h[2]));
      if (out.getMonth() === mo - 1 && out.getDate() === d && hour < 24 && Number(h[2]) < 60) return out.getTime();
    }
    return null;
  }

  /* ---------- Series ---------- */
  const N = '(\\d+(?:[.,]\\d+)*)';
  // «62.5», «62,5», «1,250» (miles) y «1.234,5». En kilómetros y millas «5,250» sí son decimales.
  function num(t, small = false) {
    const dot = t.lastIndexOf('.'), comma = t.lastIndexOf(',');
    if (dot >= 0 && comma >= 0) return Number(dot > comma ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.'));
    return Number(!small && /^\d{1,3},\d{3}$/.test(t) ? t.replace(',', '') : t.replace(',', '.'));
  }
  const TYPES = [
    ['warmup', /\b(?:serie de )?(?:calentamiento|warm[\s-]?up|aquecimento|echauffement|aufwarmen|aufwarmsatz|riscaldamento)\b/],
    ['failure', /\b(?:al |to )?(?:fallo|failure|falha|echec|muskelversagen|cedimento)\b/],
    ['dropset', /\b(?:serie )?(?:drop[\s-]?set|drop|descendente)\b/],
  ];
  const LETTER = { w: 'warmup', c: 'warmup', f: 'failure', d: 'dropset' };
  function takeType(text) {
    for (const [type, re] of TYPES) if (re.test(text)) return { type, rest: text.replace(re, ' ') };
    return { type: '', rest: text };
  }
  const RPE = /@\s*\d+(?:[.,]\d+)?\s*(?:rpe|rir)?\b|\b(?:rpe|rir)\s*:?\s*\d+(?:[.,]\d+)?/g;
  const WEIGHT = new RegExp(`[+\\-\\u2212\\u2013]?\\s*${N}\\s*(kgs?|kilos?|lbs?|libras?)\\b`);
  const REPS = [new RegExp(`[x\\u00d7*]\\s*${N}(?:\\s*(?:reps?|repeticion(?:es)?))?\\b`), new RegExp(`${N}\\s*(?:reps?|repeticion(?:es)?|repeticao|repeticoes|repetitions?|wiederholung(?:en)?|wdh|ripetizion[ei])\\b`)];
  const TIMES = [[new RegExp(`${N}\\s*h(?:oras?|ours?|rs?)?\\b`), 3600], [new RegExp(`${N}\\s*(?:min(?:utos?|utes?|uten|s)?\\b|m(?=\\s*\\d+\\s*s\\b))`), 60], [new RegExp(`${N}\\s*(?:s|segs?|segundos?|secs?|seconds?|sek)\\b`), 1]];
  const CLOCK = /\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/;
  const LENGTH = new RegExp(`${N}\\s*(kms?|kilometros?|kilometers?|millas?|miles?|mi|metros?|met(?:er|re)s?|mts?|m|yards?|yardas?|yds?|pies|feet|ft)\\b`);
  const meters = (n, unit) => (/^k/.test(unit) ? n * 1000 : /^mi/.test(unit) ? n * MILE : /^y/.test(unit) ? n * YARD : /^(p|f)/.test(unit) ? n * FOOT : n);

  function readTime(t) {
    let sec = 0;
    const c = t.match(CLOCK);
    if (c) { sec = c[3] ? c[1] * 3600 + c[2] * 60 + Number(c[3]) : c[1] * 60 + Number(c[2]); t = t.replace(c[0], ' '); }
    for (const [re, k] of TIMES) { const m = t.match(re); if (m) { sec += num(m[1]) * k; t = t.replace(m[0], ' '); } }
    return { sec: Math.round(sec), rest: t };
  }
  /* «62.5 kg x 7 @ 8 rpe» → { type, kg, reps, km?, sec? }. null si algo de la línea no se entiende: mejor avisar que inventar.
     El RPE se deja fuera: Tracking no lo guarda. «+10 kg» (lastre) y «-20 kg» (ayuda) van sin signo, como en la API de Hevy. */
  function readValue(text, label = '') {
    const typed = takeType(plain(text).replace(RPE, ' ').replace(/[()[\]]/g, ' '));
    const set = { type: label || typed.type || 'normal', kg: 0, reps: 0 };
    let t = typed.rest.replace(/\b(?:bw|body\s?weight|peso corporal)\b/, ' '), found = false;
    const take = (re, fn) => { const m = t.match(re); if (!m) return; fn(m); t = t.replace(m[0], ' '); found = true; };
    take(WEIGHT, m => { set.kg = Math.round(num(m[1]) * (/^k/.test(m[2]) ? 1 : LB) * 100) / 100; });
    for (const re of REPS) if (!set.reps) take(re, m => { set.reps = Math.round(num(m[1])); });
    const time = readTime(t);
    if (time.sec) { set.sec = time.sec; t = time.rest; found = true; }
    take(LENGTH, m => { const km = Math.round(meters(num(m[1], /^(k|mi)/.test(m[2])), m[2])) / 1000; if (km > 0) set.km = km; });
    return found && !t.replace(/[\s\-\u2212\u2013\u2014\u00b7.,;|/x\u00d7*+]/g, '') ? set : null;
  }

  // «serie 3», «serie w», «w» o, si ya se ha quitado «calentamiento», «3». Otra palabra no vale: «Día 2: 45 min» es un título.
  const LABEL = /^(serie|set|satz|подход|セット|세트|组|組)?\s*(?:(\d{1,3})|([wcfd]))?$/;
  /* Línea de serie → { n, set }; { n, bad: true } si es una serie pero no se entiende; null si no es una serie. */
  function readSet(line) {
    const m = line.length > 200 ? null : line.match(/^([^:]{1,40}?)\s*:\s*(.+)$/);
    if (!m) return null;
    const label = takeType(plain(m[1]).replace(/[()[\]]/g, ' ')), at = label.rest.replace(/\s+/g, ' ').trim().match(LABEL);
    if (!at || !(at[1] || at[3] || label.type)) return null;
    const n = Number(at[2] || 0), set = readValue(m[2], label.type || LETTER[at[3]] || '');
    if (set) return { n, set };
    return at[1] ? { n, bad: true } : null;
  }

  /* ---------- Entreno ---------- */
  const LINK = /hevy\.com\/workout\/([\w-]+)/i;
  const isFooter = line => /^@hevy(app)?\b/i.test(line) || LINK.test(line);
  const isMark = line => /^super\s?-?(serie|set)\b/i.test(line);           // «Superserie 1» no es un ejercicio
  const linkOf = text => (String(text || '').match(LINK) || [])[1] || '';
  // Un entreno por enlace: si han pegado varios, cada uno es un trozo.
  const chunks = lines => lines.reduce((out, line) => { out[out.length - 1].push(line); if (LINK.test(line)) out.push([]); return out; }, [[]]);
  // Líneas sueltas → grupos separados por líneas en blanco.
  const groups = lines => lines.reduce((out, line) => { if (line) out[out.length - 1].push(line); else out.push([]); return out; }, [[]]);

  /* Cabecera (lo que va antes del primer ejercicio) → título, fecha y notas. */
  function readHeader(lines) {
    const later = lines.findIndex((l, i) => i > 0 && readDate(l) != null), at = later > 0 ? later : lines.length && readDate(lines[0]) != null ? 0 : -1;
    const rest = lines.filter((l, i) => i !== at), title = at === 0 ? '' : rest.shift();
    return { title: title || 'Entreno', start: at >= 0 ? readDate(lines[at]) : null, notes: rest };
  }
  /* Líneas de un trozo → { header, exercises, notes, unread }. `wait`: líneas que aún no sé si son un nombre o una nota. */
  function readLines(lines) {
    const out = { header: [], exercises: [], notes: [], unread: [] };
    let cur = null, last = 0, wait = [];
    function named() {                                                     // llega una serie: ¿a qué ejercicio va?
      const list = groups(wait), touching = list[0].length > 0;
      while (list.length > 1 && !list[list.length - 1].length) list.pop();
      const own = list.pop();
      if (!cur) {
        const cut = list.length ? 0 : own.findIndex(l => readDate(l) != null) + 1;   // sin líneas en blanco, el nombre va tras la fecha
        out.header = [...list.flat(), ...own.splice(0, cut)];
      } else if (list.length) { if (touching) cur.notes.push(...list.shift()); out.notes.push(...list.flat()); }
      const names = own.filter(l => !isMark(l));
      cur = { name: names[0] || 'Ejercicio', notes: names.slice(1), sets: [] };
      out.exercises.push(cur);
    }
    for (const line of lines) {
      const s = line ? readSet(line) : null;
      if (!s) { wait.push(line); continue; }
      if (wait.some(Boolean) && cur && s.n > 1 && s.n === last + 1 && !wait.includes('')) cur.notes.push(...wait);
      else if (wait.some(Boolean) || !cur) named();
      wait = []; last = s.n;
      if (s.bad) { cur.notes.push(line); out.unread.push(line); } else cur.sets.push(s.set);
    }
    const tail = groups(wait);
    if (cur && tail[0].length) cur.notes.push(...tail.shift());
    out.notes.push(...tail.flat());
    return out;
  }
  function toSession(lines) {
    const r = readLines(lines.filter(l => !isFooter(l)));
    if (!r.exercises.some(e => e.sets.length)) return null;
    const h = readHeader(r.header), lost = r.exercises.filter(e => !e.sets.length);
    const s = { title: h.title, start: h.start, end: null, at: 0, created: 0, notes: [...h.notes, ...r.notes, ...lost.flatMap(e => [e.name, ...e.notes])].join('\n'),
      exercises: r.exercises.filter(e => e.sets.length).map(e => ({ tid: tidOf(e.name), name: e.name, notes: e.notes.join('\n'), sup: null, sets: e.sets })) };
    return { s, unread: r.unread };
  }
  /* Texto copiado → { s: sesión (sin hora de fin), link, unread: [líneas], more: entrenos de más } o null si no es un entreno. */
  function parse(text) {
    const parts = chunks(clean(text).split('\n').map(l => l.trim())), read = parts.map(toSession), i = read.findIndex(Boolean);
    return i < 0 ? null : { ...read[i], link: linkOf(parts[i].join('\n')), more: read.filter(Boolean).length - 1 };
  }
  // Han copiado el enlace en vez del texto.
  const isLink = text => /^(https?:\/\/)?(www\.)?hevy\.com\/\S+$/i.test(clean(text).trim());
  /* La sesión con su hora y duración, lista para HevyApi.toWorkout. */
  const timed = (s, start, minutes) => ({ ...s, start, end: start + minutes * MIN, hid: hidOf(s.title, start) });

  /* Sesión → entreno listo para guardar (si ya había uno, lo encaja HevyClash.settle). Va sin el id de la API: si un día conectas
     Hevy Pro, hevy-api.js lo enlaza por la hora. */
  function toWorkout(s, idOf, { link = '', guess = false } = {}) {
    const { hevyId, hevyAt, ...w } = HevyApi.toWorkout(s, idOf);
    return { ...w, ...(link ? { hevyLink: link } : {}), ...(guess ? { hevyEst: true } : {}) };
  }

  /* ---------- Contra lo que ya hay ---------- */
  const { sameStart } = HevyApi;
  // El que ya tienes: por su página de Hevy, por su hora o, si aquí le cambiaste la hora, por su id.
  function already(s, workouts, link = '') {
    const id = `hevy-${hidOf(s.title, s.start)}`;
    return (link && workouts.find(w => w.hevyLink === link)) || workouts.find(w => sameStart(w, s.start)) || workouts.find(w => w.id === id) || null;
  }
  /* Los de aquí que son este mismo entreno (s, con su hora de fin): el que ya estaba y los tuyos de ese rato. Otro de Hevy, no. */
  function mineOf(s, workouts, link = '') {
    const old = already(s, workouts, link);
    return [old, ...Clash.clashes(s, workouts.filter(w => w !== old && !w.hevyLink && !w.hevyId))].filter(Boolean);
  }
  const same = (w, s) => plain(w.title) === plain(s.title) && sameStart(w, s.start) && Clash.sameSets(w, s);
  /* Entreno sin series que trajo Health Connect de ese mismo rato, o null. Hevy manda la misma hora de inicio; un reloj, casi. */
  function stubFor(s, workouts) {
    const list = workouts.filter(HevyApi.isStub);
    return list.find(w => Math.abs(w.start - s.start) <= 2 * MIN)
      || list.find(w => w.end - w.start >= 20 * MIN && s.start >= w.start - 10 * MIN && s.start <= w.end - 10 * MIN) || null;
  }

  /* Nota de Health Connect («… · 132 ppm de media · 400 kcal») o '' si no trae el pulso. */
  function pulseNote(h) {
    const [p] = HealthImport.plainSessions([], [h]);
    return p && /ppm/.test(p.note) ? p.note : '';
  }
  /* Lo que Health Connect sabe de Hevy: hora, duración y pulso, pero no las series. → entrenos que cambian: con aviso los que
     esperan sus series (hasta `days` días) y con su duración real y su pulso los pegados que la tenían aproximada. */
  function fromHealth(sessions, workouts, now, days) {
    const out = new Map();
    for (const h of sessions || []) {
      if (!h || h.app !== 'com.hevy' || !(h.end > h.start)) continue;
      const guess = workouts.find(w => w.hevyEst && sameStart(w, h.start));
      if (guess) {
        const { hevyEst, ...w } = guess, next = { ...w, end: h.end, notes: [w.notes, /ppm/.test(w.notes || '') ? '' : pulseNote(h)].filter(Boolean).join('\n') };
        out.set(w.id, Clash.own(guess) ? next : { ...next, hevySig: Clash.sig(next) });   // la duración no la has cambiado tú
        continue;
      }
      const stub = HevyApi.stubOf(h, workouts);
      if (stub && stub.hevyWait === undefined && now - stub.start < days * 86400000) out.set(stub.id, { ...stub, hevyWait: true });
    }
    return [...out.values()];
  }

  return { hash, hidOf, tidOf, readDate, readSet, parse, isLink, timed, toWorkout, already, mineOf, same, stubFor, fromHealth };
});
