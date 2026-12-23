/* Tracking · v3.14.0 · «Compartir → Tracking» desde otra app (APK 3.14.0): un recorrido GPX/TCX (por ejemplo el mapa de
   una carrera de Samsung Health) o un CSV de entrenos. La app nativa lee el archivo; aquí se pregunta y se importa. */
'use strict';

window.SharedFile = (() => {
  const isTrack = text => /<(?:\w+:)?(gpx|TrainingCenterDatabase)\b/i.test(text.slice(0, 4000));
  const isCsv = text => /[,;]/.test(text.split(/\r?\n/, 1)[0]) && !/^\s*[<{[]/.test(text);

  async function receive({ name = 'archivo', text = null, error = null } = {}) {
    if (error) return toast(error);
    if (!text) return null;                                        // ya se había recogido
    const track = isTrack(text);
    if (!track && !isCsv(text)) return toast('Tracking entiende recorridos GPX o TCX y entrenos en CSV');
    if (!(await ask({ title: track ? '¿Añadir este recorrido?' : '¿Importar estos entrenos?', message: String(name || 'archivo'), ok: track ? 'Añadir' : 'Ver', cancel: 'No' }))) return null;
    if (!track) return importText(text);
    showTab('entreno');
    return RunUI.importFile({ text: async () => text });
  }
  async function open() {
    const r = await callNative(TN, 'consumeSharedFile');
    if (r) await receive(r);
  }
  return { open, receive };
})();
