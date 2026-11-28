// Who a contractor is, at a glance: a coloured badge with the first letter, the same on every screen,
// so a worker recognises "the blue र" without reading the name. Pure.

import type { Contractor, Lang } from './types';
import { devaName } from './parser';

export const WHO_TONES = 6;

/** The name in the worker's script: रमेश in Hindi and Marathi, Ramesh in English. */
export function whoName(c: Pick<Contractor, 'name' | 'aliases'>, lang: Lang): string {
  return lang === 'en' ? c.name : devaName(c.name, c.aliases);
}

/** The first letter as it is written: र, सु, प्र (a consonant with its joined consonants and vowel sign). */
export function whoInitial(name: string): string {
  const m = /^[\u0904-\u0939\u0958-\u0961](?:\u093C)?(?:\u094D[\u0915-\u0939\u0958-\u095F](?:\u093C)?)*[\u093E-\u094C\u0901-\u0902]?/.exec(name);
  if (m) return m[0];
  return (Array.from(name.trim())[0] ?? '?').toUpperCase();
}

/** A colour per contractor, in the order they were added, so two contractors don't share one. */
export function whoTone(id: string, contractors: Array<Pick<Contractor, 'id'>>): number {
  const i = contractors.findIndex((c) => c.id === id);
  if (i >= 0) return i % WHO_TONES;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % WHO_TONES;
}
