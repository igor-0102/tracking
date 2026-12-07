/* Tracking · C71 · Ajustes → Copias de seguridad → «Exportar dieta (CSV)»: una fila por día marcado
   (fecha, cumplida sí/no, kcal extra y kcal de la dieta de ese día). Filas en csv.js. */
'use strict';

window.DietExport = (() => {
  async function exportCsv() {
    const rows = Csv.dietRows(Dt.log);
    if (rows.length < 2) return toast('Aún no has marcado ningún día de dieta');
    const blob = new Blob([Csv.make(rows)], { type: 'text/csv;charset=utf-8' });
    await exportBlob(blob, `tracking-dieta-${todayISO()}.csv`, { title: 'Dieta de Tracking', dialogTitle: 'Guardar o enviar el CSV', shared: 'Dieta exportada', downloaded: 'Dieta exportada', failed: 'No se pudo exportar el CSV' });
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-action="export-diet"]')) exportCsv();
  });

  return { exportCsv };
})();
