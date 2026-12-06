/* Tracking · carpeta de fotos del móvil (D5 nativo + C18d). Solo en la app Android (plugin PhotoFolder).
   Las fotos de la carpeta salen en el calendario y la galería con 📁 y «Sin postura» hasta que eliges una;
   la postura elegida se guarda en S.photoFolder.meta. Las fotos nuevas de la app se copian también a la carpeta. */
(function () {
  'use strict';

  const P = 'PhotoFolder';
  const mock = () => window.__photoFolderMock;            // simulación para probar en el navegador
  const available = () => !!mock() || (typeof hasPlugin === 'function' && hasPlugin(P));
  const call = (method, opts = {}) => mock() ? mock()[method](opts) : nativeCall(P, method, opts);
  const meta = () => (S.photoFolder && S.photoFolder.meta) || {};
  const thumbs = new Map();
  let current = null;

  function saveMeta(uri, patch) {
    S.photoFolder = { ...(S.photoFolder || {}), meta: { ...meta(), [uri]: { ...(meta()[uri] || {}), ...patch } } };
    saveSettings();
  }
  function b64Blob(data, mime) {
    const bin = atob(data), arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime || 'image/jpeg' });
  }
  function blobB64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }
  async function thumbBlob(uri) {
    if (!thumbs.has(uri)) { const r = await call('thumb', { uri }); thumbs.set(uri, b64Blob(r.data, r.mime)); }
    return thumbs.get(uri);
  }
  async function refresh() {
    if (!available()) return (current = null);
    try { current = await call('current'); }
    catch (error) { console.warn('Carpeta de fotos:', error); current = null; }
    return current;
  }
  const linked = () => !!(current && current.linked);

  // Fotos de la carpeta que no están ya en la app, con su miniatura como blob (para el calendario y la galería).
  async function photos(appPhotos) {
    if (!(await refresh()) || !linked()) return [];
    try {
      const list = Photos.folderPhotos(appPhotos, (await call('list')).photos, meta());
      for (const p of list) {
        try { p.blob = p.thumb = await thumbBlob(p.uri); }
        catch (error) { console.warn('Sin miniatura de la carpeta:', error); }
      }
      return list.filter(p => p.blob);
    } catch (error) { console.warn('No se pudo leer la carpeta de fotos:', error); return []; }
  }

  function cardHTML() {
    if (!available()) return '<p class="fine center">📁 En la app de Android puedes vincular una carpeta del móvil (por ejemplo, la de la cámara) y ver aquí sus fotos.</p>';
    if (!linked()) return '<button class="btn btn-secondary btn-block" data-folder="pick">📁 Vincular carpeta del móvil</button>';
    return `<div class="folder-row"><span>📁 <b>${esc(current.name || 'Carpeta')}</b></span><button class="btn btn-secondary" data-folder="pick">Cambiar</button><button class="btn btn-secondary" data-folder="unlink">Desvincular</button></div>`;
  }
  // La misma tarjeta en Peso → Fotos y en Ajustes → Vinculaciones.
  async function renderCard() {
    const els = document.querySelectorAll('#photos-folder, #links-folder');
    if (!els.length) return;
    await refresh();
    els.forEach(el => { el.innerHTML = cardHTML(); });
  }
  async function onCard(action) {
    try {
      if (action === 'pick') {
        const r = await call('pick');
        if (!r || !r.linked) return;
        thumbs.clear(); toast('Carpeta vinculada');
      } else {
        const ok = await ask({ title: '¿Desvincular la carpeta?', message: 'Las fotos siguen en el móvil; solo dejan de verse aquí.', ok: 'Desvincular' });
        if (!ok) return;
        await call('unlink'); thumbs.clear(); toast('Carpeta desvinculada');
      }
    } catch (error) { toast('No se pudo cambiar la carpeta'); console.warn('Carpeta de fotos:', error); }
    await window.PhotosUI.render();
    await renderCard();
  }

  // Copia en la carpeta una foto guardada en la app (AAAA-MM-DD_postura.jpg). No avisa si falla: la foto ya está en la app.
  async function saveCopy(blob, date, posture) {
    if (!blob || !linked()) return;
    try { await call('save', { data: await blobB64(blob), name: Photos.filename(date, posture), mime: 'image/jpeg' }); }
    catch (error) { console.warn('No se pudo copiar la foto a la carpeta:', error); }
  }
  async function fullBlob(photo) {
    const r = await call('read', { uri: photo.uri });
    return b64Blob(r.data, r.mime);
  }
  async function fileFor(photo) {
    if (!linked()) return null;
    const list = (await call('list')).photos || [];
    return list.find(f => f.name === Photos.filename(photo.date, photo.posture)) || null;
  }
  // Pregunta qué borrar. Devuelve 'app', 'both' o null (cancelar).
  async function deleteChoice(photo) {
    const file = photo.folder ? photo : await fileFor(photo).catch(() => null);
    if (!file) return 'app';
    const v = await actionSheet('¿Dónde la borras?', [
      { label: photo.folder ? 'Ocultar solo en la app' : 'Solo de la app', sub: 'La foto sigue en la carpeta del móvil', value: 'app' },
      { label: 'También del móvil', sub: 'Se borra el archivo de la carpeta', value: 'both', danger: true },
    ]);
    if (v === 'both') await call('remove', { uri: file.uri });
    return v;
  }

  document.addEventListener('click', event => {
    const b = event.target.closest('[data-folder]');
    if (b && b.closest('#photos-section, #settings-links')) onCard(b.dataset.folder);
  });
  window.PhotoFolderUI = { available, photos, renderCard, saveCopy, fullBlob, deleteChoice, hide: uri => saveMeta(uri, { hidden: true }), setPosture: (uri, posture) => saveMeta(uri, { posture }) };
})();
