import { patchTask, deleteTask, authorized, deny, actorOf } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
export async function PATCH(req, { params }) {
  const u = await authorized(req); if (!u) return deny();
  const { id } = await params;
  const t = await patchTask(id, await req.json(), actorOf(req, u));
  return t ? Response.json(t) : Response.json({ error: 'Not found' }, { status: 404 });
}
export async function DELETE(req, { params }) {
  const u = await authorized(req); if (!u) return deny();
  const { id } = await params;
  return (await deleteTask(id, actorOf(req, u))) ? Response.json({ ok: true }) : Response.json({ error: 'Not found' }, { status: 404 });
}
