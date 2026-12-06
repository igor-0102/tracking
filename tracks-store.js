/* Tracking · recorridos GPS en una base aparte «tracking-tracks» para no hinchar la base principal (C19b).
   Cada recorrido tiene el mismo id que su entreno: { id, date, type, name, points: Gpx.pack(...), summary }.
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
  const validTrack = t => t && typeof t.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && Array.isArray(t.points) && t.summary;

  async function load() {
    try { cache = (await run('readonly', s => s.getAll())) || []; }
    catch (error) { cache = []; console.warn('No se pudo abrir la base de recorridos:', error); }
    return cache;
  }
  async function put(track) {
    await run('readwrite', s => s.put(track));
    cache = cache.filter(t => t.id !== track.id).concat(track);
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
