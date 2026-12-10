import { login } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) return Response.json({ error: 'Enter your email and password' }, { status: 400 });
  try {
    const s = await login(email, password);
    return s ? Response.json(s) : Response.json({ error: 'That email or password is not right.' }, { status: 401 });
  } catch (e) { return Response.json({ error: `Could not reach the database: ${e.message}` }, { status: 500 }); }
}
