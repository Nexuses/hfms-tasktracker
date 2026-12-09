import { db, authorized, deny } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!authorized(req)) return deny();
  const task = new URL(req.url).searchParams.get('task');
  const d = await db();
  const rows = task ? await d.all('SELECT * FROM activity WHERE task_id = ? ORDER BY id DESC LIMIT 100', [Number(task)])
    : await d.all('SELECT * FROM activity ORDER BY id DESC LIMIT 300');
  return Response.json(rows.map(r => ({ ...r, id: Number(r.id), task_id: r.task_id == null ? null : Number(r.task_id) })));
}
