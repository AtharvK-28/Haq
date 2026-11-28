// The gullak: a savings goal ("Diwali tak 5000 bachane hain") and money put aside. Pure.
// Private to the worker: savings carry no contractor, so they never reach a record, letter or union view.

import type { Entry } from './types';
import { activeEntries, daysBetween } from './money';

export interface Goal {
  amount: number;
  /** The day to reach it by, if said. */
  dueDate?: string;
  /** A festival id ("diwali"), if the goal is for one. */
  label?: string;
  setOn: string;
}

/** The latest goal said (a new goal replaces the old one). */
export function activeGoal(entries: Entry[]): Goal | undefined {
  const g = activeEntries(entries)
    .filter((e) => e.kind === 'goal' && (e.amount ?? 0) > 0)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1);
  if (!g || g.amount === undefined) return undefined;
  return { amount: g.amount, setOn: g.date, ...(g.dueDate ? { dueDate: g.dueDate } : {}), ...(g.label ? { label: g.label } : {}) };
}

/** What is in the gullak now: everything put in, less everything taken out. */
export function savedTotal(entries: Entry[]): number {
  return activeEntries(entries)
    .filter((e) => e.kind === 'saving')
    .reduce((s, e) => s + (e.withdraw ? -1 : 1) * (e.amount ?? 0), 0);
}

export function savedOn(entries: Entry[], date: string): boolean {
  return activeEntries(entries).some((e) => e.kind === 'saving' && !e.withdraw && e.date === date);
}

export interface GoalProgress {
  goal: Goal;
  saved: number;
  left: number;
  /** Days until the goal's date (undefined without one, 0 on the day). */
  daysLeft?: number;
  /** About how much a day to reach it in time, rounded up to ₹10. */
  perDay?: number;
  reached: boolean;
}

export function goalProgress(entries: Entry[], today: string): GoalProgress | undefined {
  const goal = activeGoal(entries);
  if (!goal) return undefined;
  const saved = Math.max(0, savedTotal(entries));
  const left = Math.max(0, goal.amount - saved);
  const daysLeft = goal.dueDate && goal.dueDate >= today ? daysBetween(today, goal.dueDate) : undefined;
  const perDay = daysLeft && left > 0 ? Math.ceil(left / daysLeft / 10) * 10 : undefined;
  return { goal, saved, left, reached: left === 0, ...(daysLeft !== undefined ? { daysLeft } : {}), ...(perDay ? { perDay } : {}) };
}
