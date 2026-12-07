/* Tracking · exportar un archivo (v3.8.2): en la app Android se abre «Compartir» (guardar en Drive, enviar…) y en el
   navegador se descarga. Antes este mismo código estaba copiado en seis sitios (copia, Excel de pesos y de pasos,
   fotos en ZIP, GPX y CSV de entrenos). */
'use strict';

/* Pasa el archivo a la caché de la app Android y abre «Compartir». */
async function shareNativeBlob(blob, name, title = 'Tracking', dialogTitle = 'Guardar o enviar') {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const file = await nativeCall('Filesystem', 'writeFile', { path: name, data: btoa(binary), directory: 'CACHE', encoding: 'base64' });
  await nativeCall('Share', 'share', { title, dialogTitle, files: [file.uri] });
}

/* Descarga en el navegador. */
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* Comparte (Android) o descarga (navegador) y avisa. Devuelve true si salió bien. Cancelar no es un error. */
async function exportBlob(blob, name, { title, dialogTitle, shared = 'Archivo exportado', downloaded = 'Archivo descargado', failed = 'No se pudo exportar' } = {}) {
  if (!(typeof isNative === 'function' && isNative())) { downloadBlob(blob, name); toast(downloaded); return true; }
  try { await shareNativeBlob(blob, name, title, dialogTitle); toast(shared); return true; }
  catch (e) { if (!/cancel/i.test(String((e && e.message) || e))) toast(failed); return false; }
}
