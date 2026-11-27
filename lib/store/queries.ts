// Small helpers shared by API routes and server pages.

import type { CallAsk, DB, Payday, Union, Worker } from '../types';
import { crewAsks } from '../crew';
import { paydaysFor } from '../payday';
import { balances } from '../money';
import { isUnlocked, publicWorker } from './auth';
import { witnessAsks } from '../witness';
import { collectiveAsks } from '../union';
import { minWageFromEnv } from '../minwage';
import { todayIST } from '../today';

export function normalizePhone(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

/** Server-side worker record (includes the PIN hash: never send it to the browser). */
export function workerByPhone(db: DB, phone: string): Worker | undefined {
  const p = normalizePhone(phone);
  return db.workers.find((w) => normalizePhone(w.phone) === p);
}

export interface SessionData {
  worker: Worker | null;
  /** True when the worker has a PIN and this browser hasn't unlocked: no data is included. */
  locked: boolean;
  contractors: DB['contractors'];
  entries: DB['entries'];
  drafts: DB['drafts'];
  balances: ReturnType<typeof balances>;
  union: Union | null;
  /** Questions for the start of the call: co-workers asking for a witness, "sab milke". */
  asks: CallAsk[];
  /** The legal minimum day wage configured on this server. */
  minWage: number;
  /** Contractor id → usual payday, learned from this worker's and consenting co-workers' payments. */
  paydays: Record<string, Payday>;
}

const EMPTY = { contractors: [], entries: [], drafts: [], balances: { total: 0, byContractor: [] }, union: null, asks: [], paydays: {} };

/** Everything the app needs for one phone number, respecting the PIN lock. */
export function sessionFor(db: DB, phone: string, unlockToken?: string): SessionData {
  const raw = workerByPhone(db, phone);
  const minWage = minWageFromEnv(process.env).daily;
  if (!raw) return { worker: null, locked: false, ...EMPTY, minWage };
  const worker = publicWorker(raw);
  if (!isUnlocked(raw, unlockToken)) return { worker, locked: true, ...EMPTY, minWage };
  const contractors = db.contractors.filter((c) => c.workerId === raw.id);
  const entries = db.entries
    .filter((e) => e.workerId === raw.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const drafts = db.drafts.filter((d) => d.workerId === raw.id);
  const union = db.unions?.find((u) => u.id === raw.unionId) ?? null;
  const asks = [...crewAsks(db, raw.id), ...witnessAsks(db, raw.id), ...collectiveAsks(db, raw, todayIST())];
  return { worker, locked: false, contractors, entries, drafts, balances: balances(entries, contractors), union, asks, minWage, paydays: paydaysFor(db, raw) };
}

/** The worker for a request, only if this browser has unlocked them (PIN). */
export function unlockedWorker(db: DB, phone: string, token: string | undefined): Worker | undefined {
  const w = workerByPhone(db, phone);
  return w && isUnlocked(w, token) ? w : undefined;
}

/** Entries of one worker in the order they were saved (the hash-chain order). */
export function chainOf(db: DB, workerId: string): DB['entries'] {
  return db.entries.filter((e) => e.workerId === workerId);
}

export function bad(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}
