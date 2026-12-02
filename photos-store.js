/* Tracking · almacén local e independiente para fotos de progreso. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PhotosStore = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const DB_NAME = 'tracking-photos', STORE = 'photos';
  let opening = null;
  function open() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB no disponible'));
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => { opening = null; reject(request.error); };
      request.onblocked = () => { opening = null; reject(new Error('La base de fotos está ocupada')); };
    });
    return opening;
  }
  async function run(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode), request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request && 'result' in request ? request.result : undefined);
      tx.onerror = () => reject(tx.error || request.error);
      tx.onabort = () => reject(tx.error || request.error);
    });
  }
  return {
    open,
    all: () => run('readonly', store => store.getAll()),
    get: id => run('readonly', store => store.get(id)),
    put: photo => run('readwrite', store => store.put(photo)),
    del: id => run('readwrite', store => store.delete(id)),
  };
});
