// "What to say on the helpline call": the worker's case against one contractor, as a few short lines
// to read out (or have read out) to a counsellor. Pure. The words live in replies.ts; this picks them.

import type { Contractor, Entry } from './types';
import { activeEntries, balanceFor, daysBetween, formatINR, unpaidSince } from './money';
import { addDays, devaName } from './parser';
import { countWord, dateWord, type Bilingual, type ReplyKey, type ReplyLang, type ReplyVars } from './dialog/replies';

export interface CaseFacts {
  contractorId: string;
  /** Days of work for this contractor, and the first and last of them. */
  days: number;
  from: string;
  to: string;
  owed: number;
  /** Days since the oldest unpaid day. */
  age: number;
  broken: number;
  cuts: number;
  site?: string;
  /** The builder or company whose site it is, if the worker has said. */
  builder?: string;
  builderDeva?: string;
}

/** The facts for one contractor, or undefined when nothing is owed. */
export function caseFacts(entries: Entry[], contractor: Contractor, today: string): CaseFacts | undefined {
  const mine = activeEntries(entries).filter((e) => e.contractorId === contractor.id);
  const owed = balanceFor(entries, contractor.id).balance;
  if (owed <= 0) return undefined;
  const work = mine.filter((e) => e.kind === 'work').sort((a, b) => a.date.localeCompare(b.date));
  const since = unpaidSince(entries, contractor.id);
  const site = [...work].reverse().find((e) => e.site)?.site ?? contractor.defaultSite;
  return {
    contractorId: contractor.id,
    days: work.length,
    from: work[0]?.date ?? today,
    to: work.at(-1)?.date ?? today,
    owed,
    age: since ? daysBetween(since, today) : 0,
    broken: mine.filter((e) => e.kind === 'broken').length,
    cuts: mine.filter((e) => e.kind === 'deduction').reduce((s, e) => s + (e.amount ?? 0), 0),
    ...(site ? { site } : {}),
    ...(contractor.builder ? { builder: contractor.builder } : {}),
    ...(contractor.builderDeva ? { builderDeva: contractor.builderDeva } : {}),
  };
}

/** The contractor whose case is oldest (the longest unpaid), among those who owe. */
export function oldestCase(entries: Entry[], contractors: Contractor[], today: string): Contractor | undefined {
  return contractors
    .map((c) => ({ c, since: unpaidSince(entries, c.id), owed: balanceFor(entries, c.id).balance }))
    .filter((x) => x.owed > 0 && x.since)
    .sort((a, b) => (a.since as string).localeCompare(b.since as string) || b.owed - a.owed)[0]?.c;
}

const SITE: Record<ReplyLang, (s: string) => Bilingual> = {
  hi: (s) => ({ deva: ` ${s} साइट पर`, roman: ` ${s} site par` }),
  mr: (s) => ({ deva: ` ${s} साइटवर`, roman: ` ${s} sitevar` }),
  en: (s) => ({ deva: ` ${s} साइट पर`, roman: ` at the ${s} site` }),
};

/** The lines, in order, as reply keys with their words filled in. */
export function caseLines(f: CaseFacts, who: { name: Bilingual; contractor: Bilingual }, lang: ReplyLang, today: string): Array<{ key: ReplyKey; vars: ReplyVars }> {
  // Mid-sentence: "from yesterday", "kal se aaj tak" (lower case in Roman).
  const date = (iso: string): Bilingual => {
    const w = dateWord(iso, today, addDays(today, -1), addDays(today, -2), lang);
    // Another year is said with its year, so "23 Dec 2025 to 27 Oct" doesn't read backwards.
    const year = iso.slice(0, 4) !== today.slice(0, 4) ? ` ${iso.slice(0, 4)}` : '';
    return { deva: `${w.deva}${year}`, roman: `${w.roman.charAt(0).toLowerCase()}${w.roman.slice(1)}${year}` };
  };
  const out: Array<{ key: ReplyKey; vars: ReplyVars }> = [
    { key: 'caseName', vars: { name: who.name } },
    { key: 'caseWho', vars: { contractor: who.contractor, place: f.site ? SITE[lang](f.site) : '', days: countWord(f.days, lang), from: date(f.from), to: date(f.to) } },
    { key: 'caseOwed', vars: { owed: formatINR(f.owed), age: countWord(f.age, lang) } },
  ];
  if (f.broken > 0) out.push({ key: 'caseBroken', vars: { count: countWord(f.broken, lang) } });
  if (f.cuts > 0) out.push({ key: 'caseCuts', vars: { amount: formatINR(f.cuts) } });
  if (f.builder) out.push({ key: 'caseBuilder', vars: { builder: { roman: f.builder, deva: f.builderDeva ?? devaName(f.builder) } } });
  out.push({ key: 'caseProof', vars: {} });
  return out;
}
