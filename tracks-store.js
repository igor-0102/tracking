/* Tracking · recorridos GPS en una base aparte «tracking-tracks» para no hinchar la base principal (C19b).
   Cada recorrido tiene el mismo id que su entreno: { id, date, type, name, points, summary, series? }.
   Puntos y series van en texto compacto (track-pack.js, v3.16.0): se leen con Gpx.unpack y RunSeries.
   Se guarda una copia en memoria para la copia de seguridad (que es síncrona). */
'use strict';

window.TracksStore = (() => {
  const DB_NAME = 'tracking-tracks', STORE = 'tracks';
  let opening = null, cache = [];
  function open() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB no disponible'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { opening = null; reject(req.error); };
    });
    return opening;
  }
  async function run(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode), req = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req && 'result' in req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }
  const validTrack = t => t && typeof t.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && (Array.isArray(t.points) || typeof t.points === 'string') && t.summary;

  async function load() {
    try { cache = (await run('readonly', s => s.getAll())) || []; }
    catch (error) { cache = []; console.warn('No se pudo abrir la base de recorridos:', error); }
    if (cache.some(t => !TrackPack.done(t))) setTimeout(shrink, 5000);
    return cache;
  }
  /* Los de versiones anteriores se compactan de 10 en 10, con la app ya abierta. Cada uno se lee y se escribe en la misma
     operación de la base: si a la vez se guarda otra cosa en él, no se pisa. */
  async function shrink() {
    const old = cache.filter(t => !TrackPack.done(t)).slice(0, 10), fresh = new Map();
    if (!old.length) return;
    try {
      await run('readwrite', s => { for (const { id } of old) s.get(id).onsuccess = e => { const t = e.target.result; if (t) { fresh.set(id, TrackPack.track(t)); s.put(fresh.get(id)); } }; });
      cache = cache.map(t => (old.includes(t) && fresh.get(t.id)) || t);
      if (fresh.size) setTimeout(shrink, 200);
    } catch (error) { console.warn('Compactar recorridos:', error); }
  }
  async function put(track) {
    const t = TrackPack.track(track);
    await run('readwrite', s => s.put(t));
    cache = cache.filter(x => x.id !== t.id).concat(t);
  }
  async function del(id) {
    await run('readwrite', s => s.delete(id));
    cache = cache.filter(t => t.id !== id);
  }
  async function wipe() { await run('readwrite', s => s.clear()); cache = []; }
  // Copia de seguridad: apartado opcional «tracks»; las copias antiguas sin él se importan igual.
  const backupData = () => (cache.length ? { tracks: cache } : {});
  async function importBackup(d) {
    const list = (Array.isArray(d && d.tracks) ? d.tracks : []).filter(validTrack);
    for (const t of list) await put(t);
    return list.length;
  }

  return { load, all: () => cache, get: id => cache.find(t => t.id === id) || null, has: id => cache.some(t => t.id === id), put, del, wipe, backupData, importBackup };
})();
