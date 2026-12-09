import { db, FIELDS, authorized, deny, log, norm, actorOf } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
const LABEL = { blocked_by: 'Blocked by', status: 'Status', due: 'Due date', start: 'Start date', owner: 'Owner', priority: 'Priority', progress: 'Progress', qc: 'QC', section: 'Section' };
export async function applyPatch(d, id, body, actor = '') {
  const [cur0] = await d.all('SELECT * FROM tasks WHERE id = ?', [Number(id)]);
  if (!cur0) return null;
  const cur = norm(cur0);
  if (body.status && body.progress === undefined) {
    const [st] = await d.all('SELECT done FROM stages WHERE name = ?', [body.status]);
    if (st && Number(st.done)) body.progress = 100;
  }
  const keys = Object.keys(body).filter(k => FIELDS.includes(k) && String(body[k] ?? '') !== String(cur[k] ?? ''));
  if (!keys.length) return cur;
  const vals = keys.map(k => k === 'progress' ? Number(body[k] || 0) : (body[k] ?? ''));
  const [row] = await d.all(`UPDATE tasks SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ? RETURNING *`, [...vals, new Date().toISOString(), Number(id)]);
  const changes = keys.map(k => LABEL[k] ? `${LABEL[k]}: ${cur[k] || '(blank)'} → ${body[k] || '(blank)'}` : null).filter(Boolean);
  const other = keys.filter(k => !LABEL[k]);
  await log(d, cur, [...changes, ...(other.length ? [`Edited ${other.join(', ')}`] : [])].join('; '), actor);
  return norm(row);
}
export async function PATCH(req, { params }) {
  if (!authorized(req)) return deny();
  const { id } = await params;
  const d = await db();
  const t = await applyPatch(d, id, await req.json(), actorOf(req));
  return t ? Response.json(t) : Response.json({ error: 'Not found' }, { status: 404 });
}
export async function DELETE(req, { params }) {
  if (!authorized(req)) return deny();
  const { id } = await params;
  const d = await db();
  const [cur] = await d.all('SELECT * FROM tasks WHERE id = ?', [Number(id)]);
  if (!cur) return Response.json({ error: 'Not found' }, { status: 404 });
  await d.all('DELETE FROM tasks WHERE id = ?', [Number(id)]);
  await log(d, norm(cur), `Deleted: ${cur.requirement}`, actorOf(req));
  return Response.json({ ok: true });
}
