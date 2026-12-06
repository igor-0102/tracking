/* Tracking · busca en el banco de fotos (exercise-bank.js) el ejercicio que más se parece a un nombre.
   Entiende nombres de Hevy en inglés («Bench Press (Barbell)») y en español («Press de Banca (Barra)»):
   traduce las palabras al inglés, separa el material y compara las palabras que quedan. Lógica pura con tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExerciseBankMatch = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // Frases antes que palabras sueltas (español → inglés).
  const PHRASES = [
    ['peso muerto', 'deadlift'], ['press frances', 'skullcrusher'], ['remo al menton', 'upright row'], ['de pie', 'standing'],
    ['sentadilla bulgara', 'split squat'], ['curl femoral', 'leg curl'], ['extension de cuadriceps', 'leg extension'],
    ['extension cuadriceps', 'leg extension'], ['prensa de piernas', 'leg press'], ['prensa', 'leg press'],
    ['saltar a la cuerda', 'rope jumping'], ['saltar cuerda', 'rope jumping'], ['cuerda para saltar', 'rope jumping'],
    ['rueda abdominal', 'ab roller'], ['pajaro', 'rear delt raise'], ['face pull', 'face pull'], ['hip thrust', 'hip thrust'],
    ['pesa rusa', 'kettlebell'], ['press militar', 'military press'], ['jalon al pecho', 'lat pulldown'], ['jalon', 'pulldown'],
    ['elevacion de piernas', 'leg raise'], ['elevaciones de piernas', 'leg raise'], ['elevacion de talones', 'calf raise'],
    ['pull up', 'pullup'], ['pull ups', 'pullup'], ['chin up', 'chinup'], ['chin ups', 'chinup'], ['push up', 'pushup'],
    ['push ups', 'pushup'], ['pull down', 'pulldown'], ['sit up', 'situp'], ['sit ups', 'situp'], ['step up', 'stepup'],
    ['step ups', 'stepup'], ['ez bar', 'ezbar'], ['e z bar', 'ezbar'], ['ez curl bar', 'ezbar'], ['smith machine', 'smith'],
    ['skull crusher', 'skullcrusher'], ['t bar', 'tbar'], ['good morning', 'goodmorning'], ['pec deck', 'butterfly'],
    ['overhead press', 'military press'], ['hip abduction', 'thigh abductor'], ['hip adduction', 'thigh adductor'],
    ['abduccion de cadera', 'thigh abductor'], ['aduccion de cadera', 'thigh adductor'], ['ab wheel', 'ab roller'],
    ['jump rope', 'rope jumping'], ['dumbbell row', 'one arm dumbbell row'], ['remo con mancuerna', 'one arm dumbbell row'],
    ['remo con barra', 'bent over barbell row'], ['farmers walk', 'farmer walk'], ['farmer s walk', 'farmer walk'],
    ['kettlebell swing', 'one arm kettlebell swing'], ['rear delt reverse fly', 'reverse fly'],
  ];
  // Palabras que cambian el ejercicio: si solo una de las dos las tiene, no es el mismo.
  const KEY = new Set(['wrist', 'calf', 'incline', 'decline', 'rear', 'reverse', 'hammer', 'preacher', 'concentration', 'romanian',
    'sumo', 'front', 'close', 'air', 'jump', 'jumping', 'hip', 'thigh', 'glute', 'one', 'lying', 'seated', 'standing', 'overhead']);
  const WORDS = {
    banca: 'bench', banco: 'bench', plano: 'flat', inclinado: 'incline', inclinada: 'incline', declinado: 'decline',
    declinada: 'decline', barra: 'barbell', mancuerna: 'dumbbell', mancuernas: 'dumbbell', polea: 'cable', poleas: 'cable',
    maquina: 'machine', multipower: 'smith', sentadilla: 'squat', sentadillas: 'squat', remo: 'row', dominada: 'pullup',
    dominadas: 'pullup', fondos: 'dip', fondo: 'dip', extension: 'extension', extensiones: 'extension', elevacion: 'raise',
    elevaciones: 'raise', lateral: 'lateral', laterales: 'lateral', frontal: 'front', frontales: 'front', zancada: 'lunge',
    zancadas: 'lunge', hombro: 'shoulder', hombros: 'shoulder', militar: 'military', pecho: 'chest', apertura: 'fly',
    aperturas: 'fly', cruce: 'crossover', gemelo: 'calf', gemelos: 'calf', pantorrilla: 'calf', abdominales: 'crunch',
    plancha: 'plank', puente: 'bridge', gluteo: 'glute', gluteos: 'glute', patada: 'kickback', martillo: 'hammer',
    concentrado: 'concentration', predicador: 'preacher', tumbado: 'lying', acostado: 'lying', sentado: 'seated',
    agarre: 'grip', cerrado: 'close', estrecho: 'close', abierto: 'wide', ancho: 'wide', inverso: 'reverse', invertido: 'reverse',
    una: 'one', brazo: 'arm', pierna: 'leg', piernas: 'leg', unilateral: 'one', encogimientos: 'shrug', encogimiento: 'shrug',
    rumano: 'romanian', bulgara: 'split', hiperextensiones: 'hyperextension', hiperextension: 'hyperextension',
    balanceo: 'swing', cuerda: 'rope', cinta: 'treadmill', bicicleta: 'bicycling', eliptica: 'elliptical', correr: 'running',
    asistida: 'assisted', asistidas: 'assisted', lastrada: 'weighted', lastradas: 'weighted', peso: 'weighted',
    corporal: 'bodyweight', triceps: 'triceps', biceps: 'biceps', espalda: 'back', trasero: 'rear', posterior: 'rear',
    deltoides: 'delt', remos: 'row', flexiones: 'pushup', flexion: 'pushup', sumo: 'sumo', frente: 'front', goblet: 'goblet',
    kettlebell: 'kettlebell', banda: 'band', bandas: 'band', goma: 'band', aductores: 'adductor', abductores: 'abductor',
    aduccion: 'adductor', abduccion: 'abductor', cadera: 'hip', muneca: 'wrist', antebrazo: 'forearm', inclinacion: 'incline',
  };
  // Variantes inglesas que significan lo mismo.
  const SYN = {
    dumbbells: 'dumbbell', db: 'dumbbell', barbells: 'barbell', bb: 'barbell', cables: 'cable', machines: 'machine',
    lever: 'machine', leverage: 'machine', pulldowns: 'pulldown', pullups: 'pullup', chinups: 'chinup', pushups: 'pushup',
    situps: 'situp', stepups: 'stepup', flyes: 'fly', flies: 'fly', flye: 'fly', curls: 'curl', raises: 'raise', rows: 'row',
    presses: 'press', squats: 'squat', lunges: 'lunge', dips: 'dip', extensions: 'extension', crunches: 'crunch',
    shrugs: 'shrug', kickbacks: 'kickback', deadlifts: 'deadlift', thrusts: 'thrust', bridges: 'bridge', calves: 'calf',
    kettlebells: 'kettlebell', bands: 'band', banded: 'band', triceps: 'triceps', tricep: 'triceps', bicep: 'biceps',
    skullcrushers: 'skullcrusher', ab: 'ab', abs: 'ab', rollout: 'roller', delts: 'delt', deltoid: 'delt', laterals: 'lateral',
    bodyweight: 'bodyweight', overhead: 'overhead', hammers: 'hammer', jumping: 'jumping', jog: 'running', jogging: 'running',
    run: 'running', bike: 'bicycling', cycling: 'bicycling', stationary: 'stationary', hyperextensions: 'hyperextension',
    adductors: 'adductor', abductors: 'abductor', single: 'one', unilateral: 'one', ezbar: 'ezbar',
  };
  const EQUIP = { barbell: 'barbell', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', smith: 'machine',
    kettlebell: 'kettlebell', band: 'band', ezbar: 'barbell', bodyweight: 'body' };
  const BANK_EQUIP = { Barra: 'barbell', 'Barra Z': 'barbell', Mancuernas: 'dumbbell', Polea: 'cable', 'Máquina': 'machine',
    Kettlebell: 'kettlebell', Banda: 'band', 'Peso corporal': 'body', '': '' };
  const FILLER = new Set(['de', 'del', 'con', 'en', 'la', 'el', 'al', 'a', 'y', 'los', 'las', 'para', 'the', 'with', 'on', 'to',
    'and', 'of', 'medium', 'assisted', 'weighted', 'palm', 'palms', 'over', 'version', 'grip', 'exercise', 'movement', 'variation', 'press', 'standard', 'normal', 'sobre']);

  const clean = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const stem = w => SYN[w] || (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && !/(triceps|biceps)$/.test(w) ? w.slice(0, -1) : w);

  /* Palabras (en inglés, sin repetir) y material de un nombre. «press» cuenta aparte: casi todo es «press». */
  function parse(name) {
    let s = ` ${clean(name)} `;
    for (const [es, en] of PHRASES) s = s.split(` ${es} `).join(` ${en} `);
    const words = s.trim().split(/\s+/).filter(Boolean).map(w => WORDS[w] || w).join(' ').split(' ').map(stem);
    let equip = '';
    const core = new Set();
    for (const w of words) {
      if (EQUIP[w]) { if (!equip || equip === 'body') equip = EQUIP[w]; continue; }
      if (!FILLER.has(w)) core.add(w);
    }
    return { core, equip, press: words.includes('press') };
  }

  function prepare(items) {
    return items.map(it => {
      const p = parse(it.name);
      return { id: it.id, core: p.core, press: p.press, equip: p.equip || BANK_EQUIP[it.equipment] || '', cat: String(it.file || '').startsWith('ex/') };
    });
  }

  /* Parecido de 0 a 1 entre un nombre ya analizado y una entrada del banco. */
  function score(q, b) {
    let hit = 0;
    for (const w of q.core) if (b.core.has(w)) hit++;
    if (!hit) return 0;
    const p = hit / b.core.size, r = hit / q.core.size;
    let s = (2 * p * r) / (p + r);
    for (const w of KEY) if (q.core.has(w) !== b.core.has(w)) s -= q.core.has(w) ? 0.25 : 0.06;
    if (q.press !== b.press) s -= 0.1;
    if (q.equip && b.equip) s += q.equip === b.equip ? 0.08 : -0.4;
    else if (!q.equip && b.equip && b.equip !== 'body') s -= 0.05;
    return s + (b.cat ? 0.02 : 0);
  }

  const MIN = 0.6;
  /* Id del banco más parecido a `name`, o null si ninguno se parece lo bastante. `prepared` sale de prepare(). */
  function best(name, prepared, min = MIN) {
    const q = parse(name);
    if (!q.core.size) return null;
    let top = null, topScore = min;
    for (const b of prepared) {
      const s = score(q, b);
      if (s > topScore || (s === topScore && top && b.core.size < top.core.size)) { top = b; topScore = s; }
    }
    return top ? top.id : null;
  }

  /* Para el buscador del banco: ids ordenados por parecido (los que tengan alguna palabra en común). */
  function search(text, prepared, limit = 40) {
    const q = parse(text);
    if (!q.core.size) return [];
    return prepared.map(b => [b.id, score(q, b)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
  }

  return { parse, prepare, score, best, search, MIN };
});
