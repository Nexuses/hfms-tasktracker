import { db, FIELDS, authorized, deny, log, norm, storage, actorOf } from '../../../lib/db';
export const dynamic = 'force-dynamic';
const num = r => ({ ...r, id: Number(r.id), ...(r.sort != null ? { sort: Number(r.sort) } : {}), ...(r.done != null ? { done: Number(r.done) } : {}), ...(r.task_id !== undefined ? { task_id: r.task_id == null ? null : Number(r.task_id) } : {}) });
export async function GET(req) {
  if (!authorized(req)) return deny();
  const d = await db();
  const [tasks, projects, people, stages, parties, reminders] = await Promise.all([
    d.all('SELECT * FROM tasks ORDER BY project, id'), d.all('SELECT * FROM projects ORDER BY sort, name'), d.all('SELECT * FROM people ORDER BY name'),
    d.all('SELECT * FROM stages ORDER BY sort, id'), d.all('SELECT * FROM parties ORDER BY id'), d.all('SELECT * FROM reminders ORDER BY due, id')]);
  return Response.json({ tasks: tasks.map(norm), projects: projects.map(p => ({ ...p, sort: Number(p.sort) })), people: people.map(num), stages: stages.map(num), parties: parties.map(num), reminders: reminders.map(num), storage });
}
export async function POST(req) {
  if (!authorized(req)) return deny();
  const body = await req.json();
  if (!body.requirement || !body.project) return Response.json({ error: 'Project and requirement are required' }, { status: 400 });
  const d = await db();
  if (!body.code) {
    const prefix = (body.project === 'saas' ? 'SX' : body.project === 'rsm' ? 'RX' : body.project.slice(0, 2).toUpperCase() + 'X');
    const [{ n }] = await d.all('SELECT COUNT(*) AS n FROM tasks WHERE code LIKE ?', [prefix + '-%']);
    body.code = `${prefix}-${String(Number(n) + 1).padStart(2, '0')}`;
  }
  body.status ||= 'To do'; body.source ||= 'Dashboard'; body.progress = Number(body.progress || 0);
  const [row] = await d.all(`INSERT INTO tasks (${FIELDS.join(',')}, updated_at) VALUES (${FIELDS.map(() => '?').join(',')}, ?) RETURNING *`,
    [...FIELDS.map(f => body[f] ?? (f === 'progress' ? 0 : '')), new Date().toISOString()]);
  const t = norm(row);
  await log(d, t, `Created ${t.type || 'task'}: ${t.requirement}`, actorOf(req));
  return Response.json(t);
}
