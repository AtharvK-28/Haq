// Shared setup for server-rendered pages: who is calling, in which language, and is the diary unlocked.

import { cookies, headers } from 'next/headers';
import { readDB } from './db';
import { sessionFor } from './queries';
import { LANG_COOKIE, PHONE_COOKIE, UNLOCK_COOKIE } from './auth';
import { DEMO_PHONE } from '../seed';
import type { Lang } from '../types';

export async function pageContext(searchParams: { phone?: string; lang?: string }) {
  const c = cookies();
  const cookiePhone = c.get(PHONE_COOKIE)?.value;
  const phone = searchParams.phone || (cookiePhone ? decodeURIComponent(cookiePhone) : DEMO_PHONE);
  const db = await readDB();
  const session = sessionFor(db, phone, c.get(UNLOCK_COOKIE)?.value);
  const raw = searchParams.lang ?? c.get(LANG_COOKIE)?.value ?? session.worker?.lang;
  const lang: Lang = raw === 'mr' || raw === 'en' ? raw : 'hi';
  return { db, phone, session, lang };
}

/** The public link that checks a verification code (printed and in the QR codes). */
export function verifyUrlFor(code: string): string {
  const h = headers();
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3000'}/verify?code=${encodeURIComponent(code)}`;
}

/** Pick the right string for the page language: Hindi, Marathi or English. */
export function t3(lang: Lang, hi: string, mr: string, en: string): string {
  return lang === 'mr' ? mr : lang === 'en' ? en : hi;
}
