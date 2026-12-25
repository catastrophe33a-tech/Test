// A small Excel writer: text, numbers and percentages on right-to-left sheets.
// Text is always written as text, so nothing a person typed can run as a formula.
const encoder = new TextEncoder();
const STYLES = { text: 0, title: 1, head: 2, number: 3, percent: 4, label: 5 };
const MAX_TEXT = 32767;

const escape = value => value
  // XML 1.0 has no place for these characters, not even escaped.
  // eslint-disable-next-line no-control-regex
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function column(index) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + (n - 1) % 26) + name;
  return name;
}

function cellXml(cell, row, index) {
  if (cell === null || cell === undefined || cell === '') return '';
  const { v, s } = typeof cell === 'object' ? cell : { v: cell };
  const at = `r="${column(index)}${row}"`;
  if (typeof v === 'number') return `<c ${at} s="${STYLES[s ?? 'number']}"><v>${v}</v></c>`;
  let value = String(v);
  if (value.length > MAX_TEXT) value = `${value.slice(0, MAX_TEXT - 1).toWellFormed()}…`;
  return `<c ${at} s="${STYLES[s ?? 'text']}" t="inlineStr"><is><t xml:space="preserve">${escape(value.toWellFormed())}</t></is></c>`;
}

function sheetXml({ widths = [], rows, freeze = 0 }) {
  const pane = freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  const cols = widths.length
    ? `<cols>${widths.map((width, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`).join('')}</cols>` : '';
  const body = rows.map((cells, i) => `<row r="${i + 1}">${cells.map((cell, j) => cellXml(cell, i + 1, j)).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" workbookViewId="0">${pane}</sheetView></sheetViews>${cols}<sheetData>${body}</sheetData><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}

const edge = side => `<${side} style="thin"><color rgb="FFD0D7E2"/></${side}>`;
const align = more => `<alignment vertical="top" readingOrder="2" wrapText="1"${more ?? ''}/>`;
const STYLE_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><name val="Cairo"/></font><font><b/><sz val="16"/><name val="Cairo"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Cairo"/></font><font><b/><sz val="11"/><name val="Cairo"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F3A68"/></patternFill></fill></fills><borders count="2"><border/><border>${edge('left')}${edge('right')}${edge('top')}${edge('bottom')}</border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf fontId="0" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1">${align()}</xf><xf fontId="1" applyFont="1" applyAlignment="1"><alignment readingOrder="2"/></xf><xf fontId="2" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align()}</xf><xf fontId="0" borderId="1" numFmtId="1" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1">${align(' horizontal="center"')}</xf><xf fontId="0" borderId="1" numFmtId="9" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1">${align(' horizontal="center"')}</xf><xf fontId="3" applyFont="1" applyAlignment="1"><alignment readingOrder="2"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function sheetNames(sheets) {
  const used = new Set();
  return sheets.map(({ name }) => {
    const base = name.replace(/[[\]/\\*?:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'ورقة';
    let result = base;
    for (let n = 2; used.has(result); n++) result = `${base.slice(0, 27)} ${n}`;
    used.add(result);
    return result;
  });
}

export function workbook(sheets) {
  const names = sheetNames(sheets);
  const main = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const relations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageRelations = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  return zip([
    ['[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${main}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${main}.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${main}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="${packageRelations}"><Relationship Id="rId1" Type="${relations}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${head}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${relations}"><sheets>${names.map((name, i) => `<sheet name="${escape(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${packageRelations}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relations}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${relations}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLE_XML],
    ...sheets.map((sheet, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(sheet)])
  ]);
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// A zip without compression: bigger files, almost no processor time.
function zip(files) {
  const parts = files.map(([name, content]) => {
    const data = encoder.encode(content);
    return { name: encoder.encode(name), data, crc: crc32(data) };
  });
  const size = parts.reduce((sum, { name, data }) => sum + 30 + 46 + 2 * name.length + data.length, 22);
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  let at = 0;
  const u16 = value => { view.setUint16(at, value, true); at += 2; };
  const u32 = value => { view.setUint32(at, value, true); at += 4; };
  const put = bytes => { out.set(bytes, at); at += bytes.length; };
  const common = part => { u16(20); u16(0x0800); u16(0); u16(0); u16(0x21); u32(part.crc); u32(part.data.length); u32(part.data.length); u16(part.name.length); u16(0); };
  for (const part of parts) { part.offset = at; u32(0x04034b50); common(part); put(part.name); put(part.data); }
  const start = at;
  for (const part of parts) { u32(0x02014b50); u16(20); common(part); u16(0); u16(0); u16(0); u32(0); u32(part.offset); put(part.name); }
  const length = at - start;
  u32(0x06054b50); u16(0); u16(0); u16(parts.length); u16(parts.length); u32(length); u32(start); u16(0);
  return out;
}
