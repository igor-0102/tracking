/* Generador local de XLSX para el historial de peso. Sin servidor ni dependencias.
   Hoja «Pesos»: fecha (fecha real de Excel), peso, media de 7 días y cambio, con gráfico de líneas.
   Los valores del gráfico van también guardados dentro del archivo para que se vea en visores que no recalculan. */
'use strict';

(() => {
  const enc = new TextEncoder();
  const xml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const u16 = n => new Uint8Array([n & 255, (n >>> 8) & 255]);
  const u32 = n => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);
  const join = parts => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
  const round1 = n => Math.round(n * 10) / 10;
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const NS_PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  // ZIP sin compresión (método «store»), suficiente y válido para .xlsx.
  function zipStore(files) {
    const local = [], central = [];
    let offset = 0;
    for (const [name, content] of Object.entries(files)) {
      const path = enc.encode(name), data = enc.encode(content), crc = crc32(data);
      const common = [u16(20), u16(0x800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(path.length), u16(0)];
      const header = join([new Uint8Array([0x50, 0x4b, 3, 4]), ...common, path, data]);
      central.push(join([new Uint8Array([0x50, 0x4b, 1, 2]), u16(20), ...common, u16(0), u16(0), u16(0), u32(0), u32(offset), path]));
      local.push(header);
      offset += header.length;
    }
    const directory = join(central);
    const end = join([new Uint8Array([0x50, 0x4b, 5, 6]), u16(0), u16(0), u16(central.length), u16(central.length), u32(directory.length), u32(offset), u16(0)]);
    return new Blob([...local, directory, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // Número de serie de fecha de Excel (días desde el 30/12/1899).
  function excelDate(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86400000 + 25569;
  }

  // Filas ordenadas por fecha con la media de los últimos 7 días naturales (igual que la app) y el cambio.
  function weightRows(entries) {
    const list = entries.filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && Number.isFinite(Number(e.kg)))
      .map(e => ({ date: e.date, serial: excelDate(e.date), kg: Number(e.kg) }))
      .sort((a, b) => a.serial - b.serial);
    let j = 0, sum = 0;
    return list.map((row, i) => {
      sum += row.kg;
      while (list[j].serial <= row.serial - 7) { sum -= list[j].kg; j++; }
      return { ...row, avg: round1(sum / (i - j + 1)), change: i ? round1(row.kg - list[i - 1].kg) : null };
    });
  }

  const text = (ref, value, style) => `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t>${xml(value)}</t></is></c>`;
  const num = (ref, value, style) => (value == null ? '' : `<c r="${ref}" s="${style}"><v>${value}</v></c>`);

  function worksheet(rows) {
    const last = rows.length + 1;
    const header = `<row r="1">${text('A1', 'Fecha', 1)}${text('B1', 'Peso (kg)', 1)}${text('C1', 'Media 7 días (kg)', 1)}${text('D1', 'Cambio (kg)', 1)}</row>`;
    const body = rows.map((row, i) => {
      const r = i + 2;
      return `<row r="${r}">${num(`A${r}`, row.serial, 2)}${num(`B${r}`, row.kg, 3)}${num(`C${r}`, row.avg, 3)}${num(`D${r}`, row.change, 4)}</row>`;
    }).join('');
    return `${HEAD}<worksheet xmlns="${NS_MAIN}" xmlns:r="${NS_REL}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      + '<sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="13" customWidth="1"/><col min="2" max="2" width="11" customWidth="1"/><col min="3" max="3" width="18" customWidth="1"/><col min="4" max="4" width="13" customWidth="1"/></cols>'
      + `<sheetData>${header}${body}</sheetData><autoFilter ref="A1:D${last}"/><drawing r:id="rId1"/></worksheet>`;
  }

  function styles() {
    return `${HEAD}<styleSheet xmlns="${NS_MAIN}"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="0.0"/><numFmt numFmtId="166" formatCode="+0.0;-0.0;0.0"/></numFmts>`
      + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F6BED"/><bgColor indexed="64"/></patternFill></fill></fills>'
      + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'
      + '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>'
      + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }

  // Valores copiados dentro del gráfico (caché) para visores que no leen la hoja.
  const cache = (tag, values, format) => `<c:${tag}>${format ? `<c:formatCode>${format}</c:formatCode>` : ''}<c:ptCount val="${values.length}"/>${values.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:${tag}>`;

  function series(index, name, column, rows, key, color, marker) {
    const last = rows.length + 1;
    return `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:v>${name}</c:v></c:tx>`
      + `<c:spPr><a:ln w="${marker ? 12700 : 28575}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:ln></c:spPr>`
      + `<c:marker><c:symbol val="${marker ? 'circle' : 'none'}"/>${marker ? `<c:size val="4"/><c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></c:spPr>` : ''}</c:marker>`
      + `<c:cat><c:numRef><c:f>'Pesos'!$A$2:$A$${last}</c:f>${cache('numCache', rows.map(r => r.serial), 'dd/mm/yyyy')}</c:numRef></c:cat>`
      + `<c:val><c:numRef><c:f>'Pesos'!$${column}$2:$${column}$${last}</c:f>${cache('numCache', rows.map(r => r[key]), '0.0')}</c:numRef></c:val><c:smooth val="0"/></c:ser>`;
  }

  function chart(rows) {
    const axes = '<c:dateAx><c:axId val="10"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="dd/mm/yy" sourceLinked="0"/><c:tickLblPos val="low"/><c:crossAx val="20"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblOffset val="100"/><c:baseTimeUnit val="days"/></c:dateAx>'
      + '<c:valAx><c:axId val="20"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="0.0" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="10"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>';
    return `${HEAD}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${NS_REL}">`
      + '<c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Progreso de peso</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>'
      + `<c:plotArea><c:layout/><c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series(0, 'Peso (kg)', 'B', rows, 'kg', '9AA5C4', true)}${series(1, 'Media 7 días (kg)', 'C', rows, 'avg', '4F6BED', false)}`
      + `<c:marker val="1"/><c:axId val="10"/><c:axId val="20"/></c:lineChart>${axes}</c:plotArea><c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
  }

  function drawing() {
    const anchor = '<xdr:from><xdr:col>5</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>1</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>15</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>22</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to>';
    return `${HEAD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${NS_REL}"><xdr:twoCellAnchor>${anchor}`
      + '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Gráfico de peso"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>'
      + '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>';
  }

  const rel = (id, type, target) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`;
  const rels = items => `${HEAD}<Relationships xmlns="${NS_PKG}">${items.join('')}</Relationships>`;
  const T = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const CT = 'application/vnd.openxmlformats-';

  function contentTypes() {
    const over = (part, type) => `<Override PartName="${part}" ContentType="${CT}${type}"/>`;
    return `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="${CT}package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      + over('/xl/workbook.xml', 'officedocument.spreadsheetml.sheet.main+xml') + over('/xl/worksheets/sheet1.xml', 'officedocument.spreadsheetml.worksheet+xml')
      + over('/xl/styles.xml', 'officedocument.spreadsheetml.styles+xml') + over('/xl/drawings/drawing1.xml', 'officedocument.drawing+xml')
      + over('/xl/charts/chart1.xml', 'officedocument.drawingml.chart+xml') + over('/docProps/core.xml', 'package.core-properties+xml')
      + over('/docProps/app.xml', 'officedocument.extended-properties+xml') + '</Types>';
  }

  function docProps(now, title = 'Pesos de Tracking') {
    return {
      'docProps/core.xml': `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(title)}</dc:title><dc:creator>Tracking</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
      'docProps/app.xml': `${HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Tracking</Application></Properties>`,
    };
  }

  /* Libro de una hoja con un gráfico: lo usan los pesos y los pasos (steps-xlsx.js, C44). */
  function bookFiles({ sheet, title, sheetXml, chartXml, lastCol, rows }) {
    return {
      '[Content_Types].xml': contentTypes(),
      '_rels/.rels': rels([rel('rId1', `${T}officeDocument`, 'xl/workbook.xml'), rel('rId2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml'), rel('rId3', `${T}extended-properties`, 'docProps/app.xml')]),
      ...docProps(new Date().toISOString().replace(/\.\d+Z$/, 'Z'), title),
      'xl/workbook.xml': `${HEAD}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}"><sheets><sheet name="${xml(sheet)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${xml(sheet)}'!$A$1:$${lastCol}$${rows + 1}</definedName></definedNames></workbook>`,
      'xl/_rels/workbook.xml.rels': rels([rel('rId1', `${T}worksheet`, 'worksheets/sheet1.xml'), rel('rId2', `${T}styles`, 'styles.xml')]),
      'xl/styles.xml': styles(),
      'xl/worksheets/sheet1.xml': sheetXml,
      'xl/worksheets/_rels/sheet1.xml.rels': rels([rel('rId1', `${T}drawing`, '../drawings/drawing1.xml')]),
      'xl/drawings/drawing1.xml': drawing(),
      'xl/drawings/_rels/drawing1.xml.rels': rels([rel('rId1', `${T}chart`, '../charts/chart1.xml')]),
      'xl/charts/chart1.xml': chartXml,
    };
  }

  function packageFiles(entries) {
    const rows = weightRows(entries);
    return bookFiles({ sheet: 'Pesos', title: 'Pesos de Tracking', sheetXml: worksheet(rows), chartXml: chart(rows), lastCol: 'D', rows: rows.length });
  }

  window.createWeightWorkbook = entries => zipStore(packageFiles(entries));
  window.WeightXlsx = Object.freeze({ weightRows, excelDate, packageFiles, bookFiles, zipStore, cell: { text, num }, xml, HEAD, NS_MAIN, NS_REL, cache });
})();
