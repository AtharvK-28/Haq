// What happened to a complaint after the letter: handed in, hearing dates, closed. Pure.

import type { ComplaintOffice, Entry } from './types';
import { activeEntries, daysBetween } from './money';

export interface ComplaintCase {
  contractorId: string;
  filedOn?: string;
  office?: ComplaintOffice;
  /** The latest hearing date said. */
  hearing?: string;
  closedOn?: string;
  /** When this case was last spoken about (filed, a hearing date, closed). */
  updatedOn: string;
}

/** One case per contractor, from the sealed complaint notes in the order they were said. */
export function complaintCases(entries: Entry[]): ComplaintCase[] {
  const cases = new Map<string, ComplaintCase>();
  const notes = activeEntries(entries)
    .filter((e) => e.kind === 'complaint')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const e of notes) {
    const said = e.createdAt.slice(0, 10);
    let c = cases.get(e.contractorId);
    // Filing again after a case was closed starts a new one.
    if (!c || (c.closedOn && (e.stage ?? 'filed') === 'filed')) c = { contractorId: e.contractorId, updatedOn: said };
    if ((e.stage ?? 'filed') === 'filed') {
      c.filedOn ??= e.date;
      c.office ??= e.office;
    }
    if (e.stage === 'closed') c.closedOn = e.date;
    else if (e.dueDate) c.hearing = e.dueDate;
    c.updatedOn = said > c.updatedOn ? said : c.updatedOn;
    cases.set(e.contractorId, c);
  }
  return [...cases.values()];
}

export function openCases(entries: Entry[]): ComplaintCase[] {
  return complaintCases(entries).filter((c) => !c.closedOn);
}

/** Money from the contractor since a date (payments, and money handed over on a work day). */
export function paidSince(entries: Entry[], contractorId: string, from: string): number {
  return activeEntries(entries)
    .filter((e) => e.contractorId === contractorId && e.date >= from && (e.kind === 'payment' || e.kind === 'work'))
    .reduce((s, e) => s + e.paid, 0);
}

export type HearingWhen = 'today' | 'tomorrow' | 'passed';

/**
 * A hearing worth mentioning at the start of a call: today, tomorrow, or in the last three days
 * with nothing said since (so the worker can give the next date).
 */
export function hearingNudge(entries: Entry[], today: string): { contractorId: string; date: string; when: HearingWhen } | undefined {
  for (const c of openCases(entries)) {
    if (!c.hearing) continue;
    const d = daysBetween(c.hearing, today);
    if (d === 0) return { contractorId: c.contractorId, date: c.hearing, when: 'today' };
    if (d === -1) return { contractorId: c.contractorId, date: c.hearing, when: 'tomorrow' };
    if (d >= 1 && d <= 3 && c.updatedOn <= c.hearing) return { contractorId: c.contractorId, date: c.hearing, when: 'passed' };
  }
  return undefined;
}
