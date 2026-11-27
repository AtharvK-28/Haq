// Voice-PIN lock for shared phones. Server-only.
// The PIN is stored as a hash; unlocking issues a short-lived token in an HttpOnly cookie.
// Tokens and failure counts live in memory: a restart simply asks for the PIN again.

import { randomUUID } from 'node:crypto';
import { sha256 } from '../chain';
import type { Worker } from '../types';

export const UNLOCK_COOKIE = 'mh_unlock';
export const PHONE_COOKIE = 'mh_phone';
export const LANG_COOKIE = 'mh_lang';
const TOKEN_TTL_MS = 30 * 60 * 1000;
const MAX_FAILS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

const g = globalThis as unknown as {
  __mhTokens?: Map<string, { workerId: string; exp: number }>;
  __mhFails?: Map<string, { count: number; until: number }>;
};
const tokens = (g.__mhTokens ??= new Map());
const fails = (g.__mhFails ??= new Map());

export function pinHash(workerId: string, pin: string): string {
  return sha256(`mh-pin:${workerId}:${pin}`);
}

export function validPin(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}

export type PinCheck = 'ok' | 'wrong' | 'locked';

export function checkPin(worker: Worker, pin: string, now = Date.now()): PinCheck {
  const f = fails.get(worker.id);
  if (f && f.until > now) return 'locked';
  if (worker.pinHash && worker.pinHash === pinHash(worker.id, pin)) {
    fails.delete(worker.id);
    return 'ok';
  }
  // After a lockout has expired the count starts again.
  const prior = f && f.until === 0 ? f.count : 0;
  const count = prior + 1;
  fails.set(worker.id, { count, until: count >= MAX_FAILS ? now + LOCKOUT_MS : 0 });
  return count >= MAX_FAILS ? 'locked' : 'wrong';
}

export function issueToken(workerId: string): string {
  const token = randomUUID();
  tokens.set(token, { workerId, exp: Date.now() + TOKEN_TTL_MS });
  return token;
}

export function unlockCookie(token: string): string {
  return `${UNLOCK_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_MS / 1000}`;
}

function tokenWorker(token: string | undefined): string | undefined {
  if (!token) return undefined;
  const t = tokens.get(token);
  if (!t) return undefined;
  if (t.exp < Date.now()) {
    tokens.delete(token);
    return undefined;
  }
  return t.workerId;
}

/** A worker without a PIN is always unlocked; with one, only with a valid token for that worker. */
export function isUnlocked(worker: Worker | null | undefined, token: string | undefined): boolean {
  if (!worker) return true;
  if (!worker.pinHash) return true;
  return tokenWorker(token) === worker.id;
}

/** What the browser may see: never the hash. */
export function publicWorker(w: Worker): Worker {
  const { pinHash: hash, ...rest } = w;
  return { ...rest, hasPin: !!hash };
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

export function forgetWorker(workerId: string): void {
  for (const [k, t] of tokens) if (t.workerId === workerId) tokens.delete(k);
  fails.delete(workerId);
}
