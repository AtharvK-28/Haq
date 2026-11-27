// A monthly naka report for a union / NGO: what happened to members' wages in one month.
// Counts and money only, across members who chose to share; no names. Pure.

import type { DB } from './types';
import { activeEntries } from './money';
import { unpaidByDay } from './hotspots';
import { dayWage } from './minwage';
import { nameKey } from './parser/fuzzy';

export interface ContractorLine {
  name: string;
  workers: number;
  workDays: number;
  earned: number;
  /** Of the wages earned this month, what is still unpaid today. */
  heldBack: number;
  broken: number;
  cuts: number;
  belowMinDays: number;
}

export interface SiteLine {
  site: string;
  workers: number;
  heldBack: number;
}

export interface MonthReport {
  month: string;
  from: string;
  to: string;
  /** Members who share, and how many of them worked this month. */
  members: number;
  active: number;
  workDays: number;
  earned: number;
  received: number;
  heldBack: number;
  /** Payments the worker added from a bank SMS. */
  bankBacked: number;
  belowMin: { days: number; gap: number };
  broken: number;
  cuts: number;
  injuries: number;
  noWorkDays: number;
  contractors: ContractorLine[];
  sites: SiteLine[];
}

/** "2026-11" → ["2026-11-01", "2026-11-30"]. */
export function monthRange(month: string): [string, string] {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [`${month}-01`, `${month}-${String(last).padStart(2, '0')}`];
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function monthlyReport(db: DB, unionId: string, month: string, today: string, minDaily: number): MonthReport {
  const [from, monthEnd] = monthRange(month);
  const to = monthEnd < today ? monthEnd : today;
  const members = db.workers.filter((w) => w.unionId === unionId && w.shareWithUnion);
  const contractors = new Map(db.contractors.map((c) => [c.id, c]));
  const r: MonthReport = {
    month, from, to, members: members.length, active: 0, workDays: 0, earned: 0, received: 0, heldBack: 0, bankBacked: 0,
    belowMin: { days: 0, gap: 0 }, broken: 0, cuts: 0, injuries: 0, noWorkDays: 0, contractors: [], sites: [],
  };
  const byBoss = new Map<string, ContractorLine & { ids: Set<string> }>();
  const bySite = new Map<string, SiteLine & { ids: Set<string> }>();

  for (const w of members) {
    const chain = db.entries.filter((e) => e.workerId === w.id);
    const left = unpaidByDay(chain);
    const days = new Set<string>();
    for (const e of activeEntries(chain)) {
      if (e.date < from || e.date > to) continue;
      const c = contractors.get(e.contractorId);
      const boss = c ? (byBoss.get(nameKey(c.name)) ?? { name: c.name, workers: 0, workDays: 0, earned: 0, heldBack: 0, broken: 0, cuts: 0, belowMinDays: 0, ids: new Set<string>() }) : undefined;
      if (boss && c) byBoss.set(nameKey(c.name), boss);
      switch (e.kind) {
        case 'work': {
          days.add(e.date);
          const held = left.get(e.id) ?? 0;
          r.earned += e.agreed;
          // Money handed over on the day counts as received too.
          r.received += e.paid;
          r.heldBack += held;
          const wage = dayWage(e);
          const below = wage !== undefined && wage < minDaily;
          if (below && wage !== undefined) {
            r.belowMin.days++;
            r.belowMin.gap += minDaily - wage;
          }
          if (boss) {
            boss.ids.add(w.id);
            boss.workDays++;
            boss.earned += e.agreed;
            boss.heldBack += held;
            if (below) boss.belowMinDays++;
          }
          const site = e.site ?? c?.defaultSite ?? '—';
          const sl = bySite.get(nameKey(site)) ?? { site, workers: 0, heldBack: 0, ids: new Set<string>() };
          sl.ids.add(w.id);
          sl.heldBack += held;
          bySite.set(nameKey(site), sl);
          break;
        }
        case 'payment':
          r.received += e.paid;
          if (e.bank) r.bankBacked++;
          break;
        case 'broken':
          r.broken++;
          if (boss) boss.broken++;
          break;
        case 'deduction':
          r.cuts += e.amount ?? 0;
          if (boss) boss.cuts += e.amount ?? 0;
          break;
        case 'incident':
          r.injuries++;
          break;
        case 'nowork':
          r.noWorkDays++;
          break;
        default:
          break;
      }
    }
    r.workDays += days.size;
    if (days.size) r.active++;
  }
  r.contractors = [...byBoss.values()]
    .filter((b) => b.workDays || b.broken || b.cuts)
    .map(({ ids, ...b }) => ({ ...b, workers: ids.size }))
    .sort((a, b) => b.heldBack - a.heldBack || b.broken - a.broken);
  r.sites = [...bySite.values()].map(({ ids, ...s }) => ({ ...s, workers: ids.size })).filter((s) => s.heldBack > 0).sort((a, b) => b.heldBack - a.heldBack);
  return r;
}
