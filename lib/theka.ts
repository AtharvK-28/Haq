// Lump-sum work ("theka", Marathi "उक्तं"): one price for the whole job. Pure.
//
// - Agreeing it moves no money: an 'agreement' entry with `lump`, the total.
// - A day worked on it is a work entry with `theka` (the agreement's id) and no wage of its own. It
//   counts as a day of work, for the welfare board's 90 days too.
// - Money said for the theka ("5000 advance mila" with it, "theke ke 3000 diye", on a day of it) is
//   tied to it, and held apart from day wages until the job is finished (lib/money `counted`).
// - "Theka poora ho gaya" is a work entry with `thekaDone`, whose `agreed` is the total: only then is
//   it owed. It is not a day of work by itself.

import type { Entry } from './types';
import { activeEntries, openThekaIds } from './money';

const byAge = (a: Entry, b: Entry) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);

/** Thekas agreed and not finished (nor undone), oldest first. */
export function openThekas(entries: Entry[], contractorId?: string): Entry[] {
  const live = activeEntries(entries);
  const open = openThekaIds(live);
  return live.filter((e) => open.has(e.id) && (!contractorId || e.contractorId === contractorId)).sort(byAge);
}

/** The theka a day with this contractor belongs to: the latest one agreed on or before that day. */
export function openTheka(entries: Entry[], contractorId: string | undefined, date?: string): Entry | undefined {
  if (!contractorId) return undefined;
  return openThekas(entries, contractorId).filter((e) => !date || e.date <= date).at(-1);
}

export interface ThekaProgress {
  total: number;
  /** Received for it so far. */
  got: number;
  left: number;
  /** Days worked on it. */
  days: number;
}

export function thekaProgress(entries: Entry[], theka: Entry): ThekaProgress {
  const total = theka.lump ?? 0;
  const got = activeEntries(entries).filter((e) => e.theka === theka.id).reduce((s, e) => s + e.paid, 0);
  const days = new Set(activeEntries(entries).filter((e) => e.kind === 'work' && e.theka === theka.id && !e.thekaDone).map((e) => e.date)).size;
  return { total, got, left: total - got, days };
}
