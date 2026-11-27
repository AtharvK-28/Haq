import { mutateDB } from '@/lib/store/db';
import { ensureAnchors } from '@/lib/anchor';
import { todayIST } from '@/lib/today';

export const dynamic = 'force-dynamic';

/** The public daily anchors (Merkle roots of every chain head). Public on purpose: they reveal nothing. */
export async function GET() {
  const anchors = await mutateDB((db) => {
    ensureAnchors(db, todayIST(), new Date().toISOString());
    return (db.anchors ?? []).map(({ date, root, count, createdAt, ots }) => ({ date, root, count, createdAt, stamped: !!ots }));
  });
  return Response.json(anchors.sort((a, b) => b.date.localeCompare(a.date)));
}
