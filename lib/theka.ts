// Lump-sum work ("theka", Marathi "उक्तं"): one price for the whole job. Pure.
//
// - Agreeing it moves no money: an 'agreement' entry with `lump`, the total.
// - A day worked on it is a work entry with `theka` (the agreement's id) and no wage of its own. It
//   counts as a day of work, for the welfare board's 90 days too.
// - Money before the end is money received early, on the contractor's one running account. It first
//   covers day wages that contractor already owes; only what is left counts towards the theka.
// - "Theka poora ho gaya" is a work entry with `thekaDone`, whose `agreed` is the total: only then is
//   it owed. It is not a day of work by itself.

import type { Entry } from './types';
import { activeEntries, balanceFor } from './money';

const byAge = (a: Entry, b: Entry) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

/** Thekas agreed and not finished (nor undone), oldest first. */
export function openThekas(entries: Entry[], contractorId?: string): Entry[] {
  const live = activeEntries(entries);
  const done = new Set(live.filter((e) => e.thekaDone && e.theka).map((e) => e.theka));
  return live.filter((e) => e.kind === 'agreement' && !!e.lump && !done.has(e.id) && (!contractorId || e.contractorId === contractorId)).sort(byAge);
}

/** The theka a day with this contractor belongs to: the latest one agreed on or before that day. */
export function openTheka(entries: Entry[], contractorId: string | undefined, date?: string): Entry | undefined {
  if (!contractorId) return undefined;
  return openThekas(entries, contractorId).filter((e) => !date || e.date <= date).at(-1);
}

export interface ThekaProgress {
  total: number;
  /** Received towards it so far (after any day wages this contractor owed). */
  got: number;
  left: number;
  /** Days worked on it. */
  days: number;
}

export function thekaProgress(entries: Entry[], theka: Entry): ThekaProgress {
  const total = theka.lump ?? 0;
  const got = Math.max(0, -balanceFor(entries, theka.contractorId).balance);
  const days = new Set(activeEntries(entries).filter((e) => e.kind === 'work' && e.theka === theka.id && !e.thekaDone).map((e) => e.date)).size;
  return { total, got, left: total - got, days };
}
