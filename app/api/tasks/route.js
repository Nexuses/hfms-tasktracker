import { getAll, createTask, authorized, deny, storage, actorOf } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!(await authorized(req))) return deny();
  return Response.json({ ...(await getAll()), storage });
}
export async function POST(req) {
  const u = await authorized(req); if (!u) return deny();
  const body = await req.json();
  if (!body.requirement || !body.project) return Response.json({ error: 'Project and requirement are required' }, { status: 400 });
  return Response.json(await createTask(body, actorOf(req, u)));
}
