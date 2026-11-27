import { mutateDB, readDB } from '@/lib/store/db';
import { bad, workerByPhone } from '@/lib/store/queries';
import { isUnlocked, readCookie, UNLOCK_COOKIE } from '@/lib/store/auth';
import { checkEntry, saveEntry, type Saved } from '@/lib/store/actions';
import type { Contractor, Entry } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const db = await readDB();
  const worker = workerByPhone(db, q.get('phone') ?? '');
  if (!worker) return Response.json([]);
  if (!isUnlocked(worker, readCookie(req, UNLOCK_COOKIE))) return bad('locked: say your PIN first', 401);
  const contractorId = q.get('contractorId');
  return Response.json(db.entries.filter((e) => e.workerId === worker.id && (!contractorId || e.contractorId === contractorId)));
}

/**
 * Save a voice-confirmed entry (and the new contractor it introduces, if any).
 * Entries are append-only: the server seals each one into the worker's hash chain.
 * An undo arrives as kind 'void' pointing at the entry it cancels.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { entry?: Entry; contractor?: Contractor } | null;
  const entry = body?.entry;
  const problem = checkEntry(entry);
  if (problem || !entry) return bad(problem ?? 'entry is required');
  const token = readCookie(req, UNLOCK_COOKIE);
  const result = await mutateDB((db): Saved | string => {
    const worker = db.workers.find((w) => w.id === entry.workerId);
    if (!worker) return 'unknown worker';
    if (!isUnlocked(worker, token)) return 'locked: say your PIN first';
    return saveEntry(db, worker, entry, body?.contractor);
  });
  if (typeof result === 'string') return bad(result, result.startsWith('unknown') ? 404 : result.startsWith('locked') ? 401 : 409);
  return Response.json(result, { status: 201 });
}
