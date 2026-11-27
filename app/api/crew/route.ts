import { mutateDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { answerCrew, requestCrew } from '@/lib/store/actions';

export const dynamic = 'force-dynamic';

/** A gang leader's day: offer it to each named crew member of the same union, on their own next call. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; entryId?: string; names?: unknown } | null;
  const names = Array.isArray(body?.names) ? body.names.filter((n): n is string => typeof n === 'string').slice(0, 12) : [];
  if (!body?.phone || !body.entryId || !names.length) return bad('phone, entryId and names are required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const result = await mutateDB((db) => {
    const from = unlockedWorker(db, body.phone ?? '', token);
    return from ? requestCrew(db, from, body.entryId ?? '', names) : null;
  });
  return result ? Response.json(result) : bad('locked', 401);
}

/** The crew member's answer, said on their own call (a "haan" then goes through their own read-back). */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; id?: string; yes?: unknown } | null;
  if (!body?.phone || !body.id || typeof body.yes !== 'boolean') return bad('phone, id and yes are required');
  const yes = body.yes;
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const me = unlockedWorker(db, body.phone ?? '', token);
    return !!me && answerCrew(db, me, body.id ?? '', yes);
  });
  return ok ? Response.json({ ok: true }) : bad('not found or locked', 404);
}
