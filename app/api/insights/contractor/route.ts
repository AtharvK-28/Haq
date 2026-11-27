import { readDB } from '@/lib/store/db';
import { bad, unlockedWorker } from '@/lib/store/queries';
import { readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { contractorReport } from '@/lib/insights';
import { todayIST } from '@/lib/today';

export const dynamic = 'force-dynamic';

/**
 * "Mahesh ke saath kaam karun?": counts from co-workers who share with their union.
 * Never names anyone, never includes the asker, and says nothing below MIN_WORKERS_CHECK.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const name = (q.get('name') ?? '').trim().slice(0, 40);
  if (!name) return bad('name is required');
  const db = await readDB();
  const asker = unlockedWorker(db, q.get('phone') ?? '', readCookie(req, UNLOCK_COOKIE));
  if (!asker) return bad('unknown worker or locked', 401);
  const r = contractorReport(db, asker, name, todayIST());
  // Below the threshold only "not enough" goes back, not partial numbers.
  return Response.json(r.enough ? r : { ...r, workers: 0, owedWorkers: 0, owed: 0, oldestDays: 0, brokenPromises: 0, cuts: 0 });
}
