import ExcelJS from 'exceljs';
import { db, authorized, deny } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const NAVY = 'FF1A1F36', INDIGO = 'FF635BFF', LINE = 'FFE3E8EE', MUTE = 'FF687385';
const argb = h => 'FF' + (h || '#a3acba').replace('#', '').toUpperCase();
const tint = (h, a = 0.18) => { const n = parseInt((h || '#a3acba').slice(1), 16); const mix = c => Math.round(c * a + 255 * (1 - a)); return 'FF' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix).map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(); };
const dt = s => s ? new Date(s + 'T00:00:00Z') : null;
const iso = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = dt(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const thin = { style: 'thin', color: { argb: LINE } };
const box = { top: thin, left: thin, bottom: thin, right: thin };
const font = (o = {}) => ({ name: 'Arial', size: 10, ...o });

function header(ws, row, cols) {
  const r = ws.getRow(row); cols.forEach((c, i) => { const cell = r.getCell(i + 1); cell.value = c; cell.font = font({ bold: true, color: { argb: 'FFFFFFFF' } }); cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; cell.alignment = { vertical: 'middle', wrapText: true }; cell.border = box; });
  r.height = 26;
}
function title(ws, t, sub) {
  ws.getCell('A1').value = t; ws.getCell('A1').font = font({ bold: true, size: 15, color: { argb: NAVY } });
  ws.getCell('A2').value = sub; ws.getCell('A2').font = font({ italic: true, color: { argb: MUTE } });
}

export async function GET(req) {
  if (!authorized(req)) return deny();
  const d = await db();
  const [tasks, projects, stages, parties, reminders] = await Promise.all([d.all('SELECT * FROM tasks ORDER BY project, id'), d.all('SELECT * FROM projects ORDER BY sort'), d.all('SELECT * FROM stages ORDER BY sort'), d.all('SELECT * FROM parties ORDER BY id'), d.all('SELECT * FROM reminders ORDER BY due')]);
  const today = new Date(); const t0 = iso(new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())));
  const doneSet = new Set(stages.filter(s => Number(s.done)).map(s => s.name));
  const sColor = Object.fromEntries(stages.map(s => [s.name, s.color]));
  const pName = Object.fromEntries(projects.map(p => [p.id, p.name]));
  const wb = new ExcelJS.Workbook(); wb.creator = 'Nexuses CX Product Tracker'; wb.created = new Date();
  const N = tasks.length; const last = 4 + N;
  const ws = wb.addWorksheet('Summary', { views: [{ showGridLines: false }] });
  const wg = wb.addWorksheet('Gantt', { views: [{ state: 'frozen', xSplit: 7, ySplit: 5, showGridLines: false }] });
  const wd = wb.addWorksheet('Due and upcoming', { views: [{ showGridLines: false }] });
  const wt = wb.addWorksheet('Tasks', { views: [{ state: 'frozen', xSplit: 2, ySplit: 4, showGridLines: false }] });
  const wbk = wb.addWorksheet('Blockers', { views: [{ showGridLines: false }] });
  const wr = wb.addWorksheet('Reminders', { views: [{ showGridLines: false }] });

  /* Tasks sheet (source for Summary formulas) */
  title(wt, 'All tasks and features', `Exported ${t0}. Due date basis explains where each due date came from.`);
  const tcols = [['ID', 9], ['Project', 18], ['Type', 9], ['Section', 22], ['Requirement', 52], ['Stage', 13], ['Priority', 11], ['Owner', 12], ['QC', 15], ['Start', 12], ['Due', 12], ['Days left', 9], ['Progress', 10], ['Overdue', 9], ['Waiting on', 12], ['Due date basis', 34], ['Roadblocks / open decisions', 48], ['Dependencies', 36], ['Risks', 36]];
  header(wt, 4, tcols.map(c => c[0])); tcols.forEach(([, w], i) => wt.getColumn(i + 1).width = w);
  tasks.forEach((t, i) => {
    const r = 5 + i; const row = wt.getRow(r);
    const vals = [t.code, pName[t.project] || t.project, t.type || 'Task', t.section, t.requirement, t.status, t.priority, t.owner, t.qc, dt(t.start), dt(t.due), null, (Number(t.progress) || 0) / 100, null, t.blocked_by, t.basis || (t.source === 'Dashboard' ? 'Set in dashboard' : ''), t.roadblocks, t.dependencies, t.risks];
    vals.forEach((v, j) => { const c = row.getCell(j + 1); c.value = v; c.font = font(); c.border = box; c.alignment = { vertical: 'top', wrapText: [3, 4, 15, 16, 17, 18].includes(j) }; });
    row.getCell(10).numFmt = 'd mmm yyyy'; row.getCell(11).numFmt = 'd mmm yyyy';
    row.getCell(12).value = { formula: `IF(K${r}="","",K${r}-TODAY())` }; row.getCell(12).numFmt = '0;[Red]-0;0';
    row.getCell(13).numFmt = '0%';
    row.getCell(14).value = { formula: `IF(AND(K${r}<>"",K${r}<TODAY(),${[...doneSet].map(s => `F${r}<>"${s}"`).join(',') || 'TRUE'}),"Overdue","")` };
    row.getCell(1).font = font({ bold: true });
    const c = sColor[t.status]; row.getCell(6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tint(c, .25) } }; row.getCell(6).font = font({ bold: true });
  });
  wt.autoFilter = { from: 'A4', to: `S${last}` };
  wt.addConditionalFormatting({ ref: `N5:N${last}`, rules: [{ type: 'containsText', operator: 'containsText', text: 'Overdue', style: { font: { color: { argb: 'FFB3093C' }, bold: true } } }] });
  wt.addConditionalFormatting({ ref: `M5:M${last}`, rules: [{ type: 'dataBar', minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: INDIGO }, gradient: false }] });

  /* Summary */
  title(ws, 'CX Platform: product development summary', `Nexuses × RSM Kuwait · exported ${t0}. Counts are live formulas over the Tasks sheet.`);
  ws.getColumn(1).width = 30; for (let i = 2; i <= 8; i++) ws.getColumn(i).width = 15;
  header(ws, 4, ['Project', 'Items', 'Done', '% done', 'Avg progress', 'Overdue', 'Due in 7 days', 'Waiting on someone']);
  const TR = `Tasks!$B$5:$B$${last}`, TS = `Tasks!$F$5:$F$${last}`, TK = `Tasks!$K$5:$K$${last}`, TN = `Tasks!$N$5:$N$${last}`, TM = `Tasks!$M$5:$M$${last}`, TO = `Tasks!$O$5:$O$${last}`;
  const doneF = (crit) => [...doneSet].map(s => `COUNTIFS(${crit}${TS},"${s}")`).join('+') || '0';
  [...projects.map(p => p.name), 'All projects'].forEach((name, i) => {
    const r = 5 + i; const all = name === 'All projects'; const cr = all ? '' : `${TR},$A${r},`;
    ws.getCell(`A${r}`).value = name;
    ws.getCell(`B${r}`).value = { formula: all ? `COUNTA(Tasks!$A$5:$A$${last})` : `COUNTIF(${TR},$A${r})` };
    ws.getCell(`C${r}`).value = { formula: doneF(cr) };
    ws.getCell(`D${r}`).value = { formula: `IF(B${r}=0,0,C${r}/B${r})` }; ws.getCell(`D${r}`).numFmt = '0%';
    ws.getCell(`E${r}`).value = { formula: all ? `IFERROR(AVERAGE(${TM}),0)` : `IFERROR(AVERAGEIF(${TR},$A${r},${TM}),0)` }; ws.getCell(`E${r}`).numFmt = '0%';
    ws.getCell(`F${r}`).value = { formula: all ? `COUNTIF(${TN},"Overdue")` : `COUNTIFS(${TR},$A${r},${TN},"Overdue")` };
    ws.getCell(`G${r}`).value = { formula: `COUNTIFS(${cr}${TK},">="&TODAY(),${TK},"<="&TODAY()+7)` };
    ws.getCell(`H${r}`).value = { formula: `COUNTIFS(${cr}${TO},"<>")-(${[...doneSet].map(x => `COUNTIFS(${cr}${TO},"<>",${TS},"${x}")`).join('+') || '0'})` };
    ws.getRow(r).eachCell(c => { c.border = box; c.font = font({ bold: all }); });
  });
  const pr = 5 + projects.length;
  ws.addConditionalFormatting({ ref: `D5:E${pr}`, rules: [{ type: 'dataBar', minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: INDIGO }, gradient: false }] });
  ws.addConditionalFormatting({ ref: `F5:F${pr}`, rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: ['0'], style: { font: { color: { argb: 'FFB3093C' }, bold: true } } }] });

  let r0 = pr + 3;
  ws.getCell(`A${r0 - 1}`).value = 'Items by stage'; ws.getCell(`A${r0 - 1}`).font = font({ bold: true, size: 12, color: { argb: NAVY } });
  header(ws, r0, ['Stage', ...projects.map(p => p.name), 'Total']);
  stages.forEach((s, i) => {
    const r = r0 + 1 + i; ws.getCell(`A${r}`).value = s.name; ws.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tint(s.color, .3) } };
    projects.forEach((p, j) => { ws.getCell(r, 2 + j).value = { formula: `COUNTIFS(${TR},"${p.name}",${TS},$A${r})` }; });
    ws.getCell(r, 2 + projects.length).value = { formula: `SUM(B${r}:${String.fromCharCode(65 + projects.length)}${r})` };
    ws.getRow(r).eachCell(c => { c.border = box; c.font = font(); });
  });
  r0 = r0 + stages.length + 3;
  ws.getCell(`A${r0}`).value = 'Where we are in the plan'; ws.getCell(`A${r0}`).font = font({ bold: true, size: 12, color: { argb: NAVY } });
  header(ws, r0 + 1, ['Project', 'Plan start', 'Plan end', 'Time used', 'Items done', 'Gap (done − time)']);
  projects.forEach((p, i) => {
    const r = r0 + 2 + i; const xs = tasks.filter(t => t.project === p.id); const ds = xs.flatMap(t => [t.start, t.due]).filter(Boolean).sort();
    ws.getCell(`A${r}`).value = p.name; ws.getCell(`B${r}`).value = dt(ds[0]); ws.getCell(`C${r}`).value = dt(ds.at(-1));
    ws.getCell(`B${r}`).numFmt = ws.getCell(`C${r}`).numFmt = 'd mmm yyyy';
    ws.getCell(`D${r}`).value = { formula: `IF(C${r}=B${r},1,MAX(0,MIN(1,(TODAY()-B${r})/(C${r}-B${r}))))` }; ws.getCell(`D${r}`).numFmt = '0%';
    ws.getCell(`E${r}`).value = { formula: `INDEX($D$5:$D$${pr},MATCH(A${r},$A$5:$A$${pr},0))` }; ws.getCell(`E${r}`).numFmt = '0%';
    ws.getCell(`F${r}`).value = { formula: `E${r}-D${r}` }; ws.getCell(`F${r}`).numFmt = '+0%;[Red]-0%;0%';
    ws.getRow(r).eachCell(c => { c.border = box; c.font = font(); });
  });
  ws.addConditionalFormatting({ ref: `D${r0 + 2}:E${r0 + 1 + projects.length}`, rules: [{ type: 'dataBar', minLength: 0, maxLength: 100, cfvo: [{ type: 'num', value: 0 }, { type: 'num', value: 1 }], color: { argb: INDIGO }, gradient: false }] });
  ws.getCell(`A${r0 + 3 + projects.length}`).value = 'Time used compares today with each project\'s first start date and last due date. A negative gap means completion is behind the calendar.';
  ws.getCell(`A${r0 + 3 + projects.length}`).font = font({ italic: true, color: { argb: MUTE } });

  /* Gantt */
  const dated = tasks.filter(t => t.start && t.due);
  const gStart = [t0, ...dated.map(t => t.start)].sort()[0]; const gEnd = dated.map(t => t.due).sort().at(-1) || t0;
  const nDays = Math.round((dt(gEnd) - dt(gStart)) / 86400000) + 2;
  title(wg, 'Gantt chart', `Bars run from start to due date, coloured by stage; the darker part shows % progress. Today is outlined in indigo, reminders in amber (row 4).`);
  const gc = [['ID', 8], ['Task', 44], ['Project', 14], ['Owner', 10], ['Stage', 12], ['Start', 10], ['Due', 10]];
  header(wg, 5, gc.map(c => c[0])); gc.forEach(([, w], i) => wg.getColumn(i + 1).width = w);
  const remByDay = {}; for (const r of reminders) (remByDay[r.due] ||= []).push(r.title);
  for (let k = 0; k < nDays; k++) {
    const day = addDays(gStart, k); const col = 8 + k; wg.getColumn(col).width = 3.2;
    const h = wg.getCell(5, col); h.value = Number(day.slice(8)); h.font = font({ size: 8, bold: true, color: { argb: 'FFFFFFFF' } }); h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: day === t0 ? INDIGO : NAVY } }; h.alignment = { horizontal: 'center' };
    if (k === 0 || day.endsWith('-01')) { const m = wg.getCell(3, col); m.value = dt(day).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }); m.font = font({ bold: true, color: { argb: NAVY } }); }
    if (remByDay[day]) { const rc = wg.getCell(4, col); rc.value = '◆'; rc.font = font({ color: { argb: 'FFF5A623' }, bold: true }); rc.alignment = { horizontal: 'center' }; rc.note = remByDay[day].join('\n'); }
  }
  dated.sort((a, b) => (a.project + a.start).localeCompare(b.project + b.start)).forEach((t, i) => {
    const r = 6 + i; const row = wg.getRow(r);
    [t.code, t.requirement, pName[t.project] || t.project, t.owner, t.status, dt(t.start), dt(t.due)].forEach((v, j) => { const c = row.getCell(j + 1); c.value = v; c.font = font({ size: 9, bold: j === 0 }); c.border = { bottom: thin }; });
    row.getCell(6).numFmt = row.getCell(7).numFmt = 'd mmm';
    const color = sColor[t.status] || '#a3acba'; const s = Math.round((dt(t.start) - dt(gStart)) / 86400000); const e = Math.round((dt(t.due) - dt(gStart)) / 86400000);
    const doneUpTo = s + Math.round((e - s + 1) * (Number(t.progress) || 0) / 100) - 1;
    for (let k = 0; k < nDays; k++) {
      const c = row.getCell(8 + k); const day = addDays(gStart, k);
      if (k >= s && k <= e) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: k <= doneUpTo ? argb(color) : tint(color, .45) } };
      const overdue = t.due < t0 && !doneSet.has(t.status);
      if (k >= s && k <= e && overdue) c.border = { top: { style: 'thin', color: { argb: 'FFDF1B41' } }, bottom: { style: 'thin', color: { argb: 'FFDF1B41' } } };
      if (day === t0) c.border = { ...(c.border || {}), left: { style: 'thin', color: { argb: INDIGO } }, right: { style: 'thin', color: { argb: INDIGO } } };
    }
    row.height = 16;
  });
  let lr = 8 + dated.length; wg.getCell(`B${lr}`).value = 'Stage colours'; wg.getCell(`B${lr}`).font = font({ bold: true });
  stages.forEach((s, i) => { wg.getCell(`A${lr + 1 + i}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(s.color) } }; wg.getCell(`B${lr + 1 + i}`).value = s.name; wg.getCell(`B${lr + 1 + i}`).font = font(); });

  /* Due & upcoming */
  title(wd, 'What is due and what is coming', `As of ${t0}. Excludes items in a completed stage.`);
  [['ID', 9], ['Requirement', 60], ['Project', 18], ['Stage', 13], ['Owner', 12], ['Due', 12], ['Progress', 10], ['Waiting on', 12], ['Due date basis', 40]].forEach(([, w], i) => wd.getColumn(i + 1).width = w);
  let rr = 4;
  const open = tasks.filter(t => !doneSet.has(t.status) && t.due);
  for (const [label, xs] of [['Overdue', open.filter(t => t.due < t0)], ['Due in the next 7 days', open.filter(t => t.due >= t0 && t.due <= addDays(t0, 7))], ['Upcoming (8 to 30 days)', open.filter(t => t.due > addDays(t0, 7) && t.due <= addDays(t0, 30))], ['Later', open.filter(t => t.due > addDays(t0, 30))]]) {
    wd.getCell(`A${rr}`).value = `${label} (${xs.length})`; wd.getCell(`A${rr}`).font = font({ bold: true, size: 12, color: { argb: label === 'Overdue' ? 'FFB3093C' : NAVY } }); rr++;
    header(wd, rr, ['ID', 'Requirement', 'Project', 'Stage', 'Owner', 'Due', 'Progress', 'Waiting on', 'Due date basis']); rr++;
    for (const t of xs.sort((a, b) => a.due.localeCompare(b.due))) {
      const row = wd.getRow(rr++); [t.code, t.requirement, pName[t.project], t.status, t.owner, dt(t.due), (Number(t.progress) || 0) / 100, t.blocked_by, t.basis].forEach((v, j) => { const c = row.getCell(j + 1); c.value = v; c.font = font(); c.border = box; c.alignment = { vertical: 'top', wrapText: j === 1 || j === 8 }; });
      row.getCell(6).numFmt = 'd mmm yyyy'; row.getCell(7).numFmt = '0%'; row.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: tint(sColor[t.status], .25) } };
    }
    rr++;
  }

  /* Blockers */
  title(wbk, 'Blockers by party', 'Open items marked "Waiting on" a party, with the roadblock or open decision.');
  [['ID', 9], ['Requirement', 50], ['Project', 18], ['Stage', 13], ['Due', 12], ['Roadblock / open decision', 70]].forEach(([, w], i) => wbk.getColumn(i + 1).width = w);
  rr = 4;
  for (const p of parties) {
    const xs = tasks.filter(t => t.blocked_by === p.name && !doneSet.has(t.status));
    wbk.getCell(`A${rr}`).value = `Waiting on ${p.name} (${xs.length})`; wbk.getCell(`A${rr}`).font = font({ bold: true, size: 12, color: { argb: argb(p.color) } }); rr++;
    header(wbk, rr, ['ID', 'Requirement', 'Project', 'Stage', 'Due', 'Roadblock / open decision']); rr++;
    for (const t of xs) { const row = wbk.getRow(rr++); [t.code, t.requirement, pName[t.project], t.status, dt(t.due), t.roadblocks].forEach((v, j) => { const c = row.getCell(j + 1); c.value = v; c.font = font(); c.border = box; c.alignment = { vertical: 'top', wrapText: j === 1 || j === 5 }; }); row.getCell(5).numFmt = 'd mmm yyyy'; }
    rr++;
  }

  /* Reminders */
  title(wr, 'Reminders', 'Dated reminders shown on the calendar and Gantt.');
  [['Date', 13], ['Reminder', 60], ['Project', 18], ['Linked task', 10], ['Note', 50], ['Done', 8]].forEach(([, w], i) => wr.getColumn(i + 1).width = w);
  header(wr, 4, ['Date', 'Reminder', 'Project', 'Linked task', 'Note', 'Done']);
  reminders.forEach((r, i) => { const row = wr.getRow(5 + i); const tk = tasks.find(t => Number(t.id) === Number(r.task_id)); [dt(r.due), r.title, pName[r.project] || 'All', tk?.code || '', r.note, Number(r.done) ? 'Yes' : '']
    .forEach((v, j) => { const c = row.getCell(j + 1); c.value = v; c.font = font(); c.border = box; c.alignment = { wrapText: j === 1 || j === 4, vertical: 'top' }; }); row.getCell(1).numFmt = 'd mmm yyyy'; });

  wb.worksheets.forEach(w => { w.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9, margins: { left: .3, right: .3, top: .4, bottom: .4, header: .2, footer: .2 } }; });
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="CX-Product-Tracker-${t0}.xlsx"` } });
}
