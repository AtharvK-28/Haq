// Learning when each contractor pays. Pure.
// "Ramesh usually pays on Saturdays": from the weekdays of payments recorded by the worker and
// by co-workers who share with the same union (matched by contractor name). Only a clear habit
// counts: at least MIN_PAYMENTS payments, most of them on one weekday.

import type { Contractor, DB, Payday, Worker } from './types';
import { activeEntries } from './money';
import { nameKey, nameSimilarity } from './parser/fuzzy';
import { addDays } from './parser/entities';

export const MIN_PAYMENTS = 4;
export const MIN_SHARE = 0.6;

function weekday(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** The usual payday from a list of payment dates, if there is a clear one. */
export function usualPayday(dates: string[]): Payday | undefined {
  if (dates.length < MIN_PAYMENTS) return undefined;
  const counts = new Array<number>(7).fill(0);
  for (const d of dates) counts[weekday(d)]++;
  const best = counts.indexOf(Math.max(...counts));
  return counts[best] / dates.length >= MIN_SHARE ? { weekday: best, times: counts[best], of: dates.length } : undefined;
}

/** contractor id (the worker's own) → usual payday, learned across the worker and consenting co-workers. */
export function paydaysFor(db: DB, worker: Worker): Record<string, Payday> {
  const pool = new Set(
    db.workers.filter((w) => w.id === worker.id || (w.shareWithUnion && worker.unionId && w.unionId === worker.unionId)).map((w) => w.id),
  );
  const payments = activeEntries(db.entries).filter((e) => e.kind === 'payment' && !e.advance && e.paid > 0 && pool.has(e.workerId));
  const byId = new Map(db.contractors.map((c) => [c.id, c]));
  const out: Record<string, Payday> = {};
  for (const mine of db.contractors.filter((c) => c.workerId === worker.id)) {
    const same = (c: Contractor | undefined) => !!c && (nameKey(c.name) === nameKey(mine.name) || nameSimilarity(c.name, mine.name) >= 0.85);
    const p = usualPayday(payments.filter((e) => same(byId.get(e.contractorId))).map((e) => e.date));
    if (p) out[mine.id] = p;
  }
  return out;
}

/** Today or tomorrow is this contractor's usual payday: 0 = today, 1 = tomorrow. */
export function paydaySoon(p: Payday, today: string): 0 | 1 | undefined {
  if (weekday(today) === p.weekday) return 0;
  if (weekday(addDays(today, 1)) === p.weekday) return 1;
  return undefined;
}
