// Contractor name similarity (Jaro-Winkler over a phonetic-ish Roman key).

import type { Contractor, ContractorMatch } from '../types';
import { normalizeChars } from './chars';
import { devaToRoman, hasDevanagari } from './translit';

const SUFFIXES = /(ji|jee|bhai|bhaiya|seth|saheb|sahab|babu|thekedaar|thekedar|wale|wala)$/;

/** Canonical key used for comparison: Roman, no honorific, simplified vowels. */
export function nameKey(name: string): string {
  let s = normalizeChars(name).trim();
  s = s
    .split(/\s+/)
    .map((w) => (hasDevanagari(w) ? devaToRoman(w) : w))
    .join('');
  s = s.replace(/[^a-z]/g, '');
  // strip honorific suffix, but never down to nothing
  const stripped = s.replace(SUFFIXES, '');
  if (stripped.length >= 2) s = stripped;
  return s
    .replace(/aa/g, 'a')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ph/g, 'f')
    .replace(/([a-z])\1+/g, '$1');
}

export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatch = new Array<boolean>(a.length).fill(false);
  const bMatch = new Array<boolean>(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(i + range + 1, b.length);
    for (let j = lo; j < hi; j++) {
      if (bMatch[j] || a[i] !== b[j]) continue;
      aMatch[i] = bMatch[j] = true;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;
  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatch[i]) continue;
    while (!bMatch[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }
  const m = matches;
  const jaro = (m / a.length + m / b.length + (m - transpositions / 2) / m) / 3;
  let prefix = 0;
  while (prefix < 4 && prefix < a.length && prefix < b.length && a[prefix] === b[prefix]) prefix++;
  return jaro + prefix * 0.1 * (1 - jaro);
}

/** 1 − (optimal string alignment distance / longer length). */
export function editSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const n = a.length;
  const m = b.length;
  if (!n || !m) return 0;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => [i, ...new Array<number>(m).fill(0)]);
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return 1 - d[n][m] / Math.max(n, m);
}

/**
 * Jaro-Winkler alone is too lenient for short Indian names that share a suffix
 * (Ramesh/Mahesh ≈ 0.82), so it is combined with edit similarity, and names whose
 * first sound differs are penalised.
 */
export function nameSimilarity(a: string, b: string): number {
  const ka = nameKey(a);
  const kb = nameKey(b);
  if (ka === kb) return 1;
  const score = jaroWinkler(ka, kb) * editSimilarity(ka, kb);
  return ka[0] === kb[0] ? score : score * 0.75;
}

export const AUTO_MATCH = 0.8;
export const ASK_MATCH = 0.5;

export function matchContractor(name: string, contractors: Contractor[]): ContractorMatch {
  let best: { id: string; score: number } | undefined;
  for (const c of contractors) {
    for (const candidate of [c.name, ...c.aliases]) {
      const score = nameSimilarity(name, candidate);
      if (!best || score > best.score) best = { id: c.id, score };
    }
  }
  if (!best || best.score < ASK_MATCH) return { score: best?.score ?? 0, status: 'new' };
  return { id: best.id, score: best.score, status: best.score >= AUTO_MATCH ? 'auto' : 'ask' };
}
