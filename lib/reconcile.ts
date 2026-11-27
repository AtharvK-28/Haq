// "Hisaab milao": the contractor's number against the sealed record, day by day. Pure.

import type { Entry } from './types';
import { activeEntries, balanceFor } from './money';
import { unpaidByDay } from './hotspots';

export interface UnpaidDay {
  date: string;
  left: number;
}

export interface Reconciliation {
  /** What the worker's own record says is owed. */
  mine: number;
  /** What the contractor says. */
  theirs: number;
  /** mine − theirs (positive: the contractor says less). */
  diff: number;
  /** Each work day still unpaid, oldest first (payments clear the oldest days first). */
  days: UnpaidDay[];
  /** Days whose unpaid amounts add up exactly to the difference: probably missing from their count. */
  missing?: UnpaidDay[];
}

/** The smallest set of days (up to 4, preferring the most recent) whose amounts add up to `target`. */
function findDays(days: UnpaidDay[], target: number): UnpaidDay[] | undefined {
  const pool = [...days].reverse().slice(0, 14);
  for (let size = 1; size <= 4; size++) {
    const pick = (start: number, left: number, chosen: UnpaidDay[]): UnpaidDay[] | undefined => {
      if (chosen.length === size) return left === 0 ? chosen : undefined;
      for (let i = start; i < pool.length; i++) {
        if (pool[i].left > left) continue;
        const found = pick(i + 1, left - pool[i].left, [...chosen, pool[i]]);
        if (found) return found;
      }
      return undefined;
    };
    const found = pick(0, target, []);
    if (found) return found.sort((a, b) => a.date.localeCompare(b.date));
  }
  return undefined;
}

export function reconcile(entries: Entry[], contractorId: string, theirs: number): Reconciliation {
  const mine = balanceFor(entries, contractorId).balance;
  const left = unpaidByDay(entries.filter((e) => e.contractorId === contractorId));
  const days = activeEntries(entries)
    .filter((e) => e.contractorId === contractorId && e.kind === 'work' && (left.get(e.id) ?? 0) > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, left: left.get(e.id) ?? 0 }));
  const diff = mine - theirs;
  const r: Reconciliation = { mine, theirs, diff, days };
  if (diff > 0) {
    const m = findDays(days, diff);
    if (m) r.missing = m;
  }
  return r;
}
