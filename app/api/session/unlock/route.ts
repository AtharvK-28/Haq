import { readDB } from '@/lib/store/db';
import { bad, sessionFor, workerByPhone } from '@/lib/store/queries';
import { checkPin, issueToken, unlockCookie, validPin } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

/** Spoken PIN → unlock this browser for 30 minutes and return the worker's data. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; pin?: unknown } | null;
  if (!body?.phone || !validPin(body.pin)) return bad('phone and a 4-digit pin are required');
  const db = await readDB();
  const worker = workerByPhone(db, body.phone);
  if (!worker?.pinHash) return bad('no PIN set for this number', 404);

  const result = checkPin(worker, body.pin);
  if (result !== 'ok') return Response.json({ ok: false, lockedOut: result === 'locked' }, { status: 401 });

  const token = issueToken(worker.id);
  return Response.json({ ok: true, ...sessionFor(db, body.phone, token) }, { headers: { 'Set-Cookie': unlockCookie(token) } });
}
