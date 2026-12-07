/* Tracking · galería local de fotos de progreso. */
(function () {
  'use strict';

  const pane = $('#peso-fotos'), gallery = $('#photos-gallery'), fileInput = $('#photo-file');
  let photos = [], galleryUrls = [], renderId = 0;
  const postureName = value => ({ frente: 'Frente', perfil: 'Perfil', espalda: 'Espalda', sin: 'Sin postura' }[value] || value);
  const weightText = date => {
    const weight = Photos.weightForDate(entries, date);
    if (!weight) return 'Sin peso registrado cerca de esta fecha';
    return `${fmtKg(weight.kg)} kg${weight.exact ? '' : ` · peso del ${fmtD(F.dayMon, weight.date)}`}`;
  };
  function clearGalleryUrls() { galleryUrls.forEach(url => URL.revokeObjectURL(url)); galleryUrls = []; }
  async function renderPhotos() {
    const id = ++renderId;
    try {
      const own = await PhotosStore.all();
      const all = own.concat(await (window.PhotoFolderUI?.photos(own) || []));
      if (id !== renderId) return;
      window.PhotoFolderUI?.renderCard();
      clearGalleryUrls();
      photos = Photos.groupByDate(all);
      window.PhotosCalendar?.render(all);
      gallery.innerHTML = photos.length ? photos.map(group => {
        const thumbs = group.photos.map(photo => {
          const url = URL.createObjectURL(photo.blob); galleryUrls.push(url);
          return `<button class="photo-thumb" data-photo-id="${esc(photo.id)}" aria-label="Ver foto de ${postureName(photo.posture)} del ${fmtD(F.dayMonYear, photo.date)}"><img src="${url}" alt="${postureName(photo.posture)} · ${fmtD(F.dayMonYear, photo.date)}" loading="lazy" decoding="async"><span>${photo.folder ? '📁 ' : ''}${postureName(photo.posture)}</span></button>`;
        }).join('');
        return `<div class="photos-day"><h3>${cap(fmtD(F.wdDayMon, group.date))} ${group.date.slice(0, 4)}</h3><div class="photos-grid">${thumbs}</div><p class="fine photos-day-summary">${weightText(group.date)}</p></div>`;
      }).join('') : '<p class="fine center">Tus fotos aparecerán aquí, ordenadas por fecha.</p>';
    } catch (error) {
      clearGalleryUrls();
      gallery.innerHTML = '<p class="fine center">No se pudo abrir el almacén local de fotos.</p>';
      console.warn('No se pudo cargar la galería:', error);
    }
  }
  async function loadImage(file) {
    if (window.createImageBitmap) {
      const image = await window.createImageBitmap(file);
      return { image, dispose: () => image.close() };
    }
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => {
        const element = new Image(); element.onload = () => resolve(element); element.onerror = reject; element.src = url;
      });
      return { image, dispose: () => URL.revokeObjectURL(url) };
    } catch (error) { URL.revokeObjectURL(url); throw error; }
  }
  async function resizeImage(file) {
    if (!file.type.startsWith('image/')) throw new Error('Elige un archivo de imagen');
    const source = await loadImage(file), image = source.image;
    try {
      const scale = Math.min(1, 1600 / Math.max(image.width || image.naturalWidth, image.height || image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round((image.width || image.naturalWidth) * scale));
      canvas.height = Math.max(1, Math.round((image.height || image.naturalHeight) * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo comprimir la foto')), 'image/jpeg', 0.85));
    } finally { source.dispose(); }
  }
  function photoForm({ photo = null, blob = null, onSaved = null } = {}) {
    const today = todayISO(), initialDate = photo?.date || today, initialPosture = photo?.posture || 'frente';
    genSheet.innerHTML = `<div class="grabber"></div><h2>${photo ? 'Cambiar fecha o postura' : 'Guardar foto'}</h2><div class="photo-form">
      <label class="field"><span>Fecha</span><input id="photo-date" type="date" value="${initialDate}" max="${today}"></label>
      <label class="field"><span>Postura</span><select id="photo-posture">${Photos.POSTURES.map(posture => `<option value="${posture}" ${posture === initialPosture ? 'selected' : ''}>${postureName(posture)}</option>`).join('')}</select></label>
      <button class="btn btn-primary btn-block btn-big" id="photo-save">Guardar</button></div>`;
    genSheet.onclick = async event => {
      if (!event.target.closest('#photo-save')) return;
      const date = $('#photo-date', genSheet).value, posture = $('#photo-posture', genSheet).value;
      if (!date || date > today) return toast('Elige una fecha válida que no sea futura');
      try {
        const id = Photos.photoId(date, posture), collision = await PhotosStore.get(id);
        if (collision && collision.id !== photo?.id) {
          const ok = await ask({ title: 'Ya hay una foto', message: `¿Quieres sustituir la foto de ${postureName(posture)} del ${fmtD(F.dayMonYear, date)}?`, ok: 'Sustituir', cancel: 'Cancelar' });
          if (!ok) return;
        }
        await PhotosStore.put({ ...(photo || {}), id, date, posture, blob: blob || photo?.blob, thumb: blob ? await thumbOf(blob) : photo?.thumb, createdAt: photo?.createdAt || Date.now() });
        if (photo && photo.id !== id) await PhotosStore.del(photo.id);
        if (blob) window.PhotoFolderUI?.saveCopy(blob, date, posture);
        closeSheet(); await renderPhotos(); toast(photo ? 'Foto actualizada' : 'Foto guardada'); onSaved?.();
      } catch (error) { toast('No se pudo guardar la foto'); console.warn('No se pudo guardar la foto:', error); }
    };
    openSheet(genSheet, () => { genSheet.onclick = null; });
  }
  async function thumbOf(blob) {
    try { return await window.PhotosCalendar.makeThumb(blob); }
    catch (error) { console.warn('Sin miniatura (se creará al pintar el calendario):', error); return null; }
  }
  async function addPhoto() {
    const v = await actionSheet('Añadir foto', [{ label: '📷 Hacer foto con la cámara', value: 'camera' }, { label: '🖼️ Elegir de la galería', value: 'file' }]);
    if (!v) return;
    fileInput.value = '';
    if (v === 'camera') fileInput.setAttribute('capture', 'environment'); else fileInput.removeAttribute('capture');
    fileInput.click();
  }
  async function selectedFile() {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    try { photoForm({ blob: await resizeImage(file) }); }
    catch (error) { toast(error.message || 'No se pudo leer la foto'); }
  }
  async function folderPosture(photo) {
    const v = await actionSheet('Postura', Photos.POSTURES.map(p => ({ label: postureName(p), value: p, on: p === photo.posture })));
    if (!v) return;
    window.PhotoFolderUI.setPosture(photo.uri, v); popLayer(); await renderPhotos(); toast('Postura guardada');
  }
  async function removePhoto(photo) {
    let where = 'app';
    if (window.PhotoFolderUI?.available()) {
      try { where = await window.PhotoFolderUI.deleteChoice(photo); }
      catch (error) { toast('No se pudo borrar del móvil'); console.warn('No se pudo borrar del móvil:', error); return; }
      if (!where) return;
    }
    if (!photo.folder) {
      if (where === 'app' && !(await ask({ title: '¿Borrar esta foto?', message: 'No se puede recuperar después.', ok: 'Borrar', cancel: 'Cancelar', danger: true }))) return;
      try { await PhotosStore.del(photo.id); }
      catch (error) { toast('No se pudo borrar la foto'); console.warn('No se pudo borrar la foto:', error); return; }
    } else if (where === 'app') window.PhotoFolderUI.hide(photo.uri);
    popLayer(); await renderPhotos(); toast('Foto borrada');
  }
  async function detailUrl(photo, img) {
    if (!photo.folder) return;
    try { const full = await window.PhotoFolderUI.fullBlob(photo); img.src = URL.createObjectURL(full); }
    catch (error) { console.warn('Se ve la miniatura: no se pudo leer la foto entera', error); }
  }
  function openPhoto(photo) {
    const page = openPage(), url = URL.createObjectURL(photo.blob), weight = Photos.weightForDate(entries, photo.date);
    page.el.innerHTML = `<div class="page-bar"><button class="icon-btn" data-photo-back>${backIcon}</button><div class="page-bar-title"><b>${photo.folder ? '📁 ' : ''}${postureName(photo.posture)}</b><small>${fmtD(F.dayMonYear, photo.date)}</small></div><span></span></div>
      <div class="page-body"><img class="photo-detail-image" src="${url}" alt="${postureName(photo.posture)}"><p class="fine photo-detail-info">${weight ? `${fmtKg(weight.kg)} kg${weight.exact ? '' : ` · peso del ${fmtD(F.dayMon, weight.date)}`}` : 'Sin peso registrado cerca de esta fecha'}</p><div class="photo-actions"><button class="btn btn-secondary" data-photo-edit>${photo.folder ? 'Elegir postura' : 'Cambiar fecha o postura'}</button><button class="btn btn-danger" data-photo-delete>Borrar foto</button></div></div>`;
    page.onClose = () => setTimeout(() => URL.revokeObjectURL(url), 500);
    page.el.addEventListener('click', async event => {
      if (event.target.closest('[data-photo-back]')) { popLayer(); return; }
      if (event.target.closest('[data-photo-edit]')) return photo.folder ? folderPosture(photo) : photoForm({ photo, onSaved: () => popLayer() });
      if (event.target.closest('[data-photo-delete]')) removePhoto(photo);
    });
    detailUrl(photo, page.el.querySelector('.photo-detail-image'));
  }

  $('#photos-section').addEventListener('click', event => {
    if (event.target.closest('[data-photos-add]')) return addPhoto();
    const button = event.target.closest('[data-photo-id]');
    if (button) { const photo = photos.flatMap(group => group.photos).find(item => item.id === button.dataset.photoId); if (photo) openPhoto(photo); }
  });
  fileInput.addEventListener('change', selectedFile);
  window.PhotosUI = { open: openPhoto, postureName, render: renderPhotos };
  new MutationObserver(() => { if (!pane.hidden) renderPhotos(); }).observe(pane, { attributes: true, attributeFilter: ['hidden'] });
})();
