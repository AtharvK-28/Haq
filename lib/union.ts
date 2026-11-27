// Union view: patterns across members who chose to share. Pure.
// Contractors are matched across workers by name (each worker keeps their own contact list).

import type { CallAsk, DB, Entry, Lang, Worker } from './types';
import { activeEntries, balanceFor, daysBetween, formatINR, OVERDUE_DAYS, unpaidSince } from './money';
import { nameKey, nameSimilarity } from './parser/fuzzy';
import { corroboration } from './corroborate';
import { workDays } from './workdays';
import { verifyChain } from './chain';
import { maskPhone } from './verify';

export interface MemberDue {
  workerId: string;
  name: string;
  phone: string;
  contractorId: string;
  owed: number;
  days: number;
  oldestDays: number;
  earned: number;
  received: number;
  corroborated: number;
  code: string;
}

export interface ContractorPattern {
  key: string;
  name: string;
  sites: string[];
  members: MemberDue[];
  owed: number;
  workersOwed: number;
  avgDaysLate: number;
  oldestDays: number;
  corroboratedDays: number;
  /** Promises to pay that members said were not kept. */
  brokenPromises: number;
  /** Money members say this contractor cut from wages (disputed). */
  cuts: number;
  /** "Sab milke": owed members who privately agreed to complain together. */
  agreed: string[];
  /** The collective complaint opens once this many owed members agree. */
  needed: number;
  unlocked: boolean;
}

/** Fewest owed members who must agree before a collective complaint can be made. */
export const COLLECTIVE_MIN = 3;

export interface MemberSummary {
  workerId: string;
  name: string;
  phone: string;
  owed: number;
  workDays: number;
  eligible: boolean;
  overdue: number;
  /** Days in the last 30 the member said there was no work. */
  noWork30: number;
}

export interface UnionOverview {
  members: number;
  sharing: number;
  notSharing: number;
  totalOwed: number;
  workersOwed: number;
  eligibleForWelfare: number;
  overdueContractors: number;
  contractors: ContractorPattern[];
  workers: MemberSummary[];
}

function sharingMembers(db: DB, unionId: string): Worker[] {
  return db.workers.filter((w) => w.unionId === unionId && w.shareWithUnion);
}

/** Group every member's contractor entries under one key per real-world contractor. */
function clusterKey(keys: string[], name: string): string {
  const k = nameKey(name);
  return keys.find((x) => x === k || nameSimilarity(x, name) >= 0.88) ?? k;
}

export function unionOverview(db: DB, unionId: string, today: string): UnionOverview {
  const all = db.workers.filter((w) => w.unionId === unionId);
  const members = sharingMembers(db, unionId);
  const clusters = new Map<string, ContractorPattern>();
  const workers: MemberSummary[] = [];

  for (const w of members) {
    const chain = db.entries.filter((e) => e.workerId === w.id);
    const mine = db.contractors.filter((c) => c.workerId === w.id);
    const corr = corroboration(db, w.id);
    const code = verifyChain(chain).code;
    let owedTotal = 0;
    let overdueCount = 0;

    for (const c of mine) {
      const b = balanceFor(chain, c.id);
      const rows = activeEntries(chain).filter((e) => e.contractorId === c.id);
      if (!rows.length) continue;
      const key = clusterKey([...clusters.keys()], c.name);
      const cluster =
        clusters.get(key) ??
        {
          key, name: c.name, sites: [], members: [], owed: 0, workersOwed: 0, avgDaysLate: 0, oldestDays: 0, corroboratedDays: 0,
          brokenPromises: 0, cuts: 0, agreed: [], needed: COLLECTIVE_MIN, unlocked: false,
        };
      if (c.defaultSite && !cluster.sites.includes(c.defaultSite)) cluster.sites.push(c.defaultSite);
      cluster.brokenPromises += rows.filter((e) => e.kind === 'broken').length;
      cluster.cuts += rows.filter((e) => e.kind === 'deduction').reduce((s, e) => s + (e.amount ?? 0), 0);
      if (b.balance > 0) {
        const since = unpaidSince(chain, c.id);
        const age = since ? daysBetween(since, today) : 0;
        owedTotal += b.balance;
        if (age >= OVERDUE_DAYS) overdueCount++;
        cluster.members.push({
          workerId: w.id,
          name: w.name,
          phone: maskPhone(w.phone),
          contractorId: c.id,
          owed: b.balance,
          days: b.days,
          oldestDays: age,
          earned: rows.filter((e) => e.kind === 'work').reduce((s, e) => s + e.agreed, 0),
          received: rows.reduce((s, e) => s + e.paid, 0),
          corroborated: rows.filter((e) => (corr.get(e.id) ?? 0) > 0 && e.agreed > e.paid).length,
          code,
        });
      }
      clusters.set(key, cluster);
    }

    const wd = workDays(chain, mine, today, corr);
    const noWork30 = new Set(activeEntries(chain).filter((e) => e.kind === 'nowork' && daysBetween(e.date, today) < 30).map((e) => e.date)).size;
    workers.push({ workerId: w.id, name: w.name, phone: maskPhone(w.phone), owed: owedTotal, workDays: wd.days, eligible: wd.eligible, overdue: overdueCount, noWork30 });
  }

  const contractors = [...clusters.values()]
    .map((c) => {
      const owed = c.members.reduce((s, m) => s + m.owed, 0);
      const ages = c.members.map((m) => m.oldestDays);
      const owedIds = new Set(c.members.map((m) => m.workerId));
      const agreed = (db.pledges ?? []).filter((p) => p.key === c.key && p.yes && owedIds.has(p.workerId)).map((p) => p.workerId);
      return {
        ...c,
        agreed,
        unlocked: agreed.length >= COLLECTIVE_MIN,
        owed,
        workersOwed: c.members.length,
        avgDaysLate: ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : 0,
        oldestDays: ages.length ? Math.max(...ages) : 0,
        corroboratedDays: c.members.reduce((s, m) => s + m.corroborated, 0),
        members: c.members.sort((a, b) => b.owed - a.owed),
      };
    })
    .filter((c) => c.owed > 0)
    .sort((a, b) => b.owed - a.owed);

  return {
    members: all.length,
    sharing: members.length,
    notSharing: all.length - members.length,
    totalOwed: workers.reduce((s, w) => s + w.owed, 0),
    workersOwed: workers.filter((w) => w.owed > 0).length,
    eligibleForWelfare: workers.filter((w) => w.eligible).length,
    overdueContractors: contractors.filter((c) => c.oldestDays >= OVERDUE_DAYS).length,
    contractors,
    workers: workers.sort((a, b) => b.owed - a.owed),
  };
}

/**
 * Members owed by the same overdue contractor are each asked, privately, whether the union may
 * complain for all of them. Only asked when enough are owed, and only once per contractor.
 */
export function collectiveAsks(db: DB, worker: Worker, today: string): CallAsk[] {
  if (!worker.unionId || !worker.shareWithUnion) return [];
  const answered = new Set((db.pledges ?? []).filter((p) => p.workerId === worker.id).map((p) => p.key));
  return unionOverview(db, worker.unionId, today)
    .contractors.filter(
      (c) => c.oldestDays >= OVERDUE_DAYS && c.workersOwed >= COLLECTIVE_MIN && !answered.has(c.key) && c.members.some((m) => m.workerId === worker.id),
    )
    .map((c): CallAsk => ({ kind: 'collective', key: c.key, contractor: c.name, count: c.workersOwed, needed: c.needed }));
}

export interface CollectiveLetter {
  to: string;
  recipientHint: string;
  subject: string;
  salutation: string;
  paragraphs: string[];
  columns: string[];
  closing: string;
  signature: string;
}

/** A collective complaint from the union to a labour office or helpline. Never addressed to the contractor. */
export function collectiveLetter(p: ContractorPattern, unionName: string, lang: Lang): CollectiveLetter {
  const n = p.workersOwed;
  const sites = p.sites.join(', ') || '—';
  const owed = formatINR(p.owed);
  if (lang === 'en') {
    return {
      to: 'To,',
      recipientHint: 'Labour office / Labour commissioner / Helpline (write the name and address)',
      subject: `Subject: Collective complaint about unpaid wages of ${n} workers by contractor ${p.name}`,
      salutation: 'Sir / Madam,',
      paragraphs: [
        `${unionName} submits this complaint on behalf of ${n} of its members who worked for contractor ${p.name} at ${sites}. Together they are owed ${owed}. The oldest unpaid day is ${p.oldestDays} days old; on average, their dues are ${p.avgDaysLate} days late.`,
        `Each worker recorded every day by voice at the time and confirmed it before saving; the records are sealed against later changes. ${p.corroboratedDays} of the unpaid days are also recorded by other workers at the same site on the same day. Each worker's verification code is listed below and can be checked independently.`,
        `We request your intervention to recover these wages. The workers have consented to this complaint.`,
      ],
      columns: ['Worker', 'Phone', 'Days owed', 'Earned', 'Received', 'Owed', 'Oldest', 'Code'],
      closing: 'Thank you.',
      signature: `For ${unionName} · Name, designation, signature and seal`,
    };
  }
  if (lang === 'mr') {
    return {
      to: 'प्रति,',
      recipientHint: 'कामगार कार्यालय / कामगार आयुक्त / हेल्पलाइन (नाव आणि पत्ता लिहा)',
      subject: `विषय: ठेकेदार ${p.name} यांच्याकडून ${n} कामगारांची थकीत मजुरी — सामूहिक तक्रार`,
      salutation: 'महोदय / महोदया,',
      paragraphs: [
        `${unionName} आपल्या ${n} सभासदांच्या वतीने ही तक्रार सादर करत आहे. हे कामगार ठेकेदार ${p.name} यांच्याकडे ${sites} येथे कामाला होते. त्यांची एकूण ${owed} मजुरी थकीत आहे. सर्वात जुनी थकबाकी ${p.oldestDays} दिवसांची आहे; सरासरी ${p.avgDaysLate} दिवस उशीर झाला आहे.`,
        `प्रत्येक कामगाराने प्रत्येक दिवस त्याच वेळी आवाजात नोंदवला आणि पुष्टी केली; नोंदी बदलांपासून सील आहेत. थकीत दिवसांपैकी ${p.corroboratedDays} दिवस त्याच साइटवरील इतर कामगारांनीही नोंदवले आहेत. प्रत्येकाचा पडताळणी कोड खाली दिला आहे.`,
        `ही मजुरी मिळवून देण्यासाठी आपण हस्तक्षेप करावा, ही विनंती. कामगारांनी या तक्रारीस संमती दिली आहे.`,
      ],
      columns: ['कामगार', 'फोन', 'दिवस', 'ठरले', 'मिळाले', 'बाकी', 'जुनी', 'कोड'],
      closing: 'धन्यवाद.',
      signature: `${unionName} तर्फे · नाव, पद, सही व शिक्का`,
    };
  }
  return {
    to: 'सेवा में,',
    recipientHint: 'श्रम कार्यालय / श्रम आयुक्त / हेल्पलाइन (नाम और पता लिखें)',
    subject: `विषय: ठेकेदार ${p.name} द्वारा ${n} मज़दूरों की बकाया मज़दूरी के बारे में सामूहिक शिकायत`,
    salutation: 'महोदय / महोदया,',
    paragraphs: [
      `${unionName} अपने ${n} सदस्यों की ओर से यह शिकायत दे रहा है, जिन्होंने ठेकेदार ${p.name} के यहाँ ${sites} पर काम किया। इन सबकी कुल ${owed} मज़दूरी बकाया है। सबसे पुराना बकाया ${p.oldestDays} दिन का है; औसतन भुगतान ${p.avgDaysLate} दिन देर से है।`,
      `हर मज़दूर ने हर दिन उसी समय अपनी आवाज़ से दर्ज और पुष्टि किया; रिकॉर्ड बदलाव से सील हैं। बकाया दिनों में से ${p.corroboratedDays} दिन उसी साइट के दूसरे मज़दूरों ने भी उसी दिन दर्ज किए हैं। हर मज़दूर का सत्यापन कोड नीचे दिया है, जिसे अलग से जाँचा जा सकता है।`,
      `आपसे निवेदन है कि यह मज़दूरी दिलवाने में हस्तक्षेप करें। मज़दूरों ने इस शिकायत के लिए सहमति दी है।`,
    ],
    columns: ['मज़दूर', 'फ़ोन', 'बकाया दिन', 'तय', 'मिले', 'बाकी', 'सबसे पुराना', 'कोड'],
    closing: 'धन्यवाद।',
    signature: `${unionName} की ओर से · नाम, पद, हस्ताक्षर और मुहर`,
  };
}

/** Entries the union may see for one member (only if they share). */
export function memberEntries(db: DB, unionId: string, workerId: string): Entry[] | null {
  const w = db.workers.find((x) => x.id === workerId);
  if (!w || w.unionId !== unionId || !w.shareWithUnion) return null;
  return db.entries.filter((e) => e.workerId === workerId);
}
