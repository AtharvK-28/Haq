// The diary as a month calendar: each day worked-and-paid, worked-but-unpaid, no work, or nothing. Pure.

import type { Entry } from './types';
import { activeEntries, isWorkDay } from './money';
import { unpaidByDay } from './hotspots';

/** theka: worked on a lump-sum job (nothing is due for the day itself). */
export type DayState = 'paid' | 'unpaid' | 'theka' | 'nowork' | 'none';

export interface CalDay {
  date: string;
  state: DayState;
  /** Still unpaid for that day's work (₹). */
  owed: number;
  /** A promise to pay fell due on this day. */
  due: boolean;
  /** Something else on record: an injury, a cut, a broken promise, an agreement. */
  note: boolean;
  /** Entries dated this day, then promises due on it. */
  ids: string[];
}

export interface CalMonth {
  month: string; // YYYY-MM
  /** Empty cells before the 1st, weeks starting on Sunday. */
  lead: number;
  days: CalDay[];
  worked: number;
  unpaidDays: number;
  owed: number;
}

const NOTE_KINDS = new Set<Entry['kind']>(['incident', 'deduction', 'broken', 'agreement', 'complaint']);
const DUE_KINDS = new Set<Entry['kind']>(['promise', 'complaint']);

function daysIn(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function nextMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function buildMonth(entries: Entry[], month: string): CalMonth {
  const live = activeEntries(entries).filter((e) => e.kind !== 'photo');
  const left = unpaidByDay(live);
  const [y, m] = month.split('-').map(Number);
  const days: CalDay[] = [];
  for (let d = 1; d <= daysIn(month); d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    const on = live.filter((e) => e.date === date);
    const due = live.filter((e) => DUE_KINDS.has(e.kind) && e.dueDate === date && e.date !== date);
    const work = on.filter((e) => e.kind === 'work');
    const owed = work.reduce((s, e) => s + (left.get(e.id) ?? 0), 0);
    const state: DayState = work.length ? (owed > 0 ? 'unpaid' : work.every((e) => e.theka && !e.thekaDone) ? 'theka' : 'paid') : on.some((e) => e.kind === 'nowork') ? 'nowork' : 'none';
    days.push({
      date,
      state,
      owed,
      due: due.length > 0 || on.some((e) => DUE_KINDS.has(e.kind) && e.dueDate === date),
      note: on.some((e) => NOTE_KINDS.has(e.kind)),
      ids: [...on, ...due].map((e) => e.id),
    });
  }
  const dates = new Set(live.filter(isWorkDay).map((e) => e.date));
  const worked = days.filter((d) => dates.has(d.date));
  const unpaid = days.filter((d) => d.state === 'unpaid');
  return {
    month,
    lead: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
    days,
    worked: worked.length,
    unpaidDays: unpaid.length,
    owed: unpaid.reduce((s, d) => s + d.owed, 0),
  };
}

/** Every month from the first entry to this one (at most the last 24). */
export function buildMonths(entries: Entry[], today: string): CalMonth[] {
  const dates = activeEntries(entries).map((e) => e.date).filter((d) => d <= today).sort();
  const last = today.slice(0, 7);
  let month = (dates[0] ?? today).slice(0, 7);
  const months: string[] = [];
  while (month <= last) {
    months.push(month);
    month = nextMonth(month);
  }
  return months.slice(-24).map((mo) => buildMonth(entries, mo));
}
