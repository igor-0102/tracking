/* Tracking · v3.19.0 · nivel de fuerza de cada ejercicio y de cada músculo, en cinco medallas. Lógica pura con tests.
   Orientativo. Se compara tu 1RM estimado con tu peso y tu sexo:
   · Press de banca, sentadilla y peso muerto: umbrales nuestros, colocados con datos publicados. «Oro» en banca ronda la
     mediana de 20–29 años de las tablas del Cooper Institute (1,06 veces su peso ellos y 0,65 ellas) y «Diamante» queda
     entre un 10 y un 14 % por debajo del 10 % más fuerte de los competidores de powerlifting de 18 a 35 años, sin
     equipamiento y con control antidopaje (van den Hoek y otros, 2024: 1,95 / 2,83 / 3,25 veces su peso ellos y
     1,35 / 2,26 / 2,66 ellas en banca, sentadilla y peso muerto).
   · Los demás ejercicios: una parte de esos tres, según lo que se suele mover en cada uno. Son aproximaciones.
   · Quien pesa más no levanta en proporción: se escala con el peso elevado a 0,67.
   No baja por dejar un ejercicio: cuenta la mejor marca de siempre, con el peso que tenías entonces. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StrengthLevels = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const NAMES = Object.freeze(['Bronce', 'Plata', 'Oro', 'Platino', 'Diamante']);
  const REF = { h: 80, m: 63 }, POWER = 0.67;               // peso (kg) de referencia de cada tabla
  // Veces tu peso para llegar a Plata, Oro, Platino y Diamante. pull: remos y jalones. chin y dip: tu cuerpo + el lastre.
  const BASE = {
    bench: { h: [0.70, 1.00, 1.35, 1.75], m: [0.42, 0.65, 0.90, 1.20] },
    squat: { h: [0.95, 1.40, 1.90, 2.45], m: [0.68, 1.05, 1.50, 1.95] },
    dead: { h: [1.15, 1.70, 2.25, 2.85], m: [0.85, 1.30, 1.80, 2.30] },
    pull: { h: [0.62, 0.90, 1.22, 1.58], m: [0.42, 0.65, 0.90, 1.18] },
    chin: { h: [1.00, 1.20, 1.42, 1.70], m: [0.80, 1.00, 1.20, 1.42] },
    dip: { h: [1.05, 1.28, 1.55, 1.85], m: [0.85, 1.05, 1.25, 1.50] },
  };
  /* Qué ejercicio es, por su nombre: [patrón, base, parte de la base según el material]. Gana el primero que encaja.
     bar: barra o multipower · db: lo que pesa CADA mancuerna · machine · cable · el primero es el que se supone si no lo dice.
     null: no lleva nivel (el peso no dice nada o es de equilibrio). [él, ella] cuando la parte cambia mucho. */
  const MOVES = [
    [/pallof|plancha|plank|muneca|antebrazo|wrist|hiperext|lumbar|back extension|granjero|farmer|ergometro|rowing machine|remo indoor/, null],
    [/en banco.*fondo|fondos? en banco|bench dip/, null],
    [/(fondo|\bdips?\b).*(maquina|machine)|(maquina|machine).*(fondo|\bdips?\b)/, 'bench', { machine: 1.1 }],
    [/dominada|pull ?ups?\b|chin ?ups?\b/, 'chin', { body: 1 }],
    [/\bfondos?\b|\bdips?\b/, 'dip', { body: 1 }],
    [/press frances|skull ?crusher|rompecraneos|lying triceps/, 'bench', { bar: 0.45, db: 0.18, cable: 0.45 }],
    [/patada.*triceps|triceps.*(patada|kickback)/, 'bench', { db: 0.13, cable: 0.2 }],
    [/triceps.*(cabeza|overhead)|overhead.*triceps/, 'bench', { cable: 0.42, db: 0.36, bar: 0.42, machine: 0.6 }],
    [/(press|banca|bench).*(cerrado|estrecho|close)|close ?grip.*(bench|press)/, 'bench', { bar: 0.88, db: 0.36, machine: 0.9 }],
    [/triceps|pushdown/, 'bench', { cable: 0.52, machine: 0.75, db: 0.36, bar: 0.45 }],
    [/curl.*(femoral|pierna|isquio)|leg curl|hamstring/, 'squat', { machine: [0.46, 0.44], cable: 0.2, db: 0.2 }],
    [/predicador|preacher|scott/, 'bench', { bar: 0.4, db: 0.19, machine: 0.45, cable: 0.42 }],
    [/martillo|hammer curl/, 'bench', { db: 0.24, cable: 0.46, bar: 0.46 }],
    [/curl.*(concentrado|concentration|inclinado|incline|alterno|spider)/, 'bench', { db: 0.21, bar: 0.42, cable: 0.42 }],
    [/curl/, 'bench', { bar: 0.46, db: 0.21, cable: 0.46, machine: 0.48 }],
    [/(elevacion|raise).*lateral|lateral.*(elevacion|raise)/, 'bench', { db: 0.13, cable: 0.11, machine: 0.38 }],
    [/(elevacion|raise).*frontal|front raise/, 'bench', { db: 0.16, cable: 0.18, bar: 0.3 }],
    [/pajaro|reverse fly|rear delt|(apertura|deltoide|vuelo).*(posterior|invers|invert)/, 'bench', { db: 0.14, machine: 0.5, cable: 0.17 }],
    [/face pull/, 'bench', { cable: 0.42 }],
    [/menton|upright row/, 'bench', { bar: 0.48, db: 0.2, cable: 0.48 }],
    [/encogimiento|shrug/, 'dead', { bar: 0.75, db: 0.32, machine: 0.8, cable: 0.6 }],
    [/pec deck|contractora|butterfly/, 'bench', { machine: 0.8 }],
    [/apertura|\bfly|flies|cruce|crossover/, 'bench', { db: 0.18, machine: 0.8, cable: 0.26 }],
    [/pull ?over|straight ?arm/, 'pull', { cable: 0.45, db: 0.42, machine: 0.8, bar: 0.4 }],
    [/jalon|pulldown|pull down/, 'pull', { cable: 1, machine: 1.05 }],
    [/\bremos?\b|\brow\b/, 'pull', { bar: 1, db: 0.46, cable: 1.05, machine: 1.1 }],
    [/peso muerto.*(rumano|rigid)|rumano|romanian|\brdl\b|stiff/, 'dead', { bar: 0.76, db: 0.3 }],
    [/peso muerto|deadlift/, 'dead', { bar: 1, db: 0.36, machine: 1 }],
    [/buenos dias|good ?morning/, 'dead', { bar: 0.42 }],
    [/hip thrust|empuje de cadera|puente.*gluteo|glute bridge/, 'squat', { bar: [1.15, 1.45], machine: [1.2, 1.5], db: [0.5, 0.6] }],
    [/(patada|kickback).*(glute|trasera)|glute.*(patada|kickback)/, 'squat', { cable: 0.22, machine: 0.55 }],
    [/abduc|aduc|adduc/, 'squat', { machine: [0.62, 0.72], cable: 0.2 }],
    [/gemelo|calf|talones|pantorrilla/, 'squat', { machine: 1, bar: 0.85, db: 0.4 }],
    [/extension.*(cuadriceps|pierna)|leg extension/, 'squat', { machine: 0.62, cable: 0.25 }],
    [/hack/, 'squat', { machine: 1.15, bar: 0.75 }],
    [/prensa|press de piernas?|leg press/, 'squat', { machine: [1.95, 2] }],
    [/bulgara|split squat|zancada|lunge|subida.*cajon|step ?up/, 'squat', { db: 0.2, bar: 0.52, machine: 0.55 }],
    [/goblet|copa/, 'squat', { db: 0.38 }],
    [/(sentadilla|squat).*(frontal|front)|front squat/, 'squat', { bar: 0.8, machine: 0.85, db: 0.2 }],
    [/sentadilla|squat/, 'squat', { bar: 1, db: 0.22, machine: 1.1 }],
    [/press.*inclinado|incline.*(press|bench)|(bench|press).*incline/, 'bench', { bar: 0.8, db: 0.35, machine: 0.9, cable: 0.35 }],
    [/press.*declinado|decline.*(press|bench)|(bench|press).*decline/, 'bench', { bar: 1.05, db: 0.42, machine: 1.1, cable: 0.4 }],
    [/arnold/, 'bench', { db: 0.26 }],
    [/press.*(militar|hombro|cabeza)|(overhead|shoulder|military).*press|press.*(overhead|shoulder|military)/, 'bench', { bar: 0.62, db: 0.26, machine: 0.75, cable: 0.28 }],
    [/press.*(banca|pecho|plano|convergente|suelo)|bench press|chest press|floor press/, 'bench', { bar: 1, db: 0.4, machine: 1.05, cable: 0.4 }],
    [/crunch|abdominal.*(maquina|machine|polea|cable)/, 'bench', { cable: 0.65, machine: 0.7 }],
  ];
  const ARDS = [['db', /mancuerna|dumbbell|kettlebell|pesa rusa/], ['bar', /multipower|smith|t ?bar|landmine/], ['machine', /maquina|machine|discos|plate|palanca|lever|deck/],
    ['cable', /polea|cable|cuerda|rope/], ['bar', /barra|barbell|\bbar\b/]];
  const ONE_SIDE = /unilateral|una mano|un brazo|una pierna|a una|single|one ?(arm|leg)/;

  const clean = name => String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /* Qué movimiento es: { base, part: { h, m }, body, sign } o null si no lleva nivel. */
  function find(name) {
    const n = clean(name), row = MOVES.find(([pattern]) => pattern.test(n));
    if (!row || !row[1] || /\bbandas?\b|\bband\b|\bgomas?\b/.test(n)) return null;
    const [, base, parts] = row;
    if (parts.body) return { base, part: { h: 1, m: 1 }, body: true, sign: /asistid|assisted|contrapeso/.test(n) ? -1 : 1 };
    const told = ARDS.find(([kind, pattern]) => parts[kind] && pattern.test(n)), kind = told ? told[0] : Object.keys(parts)[0];
    const pair = [].concat(parts[kind]), half = kind !== 'db' && kind !== 'bar' && ONE_SIDE.test(n) ? 0.55 : 1;
    return { base, part: { h: pair[0] * half, m: (pair[1] || pair[0]) * half }, body: false, sign: 1 };
  }

  /* Kilos (1RM) para Plata, Oro, Platino y Diamante con ese sexo ('h' o 'm') y ese peso. */
  function limits(move, sex, bodyKg) {
    const scale = move.body ? bodyKg : REF[sex] * (bodyKg / REF[sex]) ** POWER;
    return BASE[move.base][sex].map(times => times * move.part[sex] * scale);
  }

  // Nota seguida: 3,4 = Oro y un 40 % del camino a Platino. A partir de Diamante, 5 y algo.
  function score(kg, marks) {
    const level = 1 + marks.filter(min => kg >= min).length;
    if (level > marks.length) return level + Math.min(0.99, kg / marks[marks.length - 1] - 1);
    const from = level > 1 ? marks[level - 2] : 0;
    return level + Math.min(0.99, Math.max(0, (kg - from) / (marks[level - 1] - from)));
  }
  const oneRep = (kg, reps) => (reps === 1 ? kg : kg * (1 + reps / 30));       // la misma cuenta que el resto de la app (GymCalc.e1rm)

  // Mejor 1RM de una sesión; en dominadas y fondos, con tu cuerpo dentro. 0 si no hay nada que valga.
  function bestOf(sets, move, bodyKg) {
    let best = 0;
    for (const s of sets || []) {
      if (!s || s.type === 'warmup' || !(s.reps > 0)) continue;
      const kg = move.body ? bodyKg + move.sign * (s.kg || 0) : s.kg || 0;
      if (kg > 0) best = Math.max(best, oneRep(kg, s.reps));
    }
    return best;
  }

  /* Nivel de un ejercicio con todo su historial. sessions: [{ start, sets }] · me: { sex, kg (tu peso de hoy), kgAt(ms) }.
     → { level: 1–5, score, part (0–1 hacia la siguiente), kg (1RM), need (lo que falta para la siguiente, o null),
         limits: [de Plata a Diamante], unit: 'kg' | 'reps' } o null si no se puede saber.
     Con tu cuerpo (dominadas, fondos) va todo en repeticiones seguidas sin lastre, también lo tuyo (reps; 0 = con ayuda). */
  function ofExercise(name, sessions, me) {
    const move = find(name);
    if (!move || !me || !REF[me.sex] || !(me.kg > 0)) return null;
    let top = 0, best = 0;
    for (const { start, sets } of sessions || []) {
      const body = me.kgAt(start) || me.kg, kg = bestOf(sets, move, body);
      if (!kg) continue;
      top = Math.max(top, score(kg, limits(move, me.sex, body)));
      best = Math.max(best, move.body ? (kg / body) * me.kg : kg);             // con tu cuerpo: lo mismo, llevado a tu peso de hoy
    }
    if (!best) return null;
    const now = limits(move, me.sex, me.kg), total = Math.max(top, score(best, now)), level = Math.floor(total);
    const from = level > 1 ? now[level - 2] : 0, to = now[level - 1], part = to == null ? 1 : Math.min(1, Math.max(0, (best - from) / (to - from)));
    if (!move.body) return { level, score: total, part, kg: best, need: to == null ? null : Math.max(0.5, Math.ceil((to - best) * 2) / 2), limits: now, unit: 'kg' };
    const reps = kg => 30 * (kg / me.kg - 1), mine = best < me.kg - 0.01 ? 0 : Math.max(1, Math.floor(reps(best) + 0.01)), marks = now.map(kg => Math.max(1, Math.ceil(reps(kg) - 0.01)));
    return { level, score: total, part, kg: best, reps: mine, need: to == null ? null : Math.max(1, marks[level - 1] - mine), limits: marks, unit: 'reps' };
  }

  /* Lo mejor de cada zona y de cada grupo. list: [{ …ofExercise, id, regions: [zonas principales], groups: [grupos] }] →
     { zones: { pecho: 3 }, groups: [{ name, best }] del mejor al peor }. */
  function summary(list) {
    const zones = {}, groups = new Map();
    for (const x of list) {
      for (const r of x.regions) zones[r] = Math.max(zones[r] || 0, x.level);
      for (const g of x.groups) if (!groups.has(g) || groups.get(g).score < x.score) groups.set(g, x);
    }
    return { zones, groups: [...groups].map(([name, best]) => ({ name, best })).sort((a, b) => b.best.score - a.best.score) };
  }

  return Object.freeze({ NAMES, find, limits, score, ofExercise, summary });
});
