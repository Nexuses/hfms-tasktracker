import { authorized, deny, reseed, storage } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!authorized(req)) return deny();
  return Response.json({ ok: true, storage });
}
export async function POST(req) {
  if (!authorized(req)) return deny();
  const { action } = await req.json();
  if (action === 'reseed') { await reseed(); return Response.json({ ok: true }); }
  return Response.json({ error: 'Unknown action' }, { status: 400 });
}
