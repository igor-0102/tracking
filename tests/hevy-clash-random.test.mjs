/* Miles de historias al azar con las piezas de verdad: terminas entrenos, llegan de Hevy (con la clave o copiando el texto), los
   cambias a mano y vuelves al tuyo. Pase lo que pase: lo tuyo no se pierde (a la vista o guardado dentro de otro) y no quedan repetidos.
   Con semilla fija, para que siempre salga igual. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../hevy-clash.js'), A = require('../hevy-api.js'), H = require('../hevy-text.js');
const MIN = 60000, DAY = 1440 * MIN, T = Date.UTC(2026, 9, 5), MODES = ['hevy', 'join', 'mine'];

function dice(seed) {
  return n => {
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) % n;
  };
}
const inside = list => list.flatMap(w => [w, ...inside(w.hevyBefore || [])]);
// Lo que has escrito tú, sin las marcas de la app ni el id.
const plain = w => JSON.stringify([w.title, w.start, w.end, w.notes, w.exercises.map(e => [e.exId, e.sets.map(x => [x.kg, x.reps])])]);

/* Una historia: `store` son los entrenos a la vista y `mine`, todo lo que has hecho o cambiado tú. */
class Story {
  constructor(rnd) { Object.assign(this, { rnd, store: [], mine: new Set(), n: 0 }); }
  exercises() {
    const { rnd } = this, sets = () => Array.from({ length: 1 + rnd(3) }, () => ({ type: 'normal', kg: 10 + rnd(5) * 10, reps: 5 + rnd(4) }));
    return ['a', 'b', 'c', 'd', 'e'].filter(() => rnd(2)).concat('z').map(x => ({ exId: x, tid: x, name: x, notes: '', sets: sets() }));
  }
  session() {
    const { rnd } = this, start = T + rnd(5) * DAY + (600 + rnd(12) * 20) * MIN;
    return { title: `entreno ${++this.n}`, start, end: start + (30 + rnd(8) * 15) * MIN, notes: rnd(2) ? 'nota' : '', exercises: this.exercises() };
  }
  // Guarda como HevyLinkUI.store: lo nuevo entra y lo sustituido sale.
  keep(list, gone) {
    const out = new Set([...list, ...gone].map(w => w.id));
    this.store = this.store.filter(w => !out.has(w.id)).concat(list);
  }
  single(id, hit) { assert.deepEqual(this.store.filter(w => w.id !== id && hit.includes(w.id)).map(w => w.title), [], 'queda uno repetido'); }

  finish() {                                                            // HevyClashUI.finished
    const w = { id: `m${++this.n}`, routineId: null, ...this.session() };
    this.mine.add(plain(w));
    const [h] = C.clashes(w, this.store.filter(x => C.fromHevy(x) && C.untouched(x)));
    if (!h) return this.store.push(w);
    return this.keep([C.settle(C.pick(MODES[this.rnd(3)], [w]), h, [w]).save], [h]);
  }
  settle(w, mine, hit = mine) {
    const how = C.pick(MODES[this.rnd(3)], mine), { save, drop } = C.settle(how, w, mine);
    this.keep([save], drop);
    if (how !== 'mine') this.single(save.id, hit.map(x => x.id));
  }
  key(old) {                                                            // con la clave: uno nuevo o uno que ha cambiado en Hevy
    const s = { ...this.session(), hid: `h${++this.n}`, at: ++this.n, created: 0, ...(old ? { hid: old.hevyId, start: old.start, end: old.end } : {}) };
    const p = A.plan([s], this.store), [x] = [...p.add, ...p.clash], w = A.toWorkout(s, e => e.tid);
    if (x) this.settle(w, x.mine || [], C.clashes(s, this.store.filter(y => !y.hevyId)));
    else if (p.change.length) this.settle(w, [p.change[0].w]);
    else this.keep(p.link.map(l => A.linked(l.s, l.w)), []);
  }
  text(old) {                                                           // copiando el texto, con o sin su enlace
    const link = old ? old.hevyLink : this.rnd(2) ? `L${++this.n}` : '', x = this.session(), at = old ? old.start : x.start;
    const s = H.timed({ ...x, start: at }, at, (x.end - x.start) / MIN);
    this.settle(H.toWorkout(s, e => e.tid, { link }), H.mineOf(s, this.store, link));
  }
  edit() {
    const i = this.rnd(this.store.length), w = structuredClone(this.store[i]);
    this.mine.delete(plain(w));                                         // la de antes la has cambiado tú
    w.notes = `cambiado ${++this.n}`; w.exercises[0].sets[0].kg += 1;
    this.mine.add(plain(w));
    this.store[i] = w;
  }
  back(w) {                                                             // «Volver al tuyo»: el que se quita lo has decidido tú
    this.mine.delete(plain(w));
    const { save } = C.restore(w);
    this.keep(save, [w]);
  }
  step() {
    const { rnd, store } = this, any = list => list[rnd(list.length)], what = rnd(10);
    if (what < 3) this.finish();
    else if (what < 5) this.key(rnd(3) ? null : any(store.filter(w => w.hevyId)));
    else if (what < 7) this.text(rnd(3) ? null : any(store.filter(w => w.hevyLink)));
    else if (what < 9) { if (store.length) this.edit(); } else { const w = any(store.filter(x => x.hevyBefore)); if (w) this.back(w); }
  }
  check() {
    const all = new Set(inside(this.store).map(plain)), ids = this.store.map(w => w.id), hevy = this.store.map(w => w.hevyId).filter(Boolean);
    assert.deepEqual([...this.mine].filter(x => !all.has(x)), [], 'se ha perdido uno tuyo');
    assert.deepEqual([new Set(ids).size, new Set(hevy).size], [ids.length, hevy.length], 'el mismo dos veces');
  }
}

test('al azar: nada tuyo se pierde y no quedan repetidos', () => {
  for (let round = 0; round < Number(process.env.ROUNDS || 1500); round++) {
    const story = new Story(dice(round + 1));
    for (let i = 0; i < 9; i++) { story.step(); try { story.check(); } catch (error) { error.message += ` (historia ${round}, paso ${i})`; throw error; } }
  }
});
