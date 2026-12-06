/* Tracking · v3.7.0 · Ajustes → Vinculaciones → «Apps compatibles»: qué apps llegan a Tracking a través de
   Health Connect y cómo activar en cada una que compartan sus datos. Sin conexiones nuevas: todo pasa por
   Health Connect dentro del móvil. Google Fit cierra su conexión propia (API) en 2026: también va por aquí. */
'use strict';

window.LinksGuide = (() => {
  // [app, qué trae, cómo activarlo]
  const APPS = [
    ['Samsung Health (Galaxy Watch)', 'Pasos del reloj y del móvil juntos, peso, entrenos', 'Samsung Health → ⋮ → Ajustes → Health Connect → activa lo que quieras compartir.'],
    ['Google Fit', 'Pasos, peso y actividades', 'Google Fit → Perfil → ⚙ → «Sincronizar Fit con Health Connect».'],
    ['Fitbit / Pixel Watch', 'Pasos, peso y entrenos', 'Fitbit → Tú (perfil) → Ajustes de la app → Health Connect → actívalo.'],
    ['Garmin Connect', 'Pasos y actividades', 'Garmin Connect → Más → Ajustes → Apps conectadas → Health Connect.'],
    ['Zepp (Amazfit)', 'Pasos, peso y entrenos', 'Zepp → Perfil → Añadir cuentas → Health Connect.'],
    ['Mi Fitness (Xiaomi)', 'Pasos y entrenos de la Mi Band o el reloj', 'Mi Fitness → Perfil → Apps de terceros → Health Connect.'],
    ['Básculas (Withings, Renpho…)', 'Peso', 'En su app: Ajustes → Health Connect (o «Apps conectadas»).'],
    ['Strava', 'Actividades con recorrido', 'Strava → Ajustes → Aplicaciones, servicios y dispositivos → Health Connect.'],
  ];

  function html() {
    return `<p>Tracking no se conecta a cada app por separado: lee <b>Health Connect</b>, el «almacén» de salud de Android
      donde estas apps dejan sus datos. Así tus datos no salen del móvil ni hace falta iniciar sesión en ningún sitio.</p>
      ${APPS.map(([app, what, how]) => `<div class="guide-app"><b>${esc(app)}</b><small>${esc(what)}</small><p class="fine">${esc(how)}</p></div>`).join('')}
      <p><b>Después:</b> en Tracking, Ajustes → Vinculaciones → Health Connect → «Conectar» y «Traer ahora».</p>
      <p class="fine">Si dos apps cuentan pasos (por ejemplo el móvil y el reloj), Health Connect no los suma dos veces: usa el orden de
      «Prioridad de las apps» (Ajustes del móvil → Health Connect → Datos y acceso → Actividad → Pasos). Pon arriba la de tu reloj.</p>
      <p class="fine">Los menús pueden cambiar un poco según la versión de cada app.</p>`;
  }

  const open = () => StepsDayUI.infoPage('Apps compatibles', html());
  document.addEventListener('click', e => { if (e.target.closest('[data-links-guide]')) open(); });
  return { open, APPS };
})();
