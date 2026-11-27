// "Paisa aaya": reading a bank or UPI credit SMS the worker shares or pastes. Pure.
// Only facts the message states are taken (amount, date, sender, reference). Nothing is sent
// anywhere: the SMS stays on the worker's phone, and only the entry they confirm is saved.

import type { Contractor } from './types';
import { nameSimilarity } from './parser/fuzzy';

export interface BankSms {
  /** Money came in (a credit), as opposed to a debit or an OTP/promo message. */
  credit: boolean;
  amount?: number;
  /** YYYY-MM-DD, if the message has a date. */
  date?: string;
  /** Who sent it, as the message names them (a name or the part of a UPI id before "@"). */
  payer?: string;
  /** UPI / bank reference number: the same SMS can't be added twice. */
  ref?: string;
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function year(y: string): number {
  const n = Number(y);
  return n < 100 ? 2000 + n : n;
}

/** "27-11-26", "27/11/2026", "27-Nov-26", "27 Nov 2026", "2026-11-27". */
function findDate(s: string): string | undefined {
  let m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/.exec(s);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return `${year(m[3])}-${pad(mo)}-${pad(d)}`;
  }
  m = /\b(\d{1,2})[-\s]?([a-z]{3})[a-z]*[-\s,]?\s?(\d{2,4})\b/i.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) return `${year(m[3])}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(Number(m[1]))}`;
  return undefined;
}

function cleanName(raw: string): string | undefined {
  let n = raw.trim().replace(/[.,;:]+$/, '');
  const vpa = /^([a-z0-9._-]+)@[a-z]+$/i.exec(n);
  if (vpa) n = vpa[1].replace(/[0-9._-]+/g, ' ');
  n = n.replace(/\(.*?\)/g, ' ').replace(/[^a-zऀ-ॿ ]/gi, ' ').replace(/\s+/g, ' ').trim();
  if (!n || /^(upi|imps|neft|rtgs|your|a\/c|ac|account|bank)$/i.test(n)) return undefined;
  return n
    .split(' ')
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function parseBankSms(text: string): BankSms {
  const s = text.replace(/\s+/g, ' ').trim();
  const lower = s.toLowerCase();
  const credit =
    /\b(credited|received|deposited|added to)\b|जमा|प्राप्त/.test(lower) && !/\b(debited|withdrawn|spent|sent to|paid to)\b/.test(lower) && !/\botp\b/.test(lower);
  const out: BankSms = { credit };

  const amt = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i.exec(s) ?? /([\d,]+(?:\.\d{1,2})?)\s*(?:rs\.?|rupees|रुपये)/i.exec(s);
  if (amt) {
    const n = Math.round(Number(amt[1].replace(/,/g, '')));
    if (Number.isFinite(n) && n > 0) out.amount = n;
  }
  const date = findDate(s);
  if (date) out.date = date;

  const ref =
    /(?:upi\s*ref(?:erence)?(?:\s*no)?|ref(?:erence)?(?:\s*no)?|utr|rrn)[\s.:#-]*([a-z0-9]{6,})/i.exec(s) ?? /\/p2[am]\/(\d{6,})\//i.exec(s);
  if (ref) out.ref = ref[1];

  // Who sent it: "from RAMESH KUMAR", "by UPI from ramesh@ybl", ".../P2A/123456/RAMESH K"
  const from =
    /\bfrom\s+(?:upi\s+)?(?:vpa\s+)?([a-z0-9._@-]+(?:\s+(?!on\b|via\b|ref\b|upi\b|to\b|in\b|at\b|for\b)[a-z]+){0,2})/i.exec(s) ??
    /\/p2[am]\/\d+\/([a-z ]+)/i.exec(s) ??
    /([ऀ-ॿ]+)\s+(?:से|कडून)/.exec(s) ??
    /\bby\s+([a-z]+(?:\s+[a-z]+)?)\b(?!\s+upi)/i.exec(s);
  const payer = from ? cleanName(from[1]) : undefined;
  if (payer && !/^(upi|neft|imps)$/i.test(payer)) out.payer = payer;
  return out;
}

/** The worker's own contractor this payer most likely is (first name, alias or UPI id). */
export function matchPayer(payer: string | undefined, contractors: Contractor[]): Contractor | undefined {
  if (!payer) return undefined;
  const words = payer.split(' ');
  let best: { c: Contractor; s: number } | undefined;
  for (const c of contractors) {
    for (const n of [c.name, ...c.aliases]) {
      for (const w of words) {
        const s = nameSimilarity(n, w);
        if (s >= 0.85 && (!best || s > best.s)) best = { c, s };
      }
    }
  }
  return best?.c;
}
