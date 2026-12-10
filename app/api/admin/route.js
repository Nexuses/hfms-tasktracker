import { authorized, deny, reseed, storage } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const u = await authorized(req);
  return u ? Response.json({ ok: true, storage, user: u }) : deny();
}
export async function POST(req) {
  if (!(await authorized(req))) return deny();
  const { action } = await req.json();
  if (action === 'reseed') { await reseed(); return Response.json({ ok: true }); }
  return Response.json({ error: 'Unknown action' }, { status: 400 });
}
