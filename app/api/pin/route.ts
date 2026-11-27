import { mutateDB } from '@/lib/store/db';
import { bad, workerByPhone } from '@/lib/store/queries';
import { forgetWorker, isUnlocked, issueToken, pinHash, readCookie, UNLOCK_COOKIE, unlockCookie, validPin } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

/** Set or change the voice PIN. Changing an existing PIN needs an unlocked session. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; pin?: unknown } | null;
  if (!body?.phone || !validPin(body.pin)) return bad('phone and a 4-digit pin are required');
  const pin = body.pin;
  const token = readCookie(req, UNLOCK_COOKIE);
  const workerId = await mutateDB((db) => {
    const w = workerByPhone(db, body.phone ?? '');
    if (!w || !isUnlocked(w, token)) return null;
    w.pinHash = pinHash(w.id, pin);
    return w.id;
  });
  if (!workerId) return bad('worker not found or locked', 403);
  forgetWorker(workerId);
  // Keep this browser unlocked after setting the PIN.
  const fresh = issueToken(workerId);
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': unlockCookie(fresh) } });
}

/** Remove the PIN (from Settings), only from an unlocked session. */
export async function DELETE(req: Request) {
  const phone = new URL(req.url).searchParams.get('phone') ?? '';
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const w = workerByPhone(db, phone);
    if (!w || !isUnlocked(w, token)) return false;
    delete w.pinHash;
    return true;
  });
  return ok ? Response.json({ ok: true }) : bad('worker not found or locked', 403);
}
