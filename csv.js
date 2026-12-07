/* Tracking · CSV compartido (C71): celdas protegidas contra fórmulas y filas con «;» para Excel en español.
   Antes `cell` vivía solo en gym-portability.js. Funciona en el navegador (window.Csv) y en Node (require). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Csv = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  // Nombres importados no deben convertirse en fórmulas al abrir el CSV en una hoja de cálculo.
  const cell = value => {
    const text = String(value ?? '').replace(/[\r\n]+/g, ' ');
    const numeric = typeof value === 'number' || /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(text);
    const safe = !numeric && /^[\s\u0000-\u001f]*[=+@-]/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  // Filas → texto CSV con BOM (para que Excel lea bien las tildes).
  const make = rows => `﻿${rows.map(row => row.map(cell).join(';')).join('\r\n')}`;

  /* C71 · Registro de dieta: una fila por día marcado, del más antiguo al más nuevo. */
  function dietRows(log) {
    const rows = [['Fecha', 'Cumplida', 'Kcal extra', 'Kcal de la dieta']];
    for (const [date, l] of Object.entries(log || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (!l || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      rows.push([date, l.ok ? 'sí' : 'no', l.ok ? 0 : Math.round(Number(l.extra) || 0), l.kcal > 0 ? Math.round(l.kcal) : '']);
    }
    return rows;
  }

  return { cell, make, dietRows };
});
