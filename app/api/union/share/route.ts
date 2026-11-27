import { mutateDB } from '@/lib/store/db';
import { bad, workerByPhone } from '@/lib/store/queries';
import { isUnlocked, publicWorker, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

/** The worker's consent: let their union see their records (or stop). Only the worker can change it. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; share?: unknown } | null;
  if (!body?.phone || typeof body.share !== 'boolean') return bad('phone and share (true|false) are required');
  const share = body.share;
  const token = readCookie(req, UNLOCK_COOKIE);
  const worker = await mutateDB((db) => {
    const w = workerByPhone(db, body.phone ?? '');
    if (!w || !w.unionId || !isUnlocked(w, token)) return null;
    w.shareWithUnion = share;
    return w;
  });
  return worker ? Response.json(publicWorker(worker)) : bad('worker not found, not in a union, or locked', 404);
}
