import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type Effect } from '@/lib/dialog/machine';
import { seedNaka, DEMO_PHONE, DEMO_UNION, DEMO_WORKER_ID } from '@/lib/seed';
import { verifyChain, sealEntry } from '@/lib/chain';
import { corroboration, corroborationFor } from '@/lib/corroborate';
import { workDays, WELFARE_DAYS } from '@/lib/workdays';
import { collectiveLetter, memberEntries, unionOverview } from '@/lib/union';
import { balanceFor } from '@/lib/money';
import { verifyCode, parseCode } from '@/lib/verify';
import type { DB, Entry, ParseContext } from '@/lib/types';

const TODAY = '2026-11-27';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const raju = (db: DB) => db.entries.filter((e) => e.workerId === DEMO_WORKER_ID);

describe('the demo naka', () => {
  const db = seedNaka(TODAY);

  it('keeps the PRD demo numbers for Raju', () => {
    expect(balanceFor(db.entries, 'c_ramesh')).toMatchObject({ balance: 900, days: 2 });
    expect(balanceFor(db.entries, 'c_suresh').balance).toBe(300);
  });

  it('seals every worker’s chain', () => {
    for (const w of db.workers) expect(verifyChain(db.entries.filter((e) => e.workerId === w.id)).ok).toBe(true);
  });
});

describe('work-days statement (welfare board)', () => {
  const db = seedNaka(TODAY);
  const ctx: ParseContext = { contractors: db.contractors.filter((c) => c.workerId === DEMO_WORKER_ID), today: TODAY };

  it.each(['is saal kitne din kaam kiya?', 'इस साल कितने दिन काम किया', 'welfare board ke liye praman patra', 'या वर्षात किती दिवस काम केलं', 'how many days did I work this year?'])(
    '"%s" is WORKDAYS',
    (t) => expect(parse(t, ctx).intent).toBe('WORKDAYS'),
  );

  it('does not swallow work logs or balance questions', () => {
    expect(parse('teen din kaam kiya Ramesh ki site pe 650 tay', ctx).intent).toBe('LOG_WORK');
    expect(parse('Ramesh ka kitne din se baaki hai', ctx).intent).toBe('ASK_BALANCE');
  });

  it('counts distinct days of work in the last 12 months', () => {
    const wd = workDays(raju(db), ctx.contractors, TODAY);
    expect(wd).toMatchObject({ days: 98, eligible: true, left: 0 });
    expect(wd.months.reduce((s, m) => s + m.days, 0)).toBe(98);
    expect(WELFARE_DAYS).toBe(90);
  });

  it('answers by voice and opens the statement', () => {
    const start = reduce(initialState(), {
      type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: ctx.contractors, entries: raju(db), drafts: [],
    });
    const step = reduce(start.state, { type: 'UTTERANCE', text: 'is saal kitne din kaam kiya', confidence: 0.9, now: `${TODAY}T10:00:00.000Z` });
    expect(step.effects).toContainEqual({ type: 'openStatement' });
    expect(said(step.effects)).toEqual(['Pichhle 12 mahinon mein 98 din ka kaam darj hai. Welfare board ke 90 din poore. Praman patra bana diya.']);
  });

  it('tells a worker how many days are still needed', () => {
    const mohan = db.workers.find((w) => w.name === 'Mohan');
    const entries = db.entries.filter((e) => e.workerId === mohan?.id);
    const contractors = db.contractors.filter((c) => c.workerId === mohan?.id);
    expect(workDays(entries, contractors, TODAY)).toMatchObject({ days: 47, eligible: false, left: 43 });
  });
});

describe('co-worker corroboration', () => {
  it('counts consenting co-workers on the same day and site, never naming them', () => {
    const db = seedNaka(TODAY);
    const c = corroboration(db, DEMO_WORKER_ID);
    expect(c.get('e_seed_1')).toBe(2); // Suresh, Andheri: Sunita + Lakshmi
    expect(c.get('e_seed_3')).toBe(2); // Ramesh, Borivali: Imran + Sunita
    expect(c.get('e_seed_5')).toBe(2); // Arjun also worked, but he doesn't share
    expect(c.has('e_seed_2')).toBe(true);
  });

  it('a new entry today is backed by the co-workers who logged this morning', () => {
    const db = seedNaka(TODAY);
    const chain = raju(db);
    const today: Entry = sealEntry(
      { id: 'e_today', workerId: DEMO_WORKER_ID, contractorId: 'c_ramesh', kind: 'work', date: TODAY, site: 'Borivali', agreed: 650, paid: 200, transcript: 'x', confirmed: true, createdAt: `${TODAY}T10:00:00.000Z` },
      chain,
    );
    db.entries.push(today);
    expect(corroborationFor(db, today)).toBe(2);
    // Stop sharing: no longer counts, and gets no count either
    db.workers[0].shareWithUnion = false;
    expect(corroborationFor(db, today)).toBe(0);
  });

  it('the dialog announces it after the save confirmation', () => {
    const db = seedNaka(TODAY);
    const start = reduce(initialState(), {
      type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: db.contractors.filter((c) => c.workerId === DEMO_WORKER_ID), entries: raju(db), drafts: [],
    });
    const step = reduce(start.state, { type: 'CORROBORATED', count: 2 });
    expect(said(step.effects)).toEqual(['Isi din isi site par do aur saathiyon ne bhi kaam darj kiya hai. Aapka record aur mazboot hua.']);
    // "phir se boliye" still repeats the greeting, not the aside
    expect(step.state.lastSpoken).toEqual(start.state.lastSpoken);
  });

  it('shows up on the verify page', () => {
    const db = seedNaka(TODAY);
    const code = parseCode(verifyChain(raju(db)).code) ?? '';
    // The recent Ramesh/Suresh days, plus past days worked alongside co-workers at the same sites
    expect(verifyCode(db, code).corroborated).toBeGreaterThanOrEqual(4);
  });
});

describe('union console', () => {
  it('shows patterns across consenting members only', () => {
    const db = seedNaka(TODAY);
    const o = unionOverview(db, DEMO_UNION.id, TODAY);
    expect(o).toMatchObject({ members: 6, sharing: 5, notSharing: 1 });
    expect(o.workers.map((w) => w.name)).not.toContain('Arjun');
    const mahesh = o.contractors.find((c) => c.name === 'Mahesh');
    expect(mahesh).toMatchObject({ workersOwed: 3, owed: 7100, oldestDays: 17 });
    expect(mahesh?.members.map((m) => m.name).sort()).toEqual(['Imran', 'Lakshmi', 'Mohan']);
    const ramesh = o.contractors.find((c) => c.name === 'Ramesh');
    expect(ramesh?.workersOwed).toBe(3);
    expect(o.eligibleForWelfare).toBe(3); // Raju 98, Sunita 110, Lakshmi 102
  });

  it('writes a collective complaint to a labour office, never to the contractor', () => {
    const db = seedNaka(TODAY);
    const mahesh = unionOverview(db, DEMO_UNION.id, TODAY).contractors.find((c) => c.name === 'Mahesh');
    if (!mahesh) throw new Error('missing pattern');
    const en = collectiveLetter(mahesh, DEMO_UNION.name, 'en');
    expect(en.subject).toContain('3 workers');
    expect(en.recipientHint).toMatch(/Labour office/);
    expect(en.paragraphs.join(' ')).toContain('₹7,100');
    expect(collectiveLetter(mahesh, DEMO_UNION.name, 'hi').subject).toContain('सामूहिक शिकायत');
  });

  it('only exposes members who share', () => {
    const db = seedNaka(TODAY);
    const arjun = db.workers.find((w) => w.name === 'Arjun');
    expect(memberEntries(db, DEMO_UNION.id, arjun?.id ?? '')).toBeNull();
    expect(memberEntries(db, DEMO_UNION.id, DEMO_WORKER_ID)?.length).toBeGreaterThan(90);
  });

  it('sharing can be switched by voice', () => {
    const db = seedNaka(TODAY);
    const ctx: ParseContext = { contractors: [], today: TODAY };
    expect(parse('union ke saath share karo', ctx)).toMatchObject({ intent: 'UNION_SHARE', fields: { share: true } });
    expect(parse('union share band karo', ctx)).toMatchObject({ intent: 'UNION_SHARE', fields: { share: false } });
    const start = reduce(initialState(), {
      type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: [], entries: [], drafts: [],
    });
    const step = reduce(start.state, { type: 'UTTERANCE', text: 'union share band karo', confidence: 0.9, now: `${TODAY}T10:00:00.000Z` });
    expect(step.effects).toContainEqual({ type: 'setUnionShare', share: false });
    expect(said(step.effects)[0]).toBe('Theek hai, union ke saath saajha karna band kar diya.');
  });
});
