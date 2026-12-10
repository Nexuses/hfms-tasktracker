import { saveMeta, deleteMeta, authorized, deny, actorOf, fail } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
// Generic create/update/delete for the admin lists.
export async function POST(req, { params }) {
  const u = await authorized(req); if (!u) return deny();
  const { kind } = await params;
  try { await saveMeta(kind, await req.json(), actorOf(req, u)); return Response.json({ ok: true }); } catch (e) { return fail(e); }
}
export async function DELETE(req, { params }) {
  if (!(await authorized(req))) return deny();
  const { kind } = await params;
  try { await deleteMeta(kind, new URL(req.url).searchParams.get('id')); return Response.json({ ok: true }); } catch (e) { return fail(e); }
}
