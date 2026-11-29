// The peshgi guard: an advance that never shrinks, or cuts that outgrow it. Pure.
//
// An advance (peshgi, उचल) should be recovered from wages. When a worker keeps working and the
// advance on record does not go down, or the contractor cuts more than the advance ever was, it is
// a warning sign of debt bondage. It is not proof: under the Bonded Labour System (Abolition) Act,
// 1976, what matters is whether the advance takes away the freedom to leave or pushes wages down.
// So the app only notices and asks; the worker decides what it means.

import type { Entry } from './types';
import { activeEntries, daysBetween } from './money';
import { openThekas } from './theka';

/** Work days after the latest advance before a debt that has not fallen is worth asking about. */
export const STUCK_WORK_DAYS = 10;
/** Ask about the same contractor at most once in this many days. */
export const ASK_AGAIN_DAYS = 30;

export interface PeshgiSignal {
  contractorId: string;
  /** stuck: the advance has not gone down; overcut: more was cut than was ever advanced. */
  kind: 'stuck' | 'overcut';
  /** The latest advance: its date, and what was outstanding right after it. */
  since: string;
  advance: number;
  /** Outstanding now. */
  debt: number;
  /** Work days logged since the latest advance. */
  days: number;
  /** All advances, and all disputed cuts, with this contractor. */
  advanced: number;
  cut: number;
}

export function peshgiSignals(entries: Entry[]): PeshgiSignal[] {
  const live = activeEntries(entries);
  const ids = [...new Set(live.filter((e) => e.kind === 'payment' && e.advance).map((e) => e.contractorId))];
  const out: PeshgiSignal[] = [];
  for (const id of ids) {
    const mine = live.filter((e) => e.contractorId === id).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
    let balance = 0;
    let since = '';
    let advance = 0;
    let days = 0;
    for (const e of mine) {
      if (e.kind === 'work' || e.kind === 'payment') balance += e.agreed - e.paid;
      if (e.kind === 'payment' && e.advance) {
        since = e.date;
        advance = Math.max(0, -balance);
        days = 0;
      } else if (e.kind === 'work' && since) days++;
    }
    const debt = Math.max(0, -balance);
    const advanced = mine.filter((e) => e.kind === 'payment' && e.advance).reduce((s, e) => s + e.paid, 0);
    const cut = mine.filter((e) => e.kind === 'deduction').reduce((s, e) => s + (e.amount ?? 0), 0);
    const base = { contractorId: id, since, advance, debt, days, advanced, cut };
    if (advanced > 0 && cut > advanced) out.push({ ...base, kind: 'overcut' });
    else if (debt > 0 && advance > 0 && days >= STUCK_WORK_DAYS && debt >= advance && debt > openThekas(mine, id).reduce((s, t) => s + (t.lump ?? 0), 0)) out.push({ ...base, kind: 'stuck' });
  }
  return out;
}

/** The signal to ask about at the start of this call, if one is due (not asked in the last 30 days). */
export function peshgiDue(entries: Entry[], asked: Record<string, string> | undefined, today: string): PeshgiSignal | undefined {
  return peshgiSignals(entries).find((s) => {
    const last = asked?.[s.contractorId];
    return !last || daysBetween(last, today) >= ASK_AGAIN_DAYS;
  });
}
