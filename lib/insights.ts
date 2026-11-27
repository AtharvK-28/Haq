// What the naka knows together, told to one worker. Pure.
// Built only from workers who chose to share with their union (same union as the asker,
// when the asker has one), never including the asker's own records, and only spoken when
// enough people are behind it that no single co-worker can be picked out.

import type { DB, Entry, Worker } from './types';
import { activeEntries, balanceFor, daysBetween, median, unpaidSince } from './money';
import { nameKey, nameSimilarity } from './parser/fuzzy';
import { dayWage } from './minwage';
import { addDays } from './parser/entities';

/** Fewest co-workers behind a contractor check / a rate before anything is said. */
export const MIN_WORKERS_CHECK = 2;
export const MIN_WORKERS_RATE = 3;
export const RATE_WINDOW_DAYS = 7;
const SAME = 0.85;

function pool(db: DB, asker: Worker): Worker[] {
  return db.workers.filter((w) => w.id !== asker.id && w.shareWithUnion && (!asker.unionId || w.unionId === asker.unionId));
}

function sameName(a: string, b: string): boolean {
  return nameKey(a) === nameKey(b) || nameSimilarity(a, b) >= SAME;
}

export interface ContractorReport {
  name: string;
  /** Co-workers with any record of work for this contractor. */
  workers: number;
  /** …of whom are still owed money. */
  owedWorkers: number;
  owed: number;
  /** Days since the oldest unpaid day, across those co-workers. */
  oldestDays: number;
  brokenPromises: number;
  /** Money co-workers say this contractor cut from wages (disputed). */
  cuts: number;
  /** Enough co-workers to say anything. */
  enough: boolean;
}

/** "Mahesh ke saath kaam karun?" */
export function contractorReport(db: DB, asker: Worker, name: string, today: string): ContractorReport {
  const r: ContractorReport = { name, workers: 0, owedWorkers: 0, owed: 0, oldestDays: 0, brokenPromises: 0, cuts: 0, enough: false };
  for (const w of pool(db, asker)) {
    const chain = db.entries.filter((e) => e.workerId === w.id);
    const theirs = db.contractors.filter((c) => c.workerId === w.id && sameName(c.name, name));
    let worked = false;
    let owedHere = 0;
    for (const c of theirs) {
      const rows = activeEntries(chain).filter((e) => e.contractorId === c.id);
      if (!rows.some((e) => e.kind === 'work')) continue;
      worked = true;
      r.name = c.name;
      const b = balanceFor(chain, c.id).balance;
      if (b > 0) {
        owedHere += b;
        const since = unpaidSince(chain, c.id);
        if (since) r.oldestDays = Math.max(r.oldestDays, daysBetween(since, today));
      }
      r.brokenPromises += rows.filter((e) => e.kind === 'broken').length;
      r.cuts += rows.filter((e) => e.kind === 'deduction').reduce((s, e) => s + (e.amount ?? 0), 0);
    }
    if (!worked) continue;
    r.workers++;
    if (owedHere > 0) {
      r.owedWorkers++;
      r.owed += owedHere;
    }
  }
  r.enough = r.workers >= MIN_WORKERS_CHECK;
  return r;
}

export interface RateReport {
  site?: string;
  /** Co-workers paid for a full day there in the last week. */
  workers: number;
  min: number;
  max: number;
  typical: number;
  enough: boolean;
  /** The asker's own most recent full-day wage (at that site, if one was named). */
  yours?: number;
}

function siteOf(db: DB, e: Entry): string | undefined {
  return e.site ?? db.contractors.find((c) => c.id === e.contractorId)?.defaultSite;
}

/** "Borivali naka pe aaj kya rate chal raha hai?" */
export function rateReport(db: DB, asker: Worker, site: string | undefined, today: string): RateReport {
  const from = addDays(today, -(RATE_WINDOW_DAYS - 1));
  const atSite = (e: Entry) => {
    if (!site) return true;
    const s = siteOf(db, e);
    return !!s && sameName(s, site);
  };
  const perWorker: number[] = [];
  for (const w of pool(db, asker)) {
    const wages = activeEntries(db.entries.filter((e) => e.workerId === w.id))
      .filter((e) => e.date >= from && e.date <= today && atSite(e))
      .map(dayWage)
      .filter((x): x is number => x !== undefined);
    const m = median(wages);
    if (m !== undefined) perWorker.push(m);
  }
  const mine = activeEntries(db.entries.filter((e) => e.workerId === asker.id))
    .filter((e) => dayWage(e) !== undefined && atSite(e))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
  const r: RateReport = {
    site,
    workers: perWorker.length,
    min: perWorker.length ? Math.min(...perWorker) : 0,
    max: perWorker.length ? Math.max(...perWorker) : 0,
    typical: Math.round(median(perWorker) ?? 0),
    enough: perWorker.length >= MIN_WORKERS_RATE,
  };
  const yours = mine ? dayWage(mine) : undefined;
  if (yours !== undefined) r.yours = yours;
  return r;
}
