import { mutateDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { setBuilder } from '@/lib/store/actions';

export const dynamic = 'force-dynamic';

/** The builder whose site it is, for one of the worker's contractors (said and confirmed on a call). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; contractorId?: string; builder?: string; builderDeva?: string } | null;
  if (!body?.phone || !body.contractorId || typeof body.builder !== 'string') return bad('phone, contractorId and builder are required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const w = unlockedWorker(db, body.phone ?? '', token);
    return !!w && setBuilder(db, w, body.contractorId ?? '', body.builder ?? '', typeof body.builderDeva === 'string' ? body.builderDeva : undefined);
  });
  return ok ? Response.json({ ok: true }) : bad('not found, locked, or not a name', 404);
}
