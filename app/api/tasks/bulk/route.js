import { db, authorized, deny, log, norm, actorOf } from '../../../../lib/db';
import { applyPatch } from '../[id]/route';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  if (!authorized(req)) return deny();
  const { ids = [], patch, action, shiftDays } = await req.json();
  const d = await db();
  const out = [];
  const actor = actorOf(req);
  for (const id of ids) {
    if (action === 'delete') {
      const [cur] = await d.all('SELECT * FROM tasks WHERE id = ?', [Number(id)]);
      if (cur) { await d.all('DELETE FROM tasks WHERE id = ?', [Number(id)]); await log(d, norm(cur), `Deleted (bulk): ${cur.requirement}`, actor); }
    } else if (shiftDays) {
      const [cur] = await d.all('SELECT * FROM tasks WHERE id = ?', [Number(id)]);
      if (!cur) continue;
      const sh = s => { if (!s) return s; const x = new Date(s + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + Number(shiftDays)); return x.toISOString().slice(0, 10); };
      out.push(await applyPatch(d, id, { start: sh(cur.start), due: sh(cur.due) }, actor));
    } else if (patch) {
      out.push(await applyPatch(d, id, { ...patch }, actor));
    }
  }
  return Response.json({ ok: true, tasks: out.filter(Boolean) });
}
