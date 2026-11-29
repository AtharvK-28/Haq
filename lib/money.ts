// ₹ formatting (Indian grouping) and balance arithmetic. Pure.

import type { Contractor, Entry } from './types';

const INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 135000 → "₹1,35,000" */
export function formatINR(n: number): string {
  return `${n < 0 ? '−' : ''}₹${INR.format(Math.abs(Math.round(n)))}`;
}

/** 135000 → "1,35,000" */
export function formatNum(n: number): string {
  return INR.format(Math.round(n));
}

/** Ids cancelled by a confirmed 'void' entry (undo is append-only). */
export function voidedIds(entries: Entry[]): Set<string> {
  const ids = new Set<string>();
  for (const e of entries) if (e.confirmed && e.kind === 'void' && e.voids) ids.add(e.voids);
  return ids;
}

/** Confirmed work/payment entries that have not been undone. These are what count. */
export function activeEntries(entries: Entry[]): Entry[] {
  const voided = voidedIds(entries);
  return entries.filter((e) => e.confirmed && e.kind !== 'void' && !voided.has(e.id));
}

/** A day of work (the end of a theka is money owed, not a day). */
export function isWorkDay(e: Entry): boolean {
  return e.kind === 'work' && !e.thekaDone;
}

/** Thekas (lump-sum agreements) agreed, not undone and not finished. */
export function openThekaIds(live: Entry[]): Set<string> {
  const open = new Set(live.filter((e) => e.kind === 'agreement' && e.lump).map((e) => e.id));
  for (const e of live) if (e.thekaDone && e.theka) open.delete(e.theka);
  return open;
}

/**
 * What counts towards the running account. Money received for a theka belongs to that job: until it
 * is finished it is held apart, so it neither pays off day wages nor looks like a debt. Only what
 * goes beyond the job's whole price counts at once (as money received early).
 */
export function counted(entries: Entry[]): Entry[] {
  const live = activeEntries(entries);
  const open = openThekaIds(live);
  if (!open.size) return live;
  const room = new Map(live.filter((e) => open.has(e.id)).map((e) => [e.id, e.lump ?? 0]));
  return live.map((e) => {
    if (!e.theka || !open.has(e.theka) || !e.paid) return e;
    const left = room.get(e.theka) ?? 0;
    const held = Math.min(left, e.paid);
    room.set(e.theka, left - held);
    return held ? { ...e, paid: e.paid - held } : e;
  });
}

/** Entries whose money is held for a running theka (shown, but not taken off what is owed). */
export function heldIds(entries: Entry[]): Set<string> {
  const now = new Map(counted(entries).map((e) => [e.id, e.paid]));
  return new Set(activeEntries(entries).filter((e) => e.paid !== now.get(e.id)).map((e) => e.id));
}

export interface ContractorBalance {
  id: string;
  name: string;
  site?: string;
  balance: number;
  days: number;
  agreed: number;
  paid: number;
}

export function balanceFor(entries: Entry[], contractorId: string): { balance: number; days: number; agreed: number; paid: number } {
  let agreed = 0;
  let paid = 0;
  let days = 0;
  for (const e of counted(entries)) {
    if (e.contractorId !== contractorId) continue;
    agreed += e.agreed;
    paid += e.paid;
    if (e.kind === 'work' && e.agreed > e.paid) days++;
  }
  return { balance: agreed - paid, days, agreed, paid };
}

export function balances(entries: Entry[], contractors: Contractor[]): { total: number; byContractor: ContractorBalance[] } {
  const byContractor = contractors.map((c) => ({ id: c.id, name: c.name, site: c.defaultSite, ...balanceFor(entries, c.id) }));
  // What is owed, as the voice says it: an advance from one contractor doesn't reduce another's debt.
  return { total: byContractor.reduce((s, b) => s + Math.max(0, b.balance), 0), byContractor };
}

export interface PeriodSummary {
  /** Distinct dates with work. */
  days: number;
  earned: number;
  received: number;
  /** Balance owed now (all time), for the same contractor filter. */
  owed: number;
}

/** Work and money between two dates (inclusive), optionally for one contractor. */
export function summarize(entries: Entry[], from: string, to: string, contractorId?: string): PeriodSummary {
  const all = activeEntries(entries).filter((e) => !contractorId || e.contractorId === contractorId);
  const inRange = all.filter((e) => e.date >= from && e.date <= to);
  const workDates = new Set(inRange.filter(isWorkDay).map((e) => e.date));
  return {
    days: workDates.size,
    earned: inRange.reduce((s, e) => s + e.agreed, 0),
    received: inRange.reduce((s, e) => s + e.paid, 0),
    owed: counted(entries).filter((e) => !contractorId || e.contractorId === contractorId).reduce((s, e) => s + e.agreed - e.paid, 0),
  };
}

/** Whole days from one YYYY-MM-DD to another. */
export function daysBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

/**
 * Date of the oldest work day that is still not fully paid, for one contractor.
 * Money received pays off the oldest days first (how workers count it).
 */
export function unpaidSince(entries: Entry[], contractorId: string): string | undefined {
  const mine = counted(entries)
    .filter((e) => e.contractorId === contractorId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const debts: Array<{ date: string; left: number }> = [];
  let credit = 0; // paid in advance, applied to future work
  for (const e of mine) {
    if (e.kind === 'work' && e.agreed > 0) debts.push({ date: e.date, left: e.agreed });
    let pay = e.paid + credit;
    credit = 0;
    for (const d of debts) {
      if (pay <= 0) break;
      const take = Math.min(d.left, pay);
      d.left -= take;
      pay -= take;
    }
    credit = pay;
  }
  return debts.find((d) => d.left > 0)?.date;
}

export interface Overdue {
  contractorId: string;
  balance: number;
  /** Days since the oldest unpaid work day. */
  days: number;
}

export const OVERDUE_DAYS = 7;

/** Contractors who have owed money for at least `minDays`, most overdue first. */
export function overdue(entries: Entry[], contractors: Contractor[], today: string, minDays = OVERDUE_DAYS): Overdue[] {
  return contractors
    .flatMap((c) => {
      const balance = balanceFor(entries, c.id).balance;
      const since = unpaidSince(entries, c.id);
      if (balance <= 0 || !since) return [];
      const days = daysBetween(since, today);
      return days >= minDays ? [{ contractorId: c.id, balance, days }] : [];
    })
    .sort((a, b) => b.days - a.days);
}

export function median(xs: number[]): number | undefined {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
