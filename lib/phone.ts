// Phone numbers and the people who share one. Pure (safe in the browser).
//
// A shared family phone holds up to four diaries. The first person is the number itself; the
// others are keyed "+91…#2", "#3", "#4". Every store, session and PIN works on that key unchanged,
// and only screens and letters show the bare number.

export const MAX_HOUSEHOLD = 4;

export function normalizePhone(phone: string | null | undefined): string {
  const [num = '', who] = (phone ?? '').split('#');
  const digits = num.replace(/\D/g, '');
  if (!digits) return '';
  const base = digits.length === 10 ? `+91${digits}` : `+${digits}`;
  return who && /^[2-9]$/.test(who) ? `${base}#${who}` : base;
}

/** The phone itself, without the "#2" of a second person on it. */
export function basePhone(phone: string | null | undefined): string {
  return normalizePhone(phone).split('#')[0];
}

/** What screens and letters show. */
export const displayPhone = basePhone;
