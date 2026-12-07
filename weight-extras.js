/* Tracking · extras del peso: celebración al acercarte a tu objetivo y exportar los pesos a Excel.
   (Entregado por Codex; Claude lo sacó de app.js, que ya supera las 800 líneas.)
   El archivo .xlsx lo genera weight-xlsx.js. */
'use strict';

/* ---------- Celebración: nuevo peso más cerca del objetivo que cualquier registro anterior ---------- */
function closerToGoal(kg, goal, history) {
  if (!(goal > 0) || !history.length) return false;
  const previous = Math.min(...history.map(e => Math.abs(e.kg - goal)));
  return Math.abs(kg - goal) < previous - 0.005;
}
function celebrateGoalProgress() {
  const hero = $('#summary .hero');
  if (!hero) return;
  hero.classList.remove('goal-celebrate');
  void hero.offsetWidth;      // reinicia la animación
  hero.classList.add('goal-celebrate');
  setTimeout(() => hero.classList.remove('goal-celebrate'), 1500);
}
// Aviso tras guardar un peso. before: registros que había antes de guardar.
function weightSavedToast(kg, date, wasEdit, before) {
  const progress = !wasEdit && closerToGoal(kg, S.goal, before.filter(e => e.date !== date));
  if (!progress || window.GymMotivation?.enabled() === false) {
    toast(wasEdit ? 'Registro actualizado' : `Guardado: ${fmtKg(kg)} kg`);
    return;
  }
  celebrateGoalProgress();
  toast(`🎉 ¡Nuevo peso más cerca de tu objetivo de ${fmtKg(S.goal)} kg!`);
}

/* ---------- Exportar los pesos a Excel ---------- */
async function exportWeightExcel() {
  if (!entries.length) return toast('No hay pesos que exportar');
  const blob = createWeightWorkbook(entries);
  const name = `tracking-pesos-${todayISO()}.xlsx`;
  await exportBlob(blob, name, { title: 'Pesos de Tracking', dialogTitle: 'Guardar o enviar Excel', shared: 'Excel exportado', downloaded: 'Excel descargado', failed: 'No se pudo exportar el Excel' });
}
document.addEventListener('click', e => { if (e.target.closest('[data-action="export-excel"]')) exportWeightExcel(); });
