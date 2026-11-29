// The legal minimum day wage, and how far below it a worker was paid. Pure.
//
// The figure is configuration, not law we can vouch for: minimum wages are revised twice a
// year (basic + VDA) and differ by state, zone and skill. Set MIN_WAGE_DAILY on the server
// from the current state notification. The default below is Maharashtra, Zone I (cities),
// unskilled, "construction or maintenance of roads or building operations", as listed by
// one aggregator in 2026 (₹22,463 a month ÷ 26 working days). Check it against the gazette.

import type { Entry, Skill } from './types';
import { activeEntries, isWorkDay } from './money';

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

export type MinWages = Record<Skill, number>;

/**
 * Per skill, same source and period (Maharashtra, Zone I, road and building construction,
 * July–December 2026, per month ÷ 26): unskilled ₹22,463 → 864, semi-skilled ₹23,543 → 906,
 * skilled ₹25,058 → 964. Aggregator figures that disagree with each other; check the notification.
 */
export const DEFAULT_MIN_WAGES: MinWages = { unskilled: 864, semiskilled: 906, skilled: 964 };
const ENV: Record<Skill, string> = { unskilled: 'MIN_WAGE_DAILY', semiskilled: 'MIN_WAGE_DAILY_SEMISKILLED', skilled: 'MIN_WAGE_DAILY_SKILLED' };
const LABEL: Record<Skill, string> = { unskilled: 'unskilled', semiskilled: 'semi-skilled', skilled: 'skilled' };

/** Server side: the three figures (each overridable in the environment). */
export function minWagesFromEnv(env: Record<string, string | undefined>): MinWages {
  const pick = (k: Skill) => {
    const n = Number(env[ENV[k]]);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : DEFAULT_MIN_WAGES[k];
  };
  return { unskilled: pick('unskilled'), semiskilled: pick('semiskilled'), skilled: pick('skilled') };
}

/** The minimum that applies to a worker of this skill (helper when not known). */
export function minWageFor(env: Record<string, string | undefined>, skill: Skill = 'unskilled'): MinWage {
  const n = Number(env[ENV[skill]]);
  const set = Number.isFinite(n) && n > 0;
  return {
    daily: minWagesFromEnv(env)[skill],
    label: `Maharashtra · Zone I · ${LABEL[skill]} construction`,
    source: set
      ? `Set by ${ENV[skill]} on this server.`
      : `Aggregator listing, July–Dec 2026 (monthly ÷ 26). Verify against the state notification; set ${ENV[skill]} to override.`,
  };
}

/** Server side: the configured figure for a helper (env override), or the default. */
export function minWageFromEnv(env: Record<string, string | undefined>): MinWage {
  const n = Number(env.MIN_WAGE_DAILY);
  if (Number.isFinite(n) && n > 0) return { ...DEFAULT_MIN_WAGE, daily: Math.round(n), source: 'Set by MIN_WAGE_DAILY on this server.' };
  return DEFAULT_MIN_WAGE;
}

/** A full day's wage, without overtime. Half days are not compared. */
export function dayWage(e: Entry): number | undefined {
  if (!isWorkDay(e) || e.half) return undefined;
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
