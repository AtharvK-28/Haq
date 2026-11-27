import { mutateDB } from '@/lib/store/db';
import { bad } from '@/lib/store/queries';
import type { Entry } from '@/lib/types';
import { isUnlocked, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';

export const dynamic = 'force-dynamic';

/** Keep an unconfirmed entry so it can be read out at the next session. */
export async function POST(req: Request) {
  const draft = (await req.json().catch(() => null)) as Entry | null;
  if (!draft?.id || !draft.workerId) return bad('draft with id and workerId required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const ok = await mutateDB((db) => {
    const worker = db.workers.find((w) => w.id === draft.workerId);
    if (!worker || !isUnlocked(worker, token)) return false;
    const d: Entry = { ...draft, confirmed: false };
    db.drafts = [...db.drafts.filter((x) => x.id !== d.id), d];
    return true;
  });
  return ok ? Response.json({ ok: true }) : bad('unknown worker or locked', 403);
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return bad('id required');
  await mutateDB((db) => {
    db.drafts = db.drafts.filter((x) => x.id !== id);
  });
  return Response.json({ ok: true });
}
