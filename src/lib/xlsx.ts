// Escreve um ficheiro Excel (.xlsx) simples: várias folhas, cabeçalho a negrito e fixo, números, datas e euros.
// Feito à mão (o .xlsx é um zip de XML) para funcionar no alojamento da Cloudflare sem bibliotecas pesadas.
import { zipSync, strToU8 } from 'fflate';

export type Coluna = { titulo: string; tipo?: 'texto' | 'numero' | 'euro' | 'data' | 'horas'; largura?: number };
export type Folha = { nome: string; colunas: Coluna[]; linhas: (string | number | null | undefined)[][] };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const letra = (i: number) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const serialData = (iso: string) => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000;
// estilos: 0 normal · 1 cabeçalho · 2 data · 3 euro · 4 número · 5 horas
const ESTILO = { texto: 0, data: 2, euro: 3, numero: 4, horas: 5 } as const;

function folhaXml(f: Folha): string {
  const cols = f.colunas.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.largura ?? Math.min(Math.max(c.titulo.length + 2, c.tipo === 'texto' || !c.tipo ? 18 : 12), 60)}" customWidth="1"/>`).join('');
  const cab = `<row r="1">${f.colunas.map((c, i) => `<c r="${letra(i)}1" t="inlineStr" s="1"><is><t>${esc(c.titulo)}</t></is></c>`).join('')}</row>`;
  const corpo = f.linhas.map((l, ri) => {
    const r = ri + 2;
    return `<row r="${r}">${l.map((v, ci) => {
      if (v === null || v === undefined || v === '') return '';
      const ref = `${letra(ci)}${r}`, tipo = f.colunas[ci]?.tipo ?? 'texto';
      if (tipo === 'data' && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return `<c r="${ref}" s="2"><v>${serialData(v)}</v></c>`;
      if (tipo !== 'texto' && typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${ESTILO[tipo]}"><v>${v}</v></c>`;
      return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
    }).join('')}</row>`;
  }).join('');
  const ultima = `${letra(Math.max(f.colunas.length - 1, 0))}${f.linhas.length + 1}`;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
    + `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${cols}</cols><sheetData>${cab}${corpo}</sheetData>${f.linhas.length ? `<autoFilter ref="A1:${ultima}"/>` : ''}</worksheet>`;
}

export function criarXlsx(folhas: Folha[]): Uint8Array {
  const nomes = folhas.map((f, i) => esc(f.nome.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || `Folha ${i + 1}`));
  const ficheiros: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${folhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nomes.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${folhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${folhas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00\\ &quot;€&quot;"/><numFmt numFmtId="166" formatCode="0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EAFF"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="4" applyNumberFormat="1"/><xf numFmtId="166" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`),
  };
  folhas.forEach((f, i) => { ficheiros[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(folhaXml(f)); });
  return zipSync(ficheiros, { level: 6 });
}

export function respostaXlsx(nome: string, folhas: Folha[]): Response {
  const bytes = criarXlsx(folhas);
  return new Response(bytes as unknown as BodyInit, { headers: {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="${nome.replace(/[^\w.\- ]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(nome)}`,
    'Cache-Control': 'no-store',
  } });
}
