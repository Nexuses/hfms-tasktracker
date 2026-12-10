import ExcelJS from 'exceljs';
import { getAll, authorized, deny } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

// One sheet, same columns as the Dev Timeline tab of the HFMS sheet.
const COLS = [['Phase', 'section', 10], ['Task', 'requirement', 48], ['Owner', 'owner', 11], ['Start', 'start_day', 7], ['End', 'end_day', 7], ['Start date', 'start', 12], ['End date', 'due', 12], ['Status', 'status', 13]];
const order = (a, b) => (a.section || '').localeCompare(b.section || '') || (a.start || '').localeCompare(b.start || '') || a.id - b.id;
const tint = h => { const n = parseInt((h || '#a3acba').slice(1), 16); return 'FF' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => Math.round(c * .25 + 255 * .75).toString(16).padStart(2, '0')).join('').toUpperCase(); };

export async function GET(req) {
  if (!(await authorized(req))) return deny();
  const { tasks, stages } = await getAll();
  const color = Object.fromEntries(stages.map(s => [s.name, s.color]));
  const wb = new ExcelJS.Workbook(); wb.creator = 'Nexuses · HFMS Website Task Tracker'; wb.created = new Date();
  const ws = wb.addWorksheet('Dev Timeline', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLS.map(([header, key, width]) => ({ header, key, width }));
  const head = ws.getRow(1); head.font = { bold: true, color: { argb: 'FFFFFFFF' } }; head.height = 22;
  head.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1A1F36' } }; c.alignment = { vertical: 'middle' }; });
  for (const t of [...tasks].sort(order)) {
    const row = ws.addRow({ ...t, start: t.start ? new Date(t.start + 'T00:00:00Z') : null, due: t.due ? new Date(t.due + 'T00:00:00Z') : null });
    row.getCell('start').numFmt = 'dd mmm yy'; row.getCell('due').numFmt = 'dd mmm yy';
    row.getCell('requirement').alignment = { wrapText: true, vertical: 'top' };
    row.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tint(color[t.status]) } };
  }
  ws.autoFilter = { from: 'A1', to: `H${ws.rowCount}` };
  const t0 = new Date().toISOString().slice(0, 10);
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="HFMS-Task-Tracker-${t0}.xlsx"` } });
}
