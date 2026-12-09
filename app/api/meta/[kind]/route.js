import { db, authorized, deny, log, actorOf } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
// Generic create/update/delete for the admin lists.
const KINDS = {
  projects: { key: 'id', text: true, cols: ['id', 'name', 'description', 'color', 'sort'] },
  people: { key: 'id', cols: ['name', 'role', 'email'] },
  stages: { key: 'id', cols: ['name', 'color', 'sort', 'done'], rename: 'status' },
  parties: { key: 'id', cols: ['name', 'color', 'description'], rename: 'blocked_by' },
  reminders: { key: 'id', cols: ['title', 'project', 'task_id', 'due', 'note', 'done', 'created_by'] },
};
const NUM = new Set(['sort', 'done', 'task_id']);
const val = (c, v) => NUM.has(c) ? (v === '' || v == null ? (c === 'task_id' ? null : 0) : Math.round(Number(v))) : (v ?? '');
export async function POST(req, { params }) {
  if (!authorized(req)) return deny();
  const { kind } = await params; const K = KINDS[kind];
  if (!K) return Response.json({ error: 'Unknown list' }, { status: 404 });
  const body = await req.json();
  const d = await db();
  const exists = K.text ? (await d.all('SELECT id FROM projects WHERE id = ?', [body.id]))[0] : body.id;
  if (exists) {
    const cols = K.cols.filter(c => c !== 'id' && body[c] !== undefined);
    if (K.rename && body.name !== undefined) {
      const [old] = await d.all(`SELECT name FROM ${kind} WHERE id = ?`, [Number(body.id)]);
      if (old && old.name !== body.name) await d.all(`UPDATE tasks SET ${K.rename} = ? WHERE ${K.rename} = ?`, [body.name, old.name]);
    }
    if (cols.length) await d.all(`UPDATE ${kind} SET ${cols.map(c => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map(c => val(c, body[c])), K.text ? body.id : Number(body.id)]);
  } else {
    if (kind === 'reminders') body.created_by ||= actorOf(req);
    const cols = K.cols.filter(c => body[c] !== undefined && (c !== 'id' || K.text));
    if (!cols.length || (K.text && !body.id)) return Response.json({ error: 'Missing fields' }, { status: 400 });
    await d.all(`INSERT INTO ${kind} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => val(c, body[c])));
    if (kind === 'reminders') await log(d, { id: body.task_id ?? null, code: '', project: body.project || '' }, `Reminder set for ${body.due}: ${body.title}`, actorOf(req));
  }
  return Response.json({ ok: true });
}
export async function DELETE(req, { params }) {
  if (!authorized(req)) return deny();
  const { kind } = await params; const K = KINDS[kind];
  if (!K) return Response.json({ error: 'Unknown list' }, { status: 404 });
  const id = new URL(req.url).searchParams.get('id');
  const d = await db();
  if (kind === 'projects') {
    const [{ n }] = await d.all('SELECT COUNT(*) AS n FROM tasks WHERE project = ?', [id]);
    if (Number(n) > 0) return Response.json({ error: `This project still has ${n} tasks. Move or delete them first.` }, { status: 400 });
  }
  if (kind === 'stages') {
    const [st] = await d.all('SELECT name FROM stages WHERE id = ?', [Number(id)]);
    const [{ n }] = await d.all('SELECT COUNT(*) AS n FROM tasks WHERE status = ?', [st?.name]);
    if (Number(n) > 0) return Response.json({ error: `${n} tasks are in "${st.name}". Move them to another stage first.` }, { status: 400 });
  }
  await d.all(`DELETE FROM ${kind} WHERE id = ?`, [K.text ? id : Number(id)]);
  return Response.json({ ok: true });
}
