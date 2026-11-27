import { readDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { rateReport } from '@/lib/insights';
import { todayIST } from '@/lib/today';

export const dynamic = 'force-dynamic';

/** "Borivali naka pe aaj kya rate chal raha hai?": the going day wage among co-workers who share. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const db = await readDB();
  const asker = unlockedWorker(db, q.get('phone') ?? '', readCookie(req, UNLOCK_COOKIE));
  if (!asker) return bad('unknown worker or locked', 401);
  const site = (q.get('site') ?? '').trim().slice(0, 40) || undefined;
  const r = rateReport(db, asker, site, todayIST());
  return Response.json(r.enough ? r : { ...r, workers: 0, min: 0, max: 0, typical: 0 });
}
