import { bad } from '@/lib/store/queries';
import { readCookie } from '@/lib/store/auth';
import { UNION_COOKIE, unionCookie, unionLogin, unionLogout } from '@/lib/store/union-auth';

export const dynamic = 'force-dynamic';

/** Union office signs in with its access code. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { code?: string } | null;
  const token = unionLogin(body?.code ?? '');
  if (!token) return bad('wrong access code', 401);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': unionCookie(token) } });
}

export function DELETE(req: Request) {
  unionLogout(readCookie(req, UNION_COOKIE));
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': `${UNION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` } });
}
