import { mutateDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { answerWitness, requestWitness } from '@/lib/store/actions';

export const dynamic = 'force-dynamic';

/** "Imran bhi wahan tha": ask a co-worker of the same union to confirm one of my days. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; entryId?: string; name?: string; nameDeva?: string } | null;
  if (!body?.phone || !body.entryId || !body.name) return bad('phone, entryId and name are required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const result = await mutateDB((db) => {
    const from = unlockedWorker(db, body.phone ?? '', token);
    return from ? requestWitness(db, from, body.entryId ?? '', body.name ?? '', body.nameDeva) : null;
  });
  return result ? Response.json(result) : bad('locked', 401);
}

/** The co-worker's answer, said on their own call. */
export async function PATCH(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; id?: string; yes?: unknown } | null;
  if (!body?.phone || !body.id || typeof body.yes !== 'boolean') return bad('phone, id and yes are required');
  const yes = body.yes;
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const me = unlockedWorker(db, body.phone ?? '', token);
    return !!me && answerWitness(db, me, body.id ?? '', yes);
  });
  return ok ? Response.json({ ok: true }) : bad('not found or locked', 404);
}
