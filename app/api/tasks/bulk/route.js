import { patchTask, deleteTask, shiftTask, authorized, deny, actorOf } from '../../../../lib/db';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  const u = await authorized(req); if (!u) return deny();
  const { ids = [], patch, action, shiftDays } = await req.json();
  const actor = actorOf(req, u); const out = [];
  for (const id of ids) {
    if (action === 'delete') await deleteTask(id, actor, true);
    else if (shiftDays) out.push(await shiftTask(id, shiftDays, actor));
    else if (patch) out.push(await patchTask(id, { ...patch }, actor));
  }
  return Response.json({ ok: true, tasks: out.filter(Boolean) });
}
