// The legal minimum day wage, and how far below it a worker was paid. Pure.
//
// The figure is configuration, not law we can vouch for: minimum wages are revised twice a
// year (basic + VDA) and differ by state, zone and skill. Set MIN_WAGE_DAILY on the server
// from the current state notification. The default below is Maharashtra, Zone I (cities),
// unskilled, "construction or maintenance of roads or building operations", as listed by
// one aggregator in 2026 (₹22,463 a month ÷ 26 working days). Check it against the gazette.

import type { Entry } from './types';
import { activeEntries } from './money';

export interface MinWage {
  /** ₹ per day. */
  daily: number;
  /** Short label for papers ("Maharashtra · Zone I · unskilled construction"). */
  label: string;
  /** Where the figure comes from. */
  source: string;
}

export const DEFAULT_MIN_WAGE: MinWage = {
  daily: 864,
  label: 'Maharashtra · Zone I · unskilled construction',
  source: 'Aggregator listing, Aug 2026 (₹22,463/month ÷ 26). Verify against the state notification; set MIN_WAGE_DAILY to override.',
};

/** Server side: the configured figure (env override), or the default. */
export function minWageFromEnv(env: Record<string, string | undefined>): MinWage {
  const n = Number(env.MIN_WAGE_DAILY);
  if (Number.isFinite(n) && n > 0) return { ...DEFAULT_MIN_WAGE, daily: Math.round(n), source: 'Set by MIN_WAGE_DAILY on this server.' };
  return DEFAULT_MIN_WAGE;
}

/** A full day's wage, without overtime. Half days are not compared. */
export function dayWage(e: Entry): number | undefined {
  if (e.kind !== 'work' || e.half) return undefined;
  const base = e.agreed - (e.overtime ?? 0);
  return base > 0 ? base : undefined;
}

export interface WageGap {
  /** Full days paid below the minimum. */
  days: number;
  /** Total shortfall in ₹ over those days. */
  gap: number;
}

/** Shortfall against the minimum between two dates (inclusive), optionally for one contractor. */
export function wageGap(entries: Entry[], minDaily: number, from: string, to: string, contractorId?: string): WageGap {
  let days = 0;
  let gap = 0;
  for (const e of activeEntries(entries)) {
    if (e.date < from || e.date > to || (contractorId && e.contractorId !== contractorId)) continue;
    const w = dayWage(e);
    if (w === undefined || w >= minDaily) continue;
    days++;
    gap += minDaily - w;
  }
  return { days, gap };
}
