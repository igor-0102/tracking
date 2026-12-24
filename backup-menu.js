/* Tracking · v3.17.0 · Ajustes → Copias de seguridad: cinco botones en vez de diez. Los que juntan varias cosas
   (recuperar una copia, sacar datos a Excel o CSV y fotos de progreso) abren un menú. Cada acción sigue en su archivo;
   aquí solo se elige. Se abre con data-backup="restore|data|photos" y desde la lupa. */
'use strict';

window.BackupMenu = (() => {
  const MENUS = {
    restore: ['Recuperar una copia', () => [
      { label: 'Elegir el archivo', sub: 'La copia que guardaste desde Tracking', value: () => fileInput.click() },
      { label: 'Pegar una lista de pesos', sub: 'Una línea por peso: 21-02-2026 88,8', value: () => openImport() },
    ]],
    data: ['Sacar mis datos', () => [
      { label: 'Pesos a Excel', sub: 'Con la media de 7 días y un gráfico', value: exportWeightExcel },
      { label: 'Pasos a Excel', sub: 'Un día por fila y un gráfico', value: StepsPage.exportExcel },
      { label: 'Entrenos a CSV', sub: 'Todas las series, para Excel o Google Sheets', value: () => GymPortability.exportWorkouts() },
      { label: 'Dieta a CSV', sub: 'Cada día marcado: cumplida o no y sus kcal', value: DietExport.exportCsv },
      { label: 'Copiar los pesos en texto', sub: 'Para pegarlos donde quieras', value: copyAll },
    ]],
    photos: ['Fotos de progreso', () => [
      { label: 'Guardarlas en un ZIP', sub: 'Una carpeta por año', value: PhotosBackup.save },
      { label: 'Recuperarlas de un ZIP', sub: 'Añade las que falten, sin repetir', value: PhotosBackup.pick },
    ]],
  };

  async function open(name) {
    const [title, items] = MENUS[name], action = await actionSheet(title, items());
    if (action) action();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-backup]');
    if (b) open(b.dataset.backup);
  });
  return Object.freeze({ open });
})();
