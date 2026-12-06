/* Tracking · Ajustes → Copias de seguridad: exportar e importar las fotos de progreso en ZIP (C18c). */
'use strict';

(() => {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.zip,application/zip'; input.hidden = true;
  document.body.appendChild(input);

  async function exportPhotos() {
    const all = await PhotosStore.all();
    if (!all.length) return toast('No hay fotos que exportar');
    const files = [];
    for (const p of all) files.push({ name: PhotosZip.zipName(p), data: new Uint8Array(await p.blob.arrayBuffer()) });
    const blob = new Blob([PhotosZip.buildZip(files)], { type: 'application/zip' });
    const name = `tracking-fotos-${todayISO()}.zip`;
    if (isNative()) {
      try { await shareNativeBlob(blob, name, 'Fotos de Tracking', 'Guardar o enviar las fotos'); toast('Fotos exportadas'); }
      catch (e) { if (!/cancel/i.test(String((e && e.message) || e))) toast('No se pudieron exportar las fotos'); }
      return;
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`${all.length} ${all.length === 1 ? 'foto exportada' : 'fotos exportadas'}`);
  }

  async function unpack(entry) {
    if (entry.method === 0) return entry.data;
    if (entry.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('Formato de ZIP no compatible');
    const stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function importZip(file) {
    const entries = PhotosZip.readZip(new Uint8Array(await file.arrayBuffer()));
    const have = (await PhotosStore.all()).map(p => ({ id: p.id, size: p.blob ? p.blob.size : 0 }));
    const n = { added: 0, same: 0, kept: 0, other: 0 };
    for (const entry of entries) {
      const info = PhotosZip.parseName(entry.name);
      if (!info) { n.other++; continue; }
      const blob = new Blob([await unpack(entry)], { type: 'image/jpeg' });
      if (PhotosZip.isDuplicate(have, { id: info.id, size: blob.size })) { n.same++; continue; }
      if (have.some(p => p.id === info.id)) { n.kept++; continue; }   // nunca se pisa una foto del móvil
      await PhotosStore.put({ ...info, blob, createdAt: Date.now() });
      have.push({ id: info.id, size: blob.size }); n.added++;
    }
    return n;
  }

  async function onFile() {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const n = await importZip(file);
      const extra = [n.same && `${n.same} ya estaban`, n.kept && `${n.kept} distintas a las del móvil (se dejan las del móvil)`, n.other && `${n.other} archivos que no son fotos de Tracking`].filter(Boolean);
      await ask({ title: n.added ? `${n.added} ${n.added === 1 ? 'foto importada' : 'fotos importadas'}` : 'No hay fotos nuevas', message: extra.length ? extra.join(' · ') + '.' : 'Listo.', ok: 'Vale', cancel: '' });
      window.PhotosUI?.render();
    } catch (error) {
      toast(error.message || 'No se pudo leer el ZIP');
      console.warn('Importar fotos:', error);
    }
  }

  input.addEventListener('change', onFile);
  document.addEventListener('click', e => {
    if (e.target.closest('[data-action="export-photos"]')) exportPhotos();
    if (e.target.closest('[data-action="import-photos"]')) input.click();
  });
})();
