import { db, FIELDS, authorized, deny } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!authorized(req) && new URL(req.url).searchParams.get('k') !== process.env.ADMIN_PASSCODE) return deny();
  const d = await db();
  const rows = await d.all('SELECT * FROM tasks ORDER BY project, id');
  const esc = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [FIELDS.join(','), ...rows.map(r => FIELDS.map(f => esc(r[f])).join(','))].join('\n');
  return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="cx-product-tracker.csv"' } });
}
