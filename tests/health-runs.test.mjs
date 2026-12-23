import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const H = createRequire(import.meta.url)('../health-runs.js');

const T = Date.UTC(2026, 10, 1, 8, 0, 0), MIN = 60000;
const ses = (o = {}) => ({ id: 'h1', type: 56, start: T, end: T + 30 * MIN, title: '', app: 'com.sec.android.app.shealth', ...o });
const none = () => null;
const full = { hc: { id: 'h1', basic: false, route: 'none' }, series: { hr: [[0, 100]] } };

test('supported: solo con el id que manda el APK nuevo', () => {
  assert.equal(H.supported([{ type: 56, start: 1, end: 2 }]), false);
  assert.equal(H.supported([ses()]), true);
  assert.equal(H.supported(null), false);
});

test('decide: añade lo nuevo, completa lo que ya está y no repite', () => {
  assert.equal(H.decide(ses(), [], none).action, 'add');
  const w = { id: 'w', start: T + 2 * MIN, end: T + 31 * MIN };
  assert.deepEqual(H.decide(ses(), [w], id => (id === 'w' ? { points: [] } : null)), { action: 'fill', id: 'w' });
  assert.deepEqual(H.decide(ses(), [{ ...w, source: 'health' }], none), { action: 'fill', id: 'w' });
  assert.equal(H.decide(ses(), [w], none).action, 'skip', 'un entreno de gimnasio a esa hora no se toca');
  assert.equal(H.decide(ses(), [w], () => full).action, 'skip');
  assert.equal(H.decide(ses(), [{ id: 'g', start: T - 20 * MIN, end: T + 40 * MIN }], none).action, 'skip', 'dentro de otro entreno');
});

test('decide: vuelve a mirar las que llegaron a medias o sin permiso de recorrido', () => {
  const w = [{ id: 'w', start: T, end: T + 30 * MIN }];
  assert.equal(H.decide(ses(), w, () => ({ hc: { basic: true }, series: {} })).action, 'fill');
  assert.equal(H.decide(ses(), w, () => ({ hc: { basic: false } })).action, 'fill');
  const consent = () => ({ ...full, hc: { ...full.hc, route: 'consent' } });
  assert.equal(H.decide(ses(), w, consent).action, 'skip');
  assert.equal(H.decide(ses(), w, consent, { routes: true }).action, 'fill');
});

test('plan: junta pendientes y nuevas sin repetir, y respeta «solo completar» y las borradas', () => {
  const list = [ses(), ses({ id: 'h2', start: T + 600 * MIN, end: T + 640 * MIN }), ses({ id: 'g', type: 70 })];
  assert.deepEqual(H.plan(list, [], none, { pending: [ses()] }).map(s => s.id), ['h2', 'h1']);
  assert.deepEqual(H.plan(list, [], none, { onlyFill: true }), []);
  assert.deepEqual(H.plan(list, [], none, { gone: ['h2'] }).map(s => s.id), ['h1']);
  assert.deepEqual(H.plan([], [], none, { pending: [ses({ onlyFill: true })] }), []);
  assert.equal(H.plan([ses()], [], none, { pending: [ses({ onlyFill: true })] }).length, 1);
});

test('fillSince: desde la actividad más antigua sin completar', () => {
  const ws = [{ id: 'a', start: T }, { id: 'b', start: T - MIN, source: 'health' }, { id: 'c', start: T - 99 * MIN }, { id: 'd', start: T - 50 * MIN }];
  const tracks = { a: {}, d: { hc: {} } };
  assert.equal(H.fillSince(ws, id => tracks[id] || null), T - MIN - 5 * MIN);
  assert.equal(H.fillSince([{ id: 'c', start: T }], none), null);
});

test('toActivity: recorrido, series, vueltas y datos del reloj', () => {
  const at = m => T + m * MIN;
  const a = H.toActivity(ses({ title: ' Rodaje ' }), { route: [[40, -3, 600, at(0)], [40.01, -3, null, at(5)], ['x']], routeState: 'ok', hr: [[at(0), 120], [at(1), 130]], speed: [[at(0), 2.777]], cad: [[at(0), 0], [at(1), 164]],
    dist: [[at(0), at(1), 100]], laps: [[at(0), at(5), 1000], [at(5), at(10), 0]], notes: 'Bien', device: 'Galaxy Watch', distanceM: 5000, activeSec: 1700 });
  assert.equal(a.type, 'run');
  assert.equal(a.name, 'Rodaje');
  assert.equal(a.points.length, 2);
  assert.equal('ele' in a.points[1], false);
  assert.deepEqual(a.series, { hr: [[0, 120], [60, 130]], spd: [[0, 2.78]], cad: [[60, 164]] });
  assert.deepEqual(a.laps, [[0, 300, 1000], [300, 600, null]]);
  assert.deepEqual(a.hc, { id: 'h1', app: 'com.sec.android.app.shealth', device: 'Galaxy Watch', basic: false, route: 'ok' });
  assert.equal(a.dev.movingSec, 1700);
});

test('toActivity: sin detalle se guarda lo básico; en cinta nunca se pide recorrido', () => {
  assert.equal(H.toActivity(ses({ distanceM: 3000 }), null).hc.basic, true);
  const c = H.toActivity(ses({ type: 57 }), { routeState: 'consent' });
  assert.equal(c.indoor, true);
  assert.equal(c.hc.route, 'none');
  assert.equal(H.toActivity(ses(), { routeState: 'consent' }).hc.route, 'consent');
});

test('note, naming, brief y pendingOf', () => {
  assert.equal(H.note({ dev: { avgHr: 151.6, kcal: 400.2 } }), 'Health Connect · 152 ppm de media · 400 kcal');
  assert.equal(H.note({ dev: {} }), 'Health Connect');
  assert.deepEqual(H.naming({ type: 57 }), ['Cinta de correr', 'Correr en cinta']);
  assert.deepEqual(H.brief({ ...ses(), route: [1], distanceM: 10, onlyFill: true }), { ...ses(), distanceM: 10, onlyFill: true });
  assert.deepEqual(H.pendingOf({ type: 'ride', name: 'Bici', hc: { id: 'x' } }, { start: 1, end: 2 }), { id: 'x', type: 8, start: 1, end: 2, title: 'Bici', app: '', onlyFill: true });
});

test('needConsent e isLimit', () => {
  const t = (id, start, route) => ({ id, start, hc: { route } });
  assert.deepEqual(H.needConsent([t('a', 1, 'consent'), t('b', 2, 'ok'), t('c', 3, 'consent'), {}]).map(x => x.id), ['c', 'a']);
  assert.equal(H.isLimit(new Error('API call quota exceeded')), true);
  assert.equal(H.isLimit('Rate limited'), true);
  assert.equal(H.isLimit(new Error('sin permiso')), false);
});
