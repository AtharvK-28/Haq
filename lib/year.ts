// "Mera saal": a worker's year in numbers, for someone nobody ever counted. Pure.

import type { Contractor, Entry } from './types';
import { activeEntries, balances } from './money';
import { addDays } from './parser/entities';
import { dayWage } from './minwage';
import { unpaidByDay } from './hotspots';

/** The brick wall: each day worked in the last 12 months, with what is still unpaid for it. */
export function wallBricks(entries: Entry[], today: string): Array<{ date: string; unpaid: number }> {
  const left = unpaidByDay(entries);
  const from = addDays(today, -364);
  const days = new Map<string, number>();
  for (const e of activeEntries(entries)) {
    if (e.kind !== 'work' || e.date < from || e.date > today) continue;
    days.set(e.date, (days.get(e.date) ?? 0) + (left.get(e.id) ?? 0));
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, unpaid]) => ({ date, unpaid }));
}

export interface YearReview {
  from: string;
  to: string;
  days: number;
  earned: number;
  received: number;
  /** Still owed today, across all contractors. */
  owed: number;
  top?: { name: string; days: number };
  contractors: number;
  sites: number;
  busiest?: { month: string; days: number };
  /** Longest run of consecutive days worked. */
  streak: number;
  bankBacked: number;
  brokenPromises: number;
  belowMinDays: number;
}

export function yearReview(entries: Entry[], contractors: Contractor[], today: string, minDaily?: number): YearReview {
  const from = addDays(today, -364);
  const live = activeEntries(entries).filter((e) => e.date >= from && e.date <= today);
  const work = live.filter((e) => e.kind === 'work');
  const dates = [...new Set(work.map((e) => e.date))].sort();
  const byBoss = new Map<string, Set<string>>();
  const byMonth = new Map<string, Set<string>>();
  for (const e of work) {
    byBoss.set(e.contractorId, (byBoss.get(e.contractorId) ?? new Set()).add(e.date));
    byMonth.set(e.date.slice(0, 7), (byMonth.get(e.date.slice(0, 7)) ?? new Set()).add(e.date));
  }
  const topId = [...byBoss.entries()].sort((a, b) => b[1].size - a[1].size)[0];
  const busiest = [...byMonth.entries()].sort((a, b) => b[1].size - a[1].size || b[0].localeCompare(a[0]))[0];
  let streak = 0;
  let run = 0;
  dates.forEach((d, i) => {
    run = i > 0 && addDays(dates[i - 1], 1) === d ? run + 1 : 1;
    streak = Math.max(streak, run);
  });
  const sites = new Set(work.map((e) => e.site ?? contractors.find((c) => c.id === e.contractorId)?.defaultSite).filter(Boolean));
  const r: YearReview = {
    from,
    to: today,
    days: dates.length,
    earned: work.reduce((s, e) => s + e.agreed, 0),
    received: live.reduce((s, e) => s + (e.kind === 'work' || e.kind === 'payment' ? e.paid : 0), 0),
    owed: Math.max(0, balances(entries, contractors).byContractor.reduce((s, b) => s + Math.max(0, b.balance), 0)),
    contractors: byBoss.size,
    sites: sites.size,
    streak,
    bankBacked: live.filter((e) => e.kind === 'payment' && e.bank).length,
    brokenPromises: live.filter((e) => e.kind === 'broken').length,
    belowMinDays: minDaily ? work.filter((e) => (dayWage(e) ?? Infinity) < minDaily).length : 0,
  };
  const c = topId ? contractors.find((x) => x.id === topId[0]) : undefined;
  if (c && topId) r.top = { name: c.name, days: topId[1].size };
  if (busiest) r.busiest = { month: busiest[0], days: busiest[1].size };
  return r;
}
