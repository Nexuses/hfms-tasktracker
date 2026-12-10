import { listActivity, authorized, deny } from '../../../lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  if (!(await authorized(req))) return deny();
  return Response.json(await listActivity(new URL(req.url).searchParams.get('task')));
}
