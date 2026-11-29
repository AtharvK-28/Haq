// Demo data.
// seedDB: the PRD §8 minimum. Raju; Ramesh owes ₹900 over 2 days, Suresh ₹300.
//   After today's demo entry (650 tay, 200 mile) Ramesh = ₹1,350 over 3 days.
// seedNaka: the same, plus a year of Raju's (fully paid) history, five co-workers at the
//   same sites, and a demo union. Used by the running app for the welfare, corroboration
//   and union features. All names are fictional.

import type { Contractor, DB, Entry, Union, Worker } from './types';
import { addDays } from './parser/entities';
import { sealAll } from './chain';
import { ensureAnchors } from './anchor';

export const DEMO_PHONE = '+919800000001';
export const DEMO_WORKER_ID = 'w_919800000001';
export const DEMO_UNION: Union = { id: 'u_naka', name: 'Naka Shramik Sangh (demo)', place: 'Borivali, Mumbai' };

function rajuRecent(today: string): Entry[] {
  const at = (delta: number) => `${addDays(today, delta)}T18:30:00.000Z`;
  const entry = (id: string, contractorId: string, kind: Entry['kind'], delta: number, agreed: number, paid: number, site: string, transcript: string): Entry => ({
    id, workerId: DEMO_WORKER_ID, contractorId, kind, date: addDays(today, delta), site, agreed, paid, transcript, confirmed: true, createdAt: at(delta),
  });
  return [
    entry('e_seed_1', 'c_suresh', 'work', -9, 700, 200, 'Andheri', 'सुरेश के यहाँ अंधेरी साइट पे काम किया सात सौ तय दो सौ मिले'),
    entry('e_seed_2', 'c_ramesh', 'work', -6, 600, 600, 'Borivali', 'रमेश ठेकेदार की बोरीवली साइट पे काम किया छह सौ तय छह सौ मिले'),
    entry('e_seed_3', 'c_ramesh', 'work', -4, 650, 200, 'Borivali', 'रमेश ठेकेदार की बोरीवली साइट पे काम किया 650 तय 200 मिले'),
    entry('e_seed_4', 'c_suresh', 'payment', -3, 0, 200, 'Andheri', 'सुरेश ने दो सौ दिए'),
    entry('e_seed_5', 'c_ramesh', 'work', -2, 650, 200, 'Borivali', 'रमेश ठेकेदार की साइट पे काम किया साढ़े छह सौ तय दो सौ मिले'),
  ];
}

// A helper (unskilled): his days are compared with that minimum, and the call doesn't ask.
const RAJU: Worker = { id: DEMO_WORKER_ID, phone: DEMO_PHONE, name: 'Raju', nameDeva: 'राजू', lang: 'hi', createdAt: '', skill: 'unskilled' };
const RAJU_CONTRACTORS: Contractor[] = [
  { id: 'c_ramesh', workerId: DEMO_WORKER_ID, name: 'Ramesh', aliases: ['रमेश', 'rameshji', 'ramesh bhai'], defaultSite: 'Borivali' },
  { id: 'c_suresh', workerId: DEMO_WORKER_ID, name: 'Suresh', aliases: ['सुरेश', 'sureshji'], defaultSite: 'Andheri' },
];

export function seedDB(today: string): DB {
  return {
    workers: [{ ...RAJU, createdAt: `${addDays(today, -30)}T18:30:00.000Z` }],
    contractors: RAJU_CONTRACTORS,
    // Sealed into the tamper-evident chain, as if saved one by one.
    entries: sealAll(rajuRecent(today)),
    drafts: [],
  };
}

// ───────────────────────── the naka ─────────────────────────

interface Boss {
  key: string;
  name: string;
  deva: string;
  site: string;
}
const BOSSES: Record<string, Boss> = {
  ramesh: { key: 'ramesh', name: 'Ramesh', deva: 'रमेश', site: 'Borivali' },
  suresh: { key: 'suresh', name: 'Suresh', deva: 'सुरेश', site: 'Andheri' },
  mahesh: { key: 'mahesh', name: 'Mahesh', deva: 'महेश', site: 'Dadar' },
  prakash: { key: 'prakash', name: 'Prakash', deva: 'प्रकाश', site: 'Malad' },
  dinesh: { key: 'dinesh', name: 'Dinesh', deva: 'दिनेश', site: 'Goregaon' },
};

interface CoWorker {
  short: string;
  phone: string;
  name: string;
  nameDeva: string;
  share: boolean;
  /** [boss, days ago, agreed, paid] */
  recent: Array<[string, number, number, number]>;
  /** Earlier, fully paid work days over the past year, spread across these bosses. */
  history: { days: number; bosses: string[]; wage: number };
}

const CO_WORKERS: CoWorker[] = [
  {
    short: 'imran', phone: '+919800000002', name: 'Imran', nameDeva: 'इमरान', share: true,
    recent: [['mahesh', -17, 700, 0], ['mahesh', -16, 700, 0], ['mahesh', -15, 700, 0], ['ramesh', -4, 650, 200], ['ramesh', -2, 650, 200], ['ramesh', 0, 650, 200]],
    history: { days: 60, bosses: ['ramesh', 'prakash'], wage: 600 },
  },
  {
    short: 'sunita', phone: '+919800000003', name: 'Sunita', nameDeva: 'सुनीता', share: true,
    recent: [['suresh', -9, 700, 200], ['ramesh', -6, 600, 600], ['ramesh', -4, 650, 200], ['ramesh', -2, 650, 200], ['ramesh', 0, 650, 200]],
    history: { days: 105, bosses: ['ramesh', 'dinesh'], wage: 600 },
  },
  {
    short: 'mohan', phone: '+919800000004', name: 'Mohan', nameDeva: 'मोहन', share: true,
    recent: [['mahesh', -17, 700, 0], ['mahesh', -16, 700, 0], ['mahesh', -15, 700, 0], ['mahesh', -14, 700, 0], ['mahesh', -13, 700, 0], ['ramesh', -3, 700, 700], ['ramesh', -1, 700, 700]],
    history: { days: 40, bosses: ['prakash'], wage: 600 },
  },
  {
    short: 'lakshmi', phone: '+919800000005', name: 'Lakshmi', nameDeva: 'लक्ष्मी', share: true,
    recent: [['mahesh', -16, 700, 200], ['mahesh', -15, 700, 200], ['mahesh', -14, 700, 200], ['suresh', -9, 700, 200]],
    history: { days: 98, bosses: ['dinesh', 'suresh'], wage: 550 },
  },
  {
    // Hasn't chosen to share with the union: never appears in the union console or in corroboration.
    short: 'arjun', phone: '+919800000006', name: 'Arjun', nameDeva: 'अर्जुन', share: false,
    // Took ₹5,000 from Prakash 26 days ago; paid in full every day since, so the advance never goes down.
    recent: [
      ['prakash', -24, 600, 600], ['prakash', -23, 600, 600], ['prakash', -22, 600, 600], ['prakash', -21, 600, 600], ['prakash', -20, 600, 600],
      ['prakash', -19, 600, 600], ['prakash', -18, 600, 600], ['prakash', -17, 600, 600], ['prakash', -16, 600, 600], ['prakash', -13, 600, 600],
      ['mahesh', -15, 700, 0], ['ramesh', -2, 650, 200],
    ],
    history: { days: 30, bosses: ['prakash'], wage: 600 },
  },
];

/** Notes co-workers recorded about Mahesh: promises not kept, and a cut they dispute. */
type Note = { kind: 'promise' | 'broken' | 'deduction' | 'advance'; boss: string; delta: number; amount?: number; due?: number; transcript: string };
const CO_WORKER_NOTES: Record<string, Note[]> = {
  imran: [
    { kind: 'promise', boss: 'mahesh', delta: -14, amount: 2100, due: -10, transcript: 'महेश ने बोला शुक्रवार को देगा' },
    { kind: 'broken', boss: 'mahesh', delta: -10, amount: 2100, due: -10, transcript: 'नहीं' },
  ],
  mohan: [
    { kind: 'promise', boss: 'mahesh', delta: -12, amount: 3500, due: -9, transcript: 'महेश ने बोला शनिवार तक सब दे देगा' },
    { kind: 'broken', boss: 'mahesh', delta: -9, amount: 3500, due: -9, transcript: 'नहीं मिले' },
  ],
  lakshmi: [{ kind: 'deduction', boss: 'mahesh', delta: -14, amount: 200, transcript: 'महेश ने दो सौ काट लिए' }],
  arjun: [{ kind: 'advance', boss: 'prakash', delta: -26, amount: 5000, transcript: 'प्रकाश से पाँच हज़ार एडवांस लिया' }],
};

function noteEntries(workerId: string, short: string, today: string): Entry[] {
  let promiseId = '';
  return (CO_WORKER_NOTES[short] ?? []).map((n, i) => {
    const id = `e_${short}_n${i}`;
    const e: Entry = {
      id,
      workerId,
      contractorId: `c_${short}_${n.boss}`,
      kind: n.kind === 'advance' ? 'payment' : n.kind,
      date: addDays(today, n.delta),
      agreed: 0,
      paid: n.kind === 'advance' ? (n.amount ?? 0) : 0,
      transcript: n.transcript,
      confirmed: true,
      createdAt: `${addDays(today, n.delta)}T19:00:00.000Z`,
    };
    if (n.kind === 'advance') e.advance = true;
    else if (n.amount !== undefined) e.amount = n.amount;
    if (n.due !== undefined) e.dueDate = addDays(today, n.due);
    if (n.kind === 'promise') promiseId = id;
    if (n.kind === 'broken') e.promiseId = promiseId;
    return e;
  });
}

/**
 * Raju, in the full demo: two days at Prakash's Malad site a month ago still unpaid (the 30-day
 * escalation), Suresh has promised to pay on Monday, and one day last week had no work.
 */
function rajuNotes(today: string): Entry[] {
  const base = { workerId: DEMO_WORKER_ID, agreed: 0, paid: 0, confirmed: true };
  const malad = (id: string, delta: number): Entry => ({
    ...base, id, contractorId: 'c_prakash', kind: 'work', date: addDays(today, delta), site: 'Malad', agreed: 600,
    transcript: 'प्रकाश की मलाड साइट पे काम किया छह सौ तय कुछ नहीं मिला', createdAt: `${addDays(today, delta)}T18:00:00.000Z`,
  });
  return [
    malad('e_seed_m1', -33),
    malad('e_seed_m2', -32),
    { ...base, id: 'e_seed_n1', contractorId: '', kind: 'nowork', date: addDays(today, -5), transcript: 'आज काम नहीं मिला', createdAt: `${addDays(today, -5)}T12:00:00.000Z` },
    {
      ...base, id: 'e_seed_n2', contractorId: 'c_suresh', kind: 'promise', date: addDays(today, -1), amount: 300, dueDate: addDays(today, 3),
      transcript: 'सुरेश ने बोला सोमवार को तीन सौ देगा', createdAt: `${addDays(today, -1)}T18:00:00.000Z`,
    },
  ];
}

/** Evenly spread past work days, all at least 3 weeks ago, so recent demo numbers stay untouched. */
function historyDays(count: number): number[] {
  const first = -340;
  const last = -25;
  const step = Math.max(1, Math.floor((last - first) / Math.max(1, count)));
  return Array.from({ length: count }, (_, i) => first + i * step).filter((d) => d <= last);
}

function historyEntries(workerId: string, short: string, today: string, h: CoWorker['history'], contractorId: (boss: string) => string): Entry[] {
  const work: Entry[] = historyDays(h.days).map((delta, i) => {
    const boss = BOSSES[h.bosses[Math.floor(i / 30) % h.bosses.length]];
    // Ramesh pays by the week, on Saturdays (so the app can learn his payday); the others pay the same day.
    const weekly = boss.key === 'ramesh';
    return {
      id: `e_${short}_h${i}`,
      workerId,
      contractorId: contractorId(boss.key),
      kind: 'work',
      date: addDays(today, delta),
      site: boss.site,
      agreed: h.wage,
      paid: weekly ? 0 : h.wage,
      transcript: `${boss.deva} ठेकेदार की ${boss.site} साइट पे काम किया ${h.wage} तय ${weekly ? 'कुछ नहीं' : h.wage} मिले`,
      confirmed: true,
      createdAt: `${addDays(today, delta)}T13:00:00.000Z`,
    };
  });
  // One payment each Saturday for that week's unpaid Ramesh days.
  const saturdays = new Map<string, { contractorId: string; amount: number }>();
  for (const e of work) {
    if (e.paid > 0) continue;
    const wd = new Date(`${e.date}T00:00:00Z`).getUTCDay();
    const sat = addDays(e.date, (6 - wd + 7) % 7);
    const cur = saturdays.get(sat) ?? { contractorId: e.contractorId, amount: 0 };
    cur.amount += e.agreed;
    saturdays.set(sat, cur);
  }
  const pay: Entry[] = [...saturdays.entries()].map(([date, x], i) => ({
    id: `e_${short}_s${i}`,
    workerId,
    contractorId: x.contractorId,
    kind: 'payment',
    date,
    agreed: 0,
    paid: x.amount,
    transcript: `रमेश ने ${x.amount} दिए`,
    confirmed: true,
    createdAt: `${date}T18:00:00.000Z`,
  }));
  return [...work, ...pay].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The full demo: Raju plus his naka. */
export function seedNaka(today: string): DB {
  const workers: Worker[] = [{ ...RAJU, createdAt: `${addDays(today, -340)}T09:00:00.000Z`, unionId: DEMO_UNION.id, shareWithUnion: true }];
  const contractors: Contractor[] = [
    ...RAJU_CONTRACTORS,
    { id: 'c_prakash', workerId: DEMO_WORKER_ID, name: 'Prakash', aliases: ['प्रकाश'], defaultSite: 'Malad' },
    { id: 'c_dinesh', workerId: DEMO_WORKER_ID, name: 'Dinesh', aliases: ['दिनेश'], defaultSite: 'Goregaon' },
  ];
  const rajuHistory = historyEntries(DEMO_WORKER_ID, 'raju', today, { days: 92, bosses: ['prakash', 'dinesh'], wage: 600 }, (k) => `c_${k}`);
  // Sealed in the order they were said, as a real chain is.
  const rajuAll = [...rajuHistory, ...rajuRecent(today), ...rajuNotes(today)].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
  const entries: Entry[] = sealAll(rajuAll);

  for (const w of CO_WORKERS) {
    const id = `w_${w.phone.replace(/\D/g, '')}`;
    workers.push({ id, phone: w.phone, name: w.name, nameDeva: w.nameDeva, lang: 'hi', createdAt: `${addDays(today, -340)}T09:00:00.000Z`, unionId: DEMO_UNION.id, shareWithUnion: w.share });
    const used = new Set([...w.recent.map((r) => r[0]), ...w.history.bosses]);
    for (const k of used) {
      const b = BOSSES[k];
      contractors.push({ id: `c_${w.short}_${k}`, workerId: id, name: b.name, aliases: [b.deva], defaultSite: b.site });
    }
    const recent: Entry[] = w.recent.map(([k, delta, agreed, paid], i) => {
      const b = BOSSES[k];
      return {
        id: `e_${w.short}_${i}`,
        workerId: id,
        contractorId: `c_${w.short}_${k}`,
        kind: 'work',
        date: addDays(today, delta),
        site: b.site,
        agreed,
        paid,
        transcript: `${b.deva} ठेकेदार की ${b.site} साइट पे काम किया ${agreed} तय ${paid} मिले`,
        confirmed: true,
        // Co-workers logged "today" early in the morning, before the demo call.
        createdAt: delta === 0 ? `${addDays(today, -1)}T23:30:00.000Z` : `${addDays(today, delta)}T17:00:00.000Z`,
      };
    });
    const theirs = [...historyEntries(id, w.short, today, w.history, (k) => `c_${w.short}_${k}`), ...recent, ...noteEntries(id, w.short, today)];
    entries.push(...sealAll(theirs.sort((x, y) => x.createdAt.localeCompare(y.createdAt))));
  }

  const id = (short: string) => `w_${CO_WORKERS.find((w) => w.short === short)?.phone.replace(/\D/g, '')}`;
  const at = (delta: number) => `${addDays(today, delta)}T20:00:00.000Z`;
  const db: DB = {
    workers, contractors, entries, drafts: [], unions: [DEMO_UNION],
    // "Sab milke": Mahesh's three owed members have agreed; for Suresh two of three have (Raju is asked).
    pledges: [
      ...['mohan', 'imran', 'lakshmi'].map((s) => ({ key: 'mahesh', workerId: id(s), yes: true, at: at(-3) })),
      ...['sunita', 'lakshmi'].map((s) => ({ key: 'suresh', workerId: id(s), yes: true, at: at(-2) })),
    ],
    // Sunita confirmed one of Raju's Borivali days; another request waits for her next call.
    witnesses: [
      { id: 'wr_seed_1', entryId: 'e_seed_3', fromWorkerId: DEMO_WORKER_ID, toWorkerId: id('sunita'), status: 'yes', createdAt: at(-4), answeredAt: at(-3) },
      { id: 'wr_seed_2', entryId: 'e_seed_5', fromWorkerId: DEMO_WORKER_ID, toWorkerId: id('sunita'), status: 'pending', createdAt: at(-2) },
    ],
    anchors: [],
  };
  // Two weeks of nightly public anchors, as if published each night.
  ensureAnchors(db, today, `${today}T00:05:00.000Z`);
  return db;
}
