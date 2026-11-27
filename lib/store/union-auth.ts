// Union console access. Server-only.
// A union office signs in with its access code (UNION_ACCESS_CODE; a demo code when unset).
// It only ever sees members who chose to share.

import { randomUUID } from 'node:crypto';
import { DEMO_UNION } from '../seed';

export const UNION_COOKIE = 'mh_union';
export const DEMO_UNION_CODE = 'SANGH-2026';
const TTL_MS = 8 * 60 * 60 * 1000;

const g = globalThis as unknown as { __mhUnionTokens?: Map<string, { unionId: string; exp: number }> };
const tokens = (g.__mhUnionTokens ??= new Map());

export function unionCode(): string {
  return process.env.UNION_ACCESS_CODE || DEMO_UNION_CODE;
}

export function isDemoCode(): boolean {
  return !process.env.UNION_ACCESS_CODE;
}

export function unionLogin(code: string): string | null {
  if (code.trim().toUpperCase() !== unionCode().toUpperCase()) return null;
  const token = randomUUID();
  tokens.set(token, { unionId: DEMO_UNION.id, exp: Date.now() + TTL_MS });
  return token;
}

export function unionFromToken(token: string | undefined): string | null {
  if (!token) return null;
  const t = tokens.get(token);
  if (!t || t.exp < Date.now()) {
    if (t) tokens.delete(token);
    return null;
  }
  return t.unionId;
}

export function unionCookie(token: string): string {
  return `${UNION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL_MS / 1000}`;
}

export function unionLogout(token: string | undefined): void {
  if (token) tokens.delete(token);
}
