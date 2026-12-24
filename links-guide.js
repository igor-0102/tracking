/* Tracking · v3.7.0 · Ajustes → Health Connect → «¿Cómo lo activo en mi app?»: qué apps llegan a Tracking a través de
   Health Connect y cómo activar en cada una que compartan sus datos. Sin conexiones nuevas: todo pasa por
   Health Connect dentro del móvil. Excepciones: Hevy (con su clave, D14, o pegando el texto que copia, D16) y los CSV de Strong y FitNotes (D15). Google Fit cierra su conexión propia (API) en 2026: también va por aquí. */
'use strict';

window.LinksGuide = (() => {
  // [app, qué trae, cómo activarlo]
  const APPS = [
    ['Samsung Health (Galaxy Watch)', 'Pasos del reloj y del móvil juntos, peso, entrenos y carreras con pulso y ritmo', 'Samsung Health → ⋮ → Ajustes → Health Connect → activa lo que quieras compartir.'],
    ['Google Fit', 'Pasos, peso y actividades', 'Google Fit → Perfil → ⚙ → «Sincronizar Fit con Health Connect».'],
    ['Fitbit / Pixel Watch', 'Pasos, peso y entrenos', 'Fitbit → Tú (perfil) → Ajustes de la app → Health Connect → actívalo.'],
    ['Garmin Connect', 'Pasos y actividades', 'Garmin Connect → Más → Ajustes → Apps conectadas → Health Connect.'],
    ['Zepp (Amazfit)', 'Pasos, peso y entrenos', 'Zepp → Perfil → Añadir cuentas → Health Connect.'],
    ['Mi Fitness (Xiaomi)', 'Pasos y entrenos de la Mi Band o el reloj', 'Mi Fitness → Perfil → Apps de terceros → Health Connect.'],
    ['Básculas (Withings, Renpho…)', 'Peso', 'En su app: Ajustes → Health Connect (o «Apps conectadas»).'],
    ['Hevy', 'Entrenos con series y kilos', 'Gratis: en Hevy, entreno → Compartir → «Copiar texto», y en Tracking, Ajustes → Hevy → «Pegar un entreno». Para que Tracking te avise en Inicio cuando te falte alguno: Hevy → Ajustes → Integraciones → Health Connect. Todo tu historial de golpe: su archivo CSV.'],
    ['Strong y FitNotes', 'Entrenos con series y kilos', 'Exporta tus datos en CSV desde su app y usa Ajustes → Otras apps y archivos → «Importar entrenos».'],
    ['Strava', 'Actividades (el mapa puede no llegar: añádelo con su GPX)', 'Strava → Ajustes → Aplicaciones, servicios y dispositivos → Health Connect.'],
  ];

  function html() {
    return `<p>Tracking lee <b>Health Connect</b>, el «almacén» de salud de Android donde estas apps dejan sus datos: no salen del móvil
      ni hace falta iniciar sesión. Los entrenos de Hevy, Strong y FitNotes van aparte porque Health Connect no guarda las series ni los kilos.</p>
      ${APPS.map(([app, what, how]) => `<div class="guide-app"><b>${esc(app)}</b><small>${esc(what)}</small><p class="fine">${esc(how)}</p></div>`).join('')}
      <p><b>Después:</b> en Tracking, Ajustes → Health Connect → «Conectar» y «Traer ahora».</p>
      <p class="fine">Si dos apps cuentan pasos (por ejemplo el móvil y el reloj), Health Connect no los suma dos veces: usa el orden de
      «Prioridad de las apps» (Ajustes del móvil → Health Connect → Datos y acceso → Actividad → Pasos). Pon arriba la de tu reloj.</p>
      <p class="fine">Los menús pueden cambiar un poco según la versión de cada app.</p>`;
  }

  const open = () => StepsDayUI.infoPage('Apps compatibles', html());
  document.addEventListener('click', e => { if (e.target.closest('[data-links-guide]')) open(); });
  return { open, APPS };
})();
