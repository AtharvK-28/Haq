import { readDB } from '@/lib/store/db';
import { bad, sessionFor } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const phone = q.get('phone');
  if (!phone) return bad('phone is required');
  const { balances, locked } = sessionFor(await readDB(), phone, readCookie(req, UNLOCK_COOKIE));
  if (locked) return bad('locked: say your PIN first', 401);
  const contractorId = q.get('contractorId');
  if (!contractorId) return Response.json(balances);
  const one = balances.byContractor.filter((b) => b.id === contractorId);
  return Response.json({ total: one.reduce((s, b) => s + b.balance, 0), byContractor: one });
}
