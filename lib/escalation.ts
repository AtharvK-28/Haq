// Escalation that goes up a step at a time, each step the worker's choice. Pure.
// Day 7: a reminder (see overdue nudges). Day 15: offer the complaint letter.
// Day 30: offer the full claim file for a labour office. Each step is offered once.

import type { Contractor, Entry } from './types';
import { overdue } from './money';

export const ESCALATE_LETTER_DAYS = 15;
export const ESCALATE_CLAIM_DAYS = 30;

export interface Escalation {
  contractorId: string;
  stage: 15 | 30;
  owed: number;
  days: number;
}

/** The most overdue contractor whose next step hasn't been offered yet. */
export function escalationDue(entries: Entry[], contractors: Contractor[], today: string, done: Record<string, number> = {}): Escalation | undefined {
  for (const o of overdue(entries, contractors, today, ESCALATE_LETTER_DAYS)) {
    const stage = o.days >= ESCALATE_CLAIM_DAYS ? 30 : 15;
    if ((done[o.contractorId] ?? 0) >= stage) continue;
    return { contractorId: o.contractorId, stage, owed: o.balance, days: o.days };
  }
  return undefined;
}
