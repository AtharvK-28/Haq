import { mutateDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { pledge } from '@/lib/store/actions';

export const dynamic = 'force-dynamic';

/** "Sab milke": a member's private yes/no to complaining together about one contractor. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; key?: string; yes?: unknown } | null;
  if (!body?.phone || !body.key || typeof body.yes !== 'boolean') return bad('phone, key and yes are required');
  const yes = body.yes;
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const w = unlockedWorker(db, body.phone ?? '', token);
    return !!w && pledge(db, w, body.key ?? '', yes);
  });
  return ok ? Response.json({ ok: true }) : bad('not a sharing union member, or locked', 403);
}
