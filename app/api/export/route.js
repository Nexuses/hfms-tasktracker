import { getAll, FIELDS, authorized, deny } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!(await authorized(req))) return deny();
  const { tasks } = await getAll();
  const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [FIELDS.join(','), ...tasks.map(r => FIELDS.map(f => esc(r[f])).join(','))].join('\n');
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="hfms-task-tracker.csv"' } });
}
