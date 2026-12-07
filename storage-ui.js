/* Tracking · C81 · Ajustes → Copias de seguridad: espacio usado y si el almacenamiento está protegido
   (el navegador no borrará los datos para hacer sitio). Sin navigator.storage (navegadores viejos) no se enseña nada.
   Tamaños en storage-size.js. Se calcula al abrir el bloque. */
'use strict';

window.StorageUI = (() => {
  async function photos() {
    try { return StorageSize.photosBytes(await PhotosStore.all()); } catch (error) { console.warn('Espacio de las fotos:', error); return 0; }
  }

  async function render() {
    const box = document.getElementById('storage-info'), st = navigator.storage;
    if (!box || !st || !st.estimate) return;
    let est;
    try { est = await st.estimate(); } catch (error) { console.warn('Espacio usado:', error); return; }
    const line = StorageSize.line(est.usage, window.PhotosStore ? await photos() : 0);
    let safe = null;
    if (st.persisted) { try { safe = await st.persisted(); } catch (error) { console.warn('Almacenamiento protegido:', error); } }
    const prot = safe == null ? '' : safe ? '<span class="good">🔒 Protegido: el móvil no borrará tus datos para hacer sitio.</span>'
      : `<span>Sin proteger: si el móvil se queda sin espacio, podría borrar los datos de la app.</span>${st.persist ? '<br><button class="btn btn-small storage-protect" data-storage-protect>🔒 Proteger mis datos</button>' : ''}`;
    box.innerHTML = `${esc(line)}${prot ? `<br>${prot}` : ''}`;
  }

  async function protect() {
    let ok = false;
    try { ok = await navigator.storage.persist(); } catch (error) { console.warn('Proteger almacenamiento:', error); }
    toast(ok ? 'Almacenamiento protegido' : 'El navegador no lo ha permitido. Instalar la app suele ayudar.');
    render();
  }

  document.addEventListener('toggle', e => { if (e.target.id === 'settings-backup' && e.target.open) render(); }, true);
  document.addEventListener('click', e => { if (e.target.closest('[data-storage-protect]')) protect(); });

  return { render };
})();
