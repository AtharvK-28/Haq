// Work-days statement: how many days of building work the worker can show for the last
// 12 months, e.g. to support registration with a construction workers' welfare board
// (which, as commonly applied under the BOCW Act, asks for 90 days of work in a year).
// It is a supporting statement made from the worker's sealed record, not an official
// certificate. Pure.

import type { Contractor, Entry, Lang, Worker } from './types';
import { activeEntries, isWorkDay } from './money';
import { addDays } from './parser/entities';

export const WELFARE_DAYS = 90;

export interface WorkDays {
  from: string;
  to: string;
  /** Distinct dates with confirmed, not-undone work. */
  days: number;
  eligible: boolean;
  left: number;
  /** Dates in the period with at least one co-worker corroborating them. */
  corroboratedDays: number;
  months: Array<{ month: string; days: number; places: string[] }>;
}

export function workDays(entries: Entry[], contractors: Contractor[], today: string, corroborated: Map<string, number> = new Map()): WorkDays {
  const from = addDays(today, -364);
  const names = new Map(contractors.map((c) => [c.id, c]));
  const work = activeEntries(entries).filter((e) => isWorkDay(e) && e.date >= from && e.date <= today);
  const dates = new Set(work.map((e) => e.date));
  const corroboratedDates = new Set(work.filter((e) => (corroborated.get(e.id) ?? 0) > 0).map((e) => e.date));

  const byMonth = new Map<string, { dates: Set<string>; places: Set<string> }>();
  for (const e of work) {
    const m = e.date.slice(0, 7);
    const slot = byMonth.get(m) ?? { dates: new Set(), places: new Set() };
    slot.dates.add(e.date);
    const c = names.get(e.contractorId);
    slot.places.add(`${c?.name ?? '—'}${e.site ? ` · ${e.site}` : ''}`);
    byMonth.set(m, slot);
  }
  const months = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, days: v.dates.size, places: [...v.places] }));

  const days = dates.size;
  return { from, to: today, days, eligible: days >= WELFARE_DAYS, left: Math.max(0, WELFARE_DAYS - days), corroboratedDays: corroboratedDates.size, months };
}

export function monthLabel(month: string, lang: Lang): string {
  const [y, m] = month.split('-').map(Number);
  const locale = lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN';
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export interface StatementText {
  title: string;
  purpose: string;
  disclaimer: string;
  summary: (d: WorkDays) => string;
  corroborated: (d: WorkDays) => string;
  columns: [string, string, string];
  attestTitle: string;
  attestLines: string[];
  workerSign: string;
}

function longDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  const locale = lang === 'en' ? 'en-IN' : lang === 'mr' ? 'mr-IN' : 'hi-IN';
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function statementText(lang: Lang, w: Pick<Worker, 'name'>): StatementText {
  const f = (iso: string) => longDate(iso, lang);
  if (lang === 'en') {
    return {
      title: 'Statement of work days',
      purpose: 'To support registration with the construction workers’ welfare board.',
      disclaimer: 'Made from the worker’s own record, read back and confirmed by voice at the time, and sealed against changes. It is a supporting statement, not a government certificate.',
      summary: (d) => `${w.name} has ${d.days} days of building work recorded between ${f(d.from)} and ${f(d.to)}. ${d.eligible ? 'This meets the 90-day requirement.' : `${d.left} more days are needed to reach 90.`}`,
      corroborated: (d) => `${d.corroboratedDays} of these days are also recorded by co-workers at the same site.`,
      columns: ['Month', 'Days', 'Contractor · site'],
      attestTitle: 'Attestation by union / NGO',
      attestLines: ['Name of organisation', 'Registration no.', 'Name and signature of office bearer', 'Seal and date'],
      workerSign: 'Signature / thumbprint of worker',
    };
  }
  if (lang === 'mr') {
    return {
      title: 'कामाच्या दिवसांचे विवरण',
      purpose: 'बांधकाम कामगार कल्याण मंडळात नोंदणीसाठी आधार म्हणून.',
      disclaimer: 'हे कामगाराच्या स्वतःच्या नोंदीवरून बनवले आहे; प्रत्येक नोंद त्याच वेळी आवाजात पुष्टी केली आणि बदलांपासून सील केली आहे. हे आधार विवरण आहे, सरकारी प्रमाणपत्र नाही.',
      summary: (d) => `${w.name} यांच्या नावावर ${f(d.from)} ते ${f(d.to)} या काळात ${d.days} दिवस बांधकाम काम नोंदलेले आहे. ${d.eligible ? '90 दिवसांची अट पूर्ण होते.' : `90 दिवसांसाठी अजून ${d.left} दिवस हवेत.`}`,
      corroborated: (d) => `यापैकी ${d.corroboratedDays} दिवस त्याच साइटवरील सहकाऱ्यांनीही नोंदवले आहेत.`,
      columns: ['महिना', 'दिवस', 'ठेकेदार · साइट'],
      attestTitle: 'युनियन / संस्थेचे प्रमाणन',
      attestLines: ['संस्थेचे नाव', 'नोंदणी क्रमांक', 'पदाधिकाऱ्याचे नाव व सही', 'शिक्का व दिनांक'],
      workerSign: 'कामगाराची सही / अंगठा',
    };
  }
  return {
    title: 'काम के दिनों का विवरण',
    purpose: 'भवन निर्माण कामगार कल्याण बोर्ड में पंजीकरण के समर्थन के लिए।',
    disclaimer: 'यह मज़दूर के अपने रिकॉर्ड से बना है; हर एंट्री उसी समय आवाज़ से पुष्टि की गई और बदलाव से सील है। यह समर्थन विवरण है, सरकारी प्रमाण पत्र नहीं।',
    summary: (d) => `${w.name} के नाम ${f(d.from)} से ${f(d.to)} के बीच ${d.days} दिन का निर्माण कार्य दर्ज है। ${d.eligible ? '90 दिन की शर्त पूरी होती है।' : `90 दिन के लिए ${d.left} दिन और चाहिए।`}`,
    corroborated: (d) => `इनमें से ${d.corroboratedDays} दिन उसी साइट के साथी मज़दूरों ने भी दर्ज किए हैं।`,
    columns: ['महीना', 'दिन', 'ठेकेदार · साइट'],
    attestTitle: 'यूनियन / संस्था द्वारा सत्यापन',
    attestLines: ['संस्था का नाम', 'पंजीकरण संख्या', 'पदाधिकारी का नाम और हस्ताक्षर', 'मुहर और तारीख'],
    workerSign: 'मज़दूर के हस्ताक्षर / अंगूठा',
  };
}
