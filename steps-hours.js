/* Tracking · v3.7.0 · pasos por horas y de qué app vienen. Lógica pura con tests.
   Los datos llegan de Health Connect (HealthBridge.hours): { date, hours: [24 números], origins: ['paquete', …] }. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StepsHours = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // Apps conocidas que escriben pasos en Health Connect (paquete de Android → nombre).
  const APPS = {
    'com.sec.android.app.shealth': 'Samsung Health', 'com.google.android.apps.fitness': 'Google Fit',
    'com.fitbit.FitbitMobile': 'Fitbit', 'com.garmin.android.apps.connectmobile': 'Garmin Connect',
    'com.huami.watch.hmwatchmanager': 'Zepp', 'com.xiaomi.wearable': 'Mi Fitness', 'com.mi.health': 'Mi Fitness',
    'com.huawei.health': 'Huawei Salud', 'com.withings.wiscale2': 'Withings', 'com.oura.android': 'Oura',
    'com.polar.polarflow': 'Polar Flow', 'com.suunto.android': 'Suunto', 'com.strava': 'Strava',
    'com.google.android.apps.healthdata': 'el propio móvil (Health Connect)', android: 'el propio móvil',
  };
  const appName = pkg => APPS[pkg] || String(pkg || '').split('.').filter(Boolean).pop() || 'otra app';

  /* Nombres de las apps de origen, sin repetir. */
  const origins = list => [...new Set((list || []).map(appName))];

  /* Limpia las 24 horas: números enteros ≥ 0. */
  const clean = hours => Array.from({ length: 24 }, (_, h) => Math.max(0, Math.round(Number((hours || [])[h]) || 0)));

  /* Resumen del día: total, hora con más pasos, horas activas (≥ 250 pasos, como los avisos de «muévete»)
     y la primera y última hora con pasos. */
  function summary(hours) {
    const hs = clean(hours), total = hs.reduce((a, n) => a + n, 0);
    let peak = null;
    hs.forEach((n, h) => { if (n > 0 && (peak == null || n > hs[peak])) peak = h; });
    const any = hs.map((n, h) => (n > 0 ? h : -1)).filter(h => h >= 0);
    return { hours: hs, total, peak, peakCount: peak == null ? 0 : hs[peak], active: hs.filter(n => n >= 250).length,
      first: any.length ? any[0] : null, last: any.length ? any[any.length - 1] : null };
  }

  /* Cuántos pasos llevabas a esta hora (hasta `hour` incluida). */
  const upTo = (hours, hour) => clean(hours).slice(0, Math.max(0, Math.min(23, hour)) + 1).reduce((a, n) => a + n, 0);

  return { APPS, appName, origins, clean, summary, upTo };
});
