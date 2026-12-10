import { getAll, authorized, deny } from '../../../lib/db';
export const dynamic = 'force-dynamic';
// Same columns as the Dev Timeline tab of the HFMS sheet.
const COLS = [['Phase', 'section'], ['Task', 'requirement'], ['Owner', 'owner'], ['Start', 'start_day'], ['End', 'end_day'], ['Start date', 'start'], ['End date', 'due'], ['Status', 'status']];
export async function GET(req) {
  if (!(await authorized(req))) return deny();
  const { tasks } = await getAll();
  const rows = [...tasks].sort((a, b) => (a.section || '').localeCompare(b.section || '') || (a.start || '').localeCompare(b.start || '') || a.id - b.id);
  const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [COLS.map(c => c[0]).join(','), ...rows.map(r => COLS.map(([, k]) => esc(r[k])).join(','))].join('\n');
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="hfms-task-tracker.csv"' } });
}
