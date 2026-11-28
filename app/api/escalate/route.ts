import { mutateDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { escalate, markPeshgi } from '@/lib/store/actions';
import { todayIST } from '@/lib/today';

export const dynamic = 'force-dynamic';

/**
 * Remember that an escalation step (15 or 30 days) was offered, so it is asked only once;
 * or, with kind "peshgi", that the advance question was asked today.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { phone?: string; contractorId?: string; stage?: unknown; kind?: string } | null;
  if (body?.kind === 'peshgi' && body.phone && body.contractorId) {
    const token = readCookie(req, UNLOCK_COOKIE);
    const done = await mutateDB((db) => {
      const w = unlockedWorker(db, body.phone ?? '', token);
      return !!w && markPeshgi(db, w, body.contractorId ?? '', todayIST());
    });
    return done ? Response.json({ ok: true }) : bad('not found or locked', 404);
  }
  if (!body?.phone || !body.contractorId || (body.stage !== 15 && body.stage !== 30)) return bad('phone, contractorId and stage (15|30) are required');
  const stage = body.stage;
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const w = unlockedWorker(db, body.phone ?? '', token);
    return !!w && escalate(db, w, body.contractorId ?? '', stage);
  });
  return ok ? Response.json({ ok: true }) : bad('not found or locked', 404);
}
