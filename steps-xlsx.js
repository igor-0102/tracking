/* Tracking · C44 · exportar pasos a Excel: una fila por día (fecha real, pasos, objetivo y si se cumplió) y un
   gráfico de barras. Reutiliza el generador del Excel de pesos (WeightXlsx: zipStore, bookFiles, excelDate). */
'use strict';

(() => {
  const X = () => window.WeightXlsx;

  /* Filas ordenadas por fecha. El objetivo es el actual (la app no guarda el de cada día). */
  function stepsRows(log, goal) {
    const g = Number.isFinite(goal) && goal >= 1000 ? Math.round(goal) : 10000;
    return Object.entries(log || {}).filter(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number(n) > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, n]) => ({ date, serial: X().excelDate(date), count: Math.round(Number(n)), goal: g, done: Number(n) >= g }));
  }

  function worksheet(rows) {
    const { text, num } = X().cell;
    const header = `<row r="1">${text('A1', 'Fecha', 1)}${text('B1', 'Pasos', 1)}${text('C1', 'Objetivo', 1)}${text('D1', 'Cumplido', 1)}</row>`;
    const body = rows.map((row, i) => {
      const r = i + 2;
      return `<row r="${r}">${num(`A${r}`, row.serial, 2)}${num(`B${r}`, row.count, 0)}${num(`C${r}`, row.goal, 0)}${text(`D${r}`, row.done ? 'Sí' : 'No')}</row>`;
    }).join('');
    return `${X().HEAD}<worksheet xmlns="${X().NS_MAIN}" xmlns:r="${X().NS_REL}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      + '<sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="13" customWidth="1"/><col min="2" max="3" width="11" customWidth="1"/><col min="4" max="4" width="11" customWidth="1"/></cols>'
      + `<sheetData>${header}${body}</sheetData><autoFilter ref="A1:D${rows.length + 1}"/><drawing r:id="rId1"/></worksheet>`;
  }

  function chart(rows) {
    const last = rows.length + 1, cache = X().cache;
    const ser = `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>Pasos</c:v></c:tx><c:spPr><a:solidFill><a:srgbClr val="22C3E6"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>`
      + `<c:cat><c:numRef><c:f>'Pasos'!$A$2:$A$${last}</c:f>${cache('numCache', rows.map(r => r.serial), 'dd/mm/yyyy')}</c:numRef></c:cat>`
      + `<c:val><c:numRef><c:f>'Pasos'!$B$2:$B$${last}</c:f>${cache('numCache', rows.map(r => r.count), '0')}</c:numRef></c:val></c:ser>`;
    const axes = '<c:dateAx><c:axId val="10"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="dd/mm/yy" sourceLinked="0"/><c:tickLblPos val="low"/><c:crossAx val="20"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblOffset val="100"/><c:baseTimeUnit val="days"/></c:dateAx>'
      + '<c:valAx><c:axId val="20"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="10"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>';
    return `${X().HEAD}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${X().NS_REL}">`
      + '<c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Pasos por día</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>'
      + `<c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="40"/><c:axId val="10"/><c:axId val="20"/></c:barChart>${axes}</c:plotArea>`
      + '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>';
  }

  function packageFiles(log, goal) {
    const rows = stepsRows(log, goal);
    return X().bookFiles({ sheet: 'Pasos', title: 'Pasos de Tracking', sheetXml: worksheet(rows), chartXml: chart(rows), lastCol: 'D', rows: rows.length });
  }

  window.StepsXlsx = Object.freeze({ stepsRows, packageFiles, create: (log, goal) => X().zipStore(packageFiles(log, goal)) });
})();
