// The naka, together: contractor checks, the going rate, the legal minimum, a note for home,
// public anchors, escalation, co-worker witnesses, welfare schemes and "sab milke".
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedNaka, seedDB, DEMO_PHONE, DEMO_UNION, DEMO_WORKER_ID } from '@/lib/seed';
import { sessionFor } from '@/lib/store/queries';
import { contractorReport, rateReport } from '@/lib/insights';
import { DEFAULT_MIN_WAGE, wageGap } from '@/lib/minwage';
import { escalationDue } from '@/lib/escalation';
import { collectiveAsks, unionOverview } from '@/lib/union';
import { findCoworker, witnessAsks, witnessesFor } from '@/lib/witness';
import { anchorFor, firstInclusion, merkleProof, merkleRoot, verifyProof, leafOf } from '@/lib/anchor';
import { verifyCode } from '@/lib/verify';
import { homeNote } from '@/lib/homenote';
import { shortCode } from '@/lib/chain';
import type { DB, Worker } from '@/lib/types';

const TODAY = '2026-11-27';
let tick = 0;
const now = () => `2026-11-27T14:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const byName = (db: DB, name: string) => db.workers.find((w) => w.name === name) as Worker;

class Call {
  state: DialogState;
  log: Effect[];
  constructor(db: DB, phone = DEMO_PHONE) {
    const s = sessionFor(db, phone, undefined);
    const step = reduce(initialState(), {
      type: 'START', phone, today: TODAY, worker: s.worker, contractors: s.contractors, entries: s.entries, drafts: s.drafts, asks: s.asks, minWage: s.minWage,
    });
    this.state = step.state;
    this.log = step.effects;
  }
  send(ev: DialogEvent): Effect[] {
    const step = reduce(this.state, ev);
    this.state = step.state;
    return step.effects;
  }
  run(text: string): Effect[] {
    return this.send({ type: 'UTTERANCE', text, confidence: 0.9, now: now() });
  }
  say(text: string): string[] {
    return said(this.run(text));
  }
}

const ctx = () => ({ contractors: seedDB(TODAY).contractors, today: TODAY });

describe('intents', () => {
  it.each([
    ['Mahesh ke saath kaam karun?', 'CHECK_CONTRACTOR'],
    ['Mahesh kaisa thekedaar hai?', 'CHECK_CONTRACTOR'],
    ['महेशकडे काम करू का?', 'CHECK_CONTRACTOR'],
    ['should I work for Mahesh?', 'CHECK_CONTRACTOR'],
    ['Borivali naka pe aaj kya rate chal raha hai?', 'ASK_RATE'],
    ['आज बोरीवलीत भाव काय आहे', 'ASK_RATE'],
    ['sarkari rate kitna hai?', 'ASK_MIN_WAGE'],
    ['what is the minimum wage?', 'ASK_MIN_WAGE'],
    ['ghar ke liye hisaab banao', 'HOME_NOTE'],
    ['घरी पाठवा', 'HOME_NOTE'],
    ['Imran bhi wahan tha', 'ADD_WITNESS'],
    ['Sunita ko gawaah banao', 'ADD_WITNESS'],
    ['kaun si yojana milegi?', 'SCHEMES'],
  ])('"%s" → %s', (text, intent) => expect(parse(text, ctx()).intent).toBe(intent));

  it('picks out the names and sites', () => {
    expect(parse('Mahesh kaisa thekedaar hai?', ctx()).fields.contractor).toBe('Mahesh');
    expect(parse('आज बोरीवलीत भाव काय आहे', ctx()).fields.site).toBe('Borivali');
    expect(parse('what is the rate at Dadar?', ctx()).fields.site).toBe('Dadar');
    expect(parse('Imran was there too', ctx()).fields.witness).toBe('Imran');
  });

  it('still logs work said at a naka', () => {
    expect(parse('aaj Borivali naka pe kaam kiya Ramesh ke yahan 650 tay 200 mile', ctx()).intent).toBe('LOG_WORK');
  });
});

describe('what the naka knows together', () => {
  const db = seedNaka(TODAY);
  const raju = db.workers[0];

  it('checks a contractor from co-workers’ records (never the asker’s own, never below the threshold)', () => {
    expect(contractorReport(db, raju, 'Mahesh', TODAY)).toMatchObject({ workers: 3, owedWorkers: 3, owed: 7100, oldestDays: 17, brokenPromises: 2, cuts: 200, enough: true });
    // Arjun worked for Mahesh but doesn't share: he is not counted.
    expect(contractorReport(db, raju, 'Mahesh', TODAY).workers).toBe(3);
    expect(contractorReport(db, raju, 'Dinesh', TODAY)).toMatchObject({ workers: 2, owedWorkers: 0, enough: true });
    expect(contractorReport(db, raju, 'Nobody', TODAY).enough).toBe(false);
  });

  it('gives the going rate at a naka over the last week', () => {
    expect(rateReport(db, raju, 'Borivali', TODAY)).toMatchObject({ workers: 3, min: 650, max: 700, typical: 650, enough: true, yours: 650 });
    expect(rateReport(db, raju, 'Malad', TODAY).enough).toBe(false);
  });

  it('measures the gap to the legal minimum', () => {
    const g = wageGap(seedDB(TODAY).entries, 864, '2026-11-01', TODAY);
    expect(g).toEqual({ days: 4, gap: (864 - 700) + (864 - 600) + (864 - 650) * 2 });
    expect(DEFAULT_MIN_WAGE.daily).toBeGreaterThan(0);
  });
});

describe('a call that starts with questions', () => {
  it('offers the 30-day file, then "sab milke", one at a time', () => {
    const call = new Call(seedNaka(TODAY));
    expect(said(call.log)).toEqual([
      'Namaste Raju ji. Aaj ka hisaab boliye.',
      'Yaad dila doon: Suresh ka ₹300 nau din se baaki hai.',
      'Prakash ka ₹1,200 33 din se baaki hai, ek mahine se zyada. Labour office ke liye poori file bana doon?',
    ]);
    const first = call.run('haan');
    expect(first).toContainEqual({ type: 'escalate', contractorId: 'c_prakash', stage: 30 });
    expect(first).toContainEqual({ type: 'openClaim', contractorId: 'c_prakash' });
    expect(said(first).at(-1)).toBe('Suresh par aap jaise teen saathiyon ka paisa ruka hai. Sab milkar union se ek saath shikayat karein? Jab teen saathi haan kahenge, tabhi shikayat jayegi.');
    const second = call.run('haan');
    expect(second).toContainEqual({ type: 'pledge', key: 'suresh', yes: true });
    // Questions done: yesterday's day is offered again for today.
    expect(call.state.mode).toBe('CONFIRM_REPEAT');
  });

  it('anything else drops the questions and is handled as usual', () => {
    const call = new Call(seedNaka(TODAY));
    expect(call.say('Ramesh ka kitna baaki hai?')).toEqual(['Ramesh thekedaar ka kul ₹900 baaki hai, do din ka.']);
    expect(call.state.asks).toBeUndefined();
  });

  it('"nahi" to the file is remembered, so it is not offered again', () => {
    const call = new Call(seedNaka(TODAY));
    const effects = call.run('nahi');
    expect(effects).toContainEqual({ type: 'escalate', contractorId: 'c_prakash', stage: 30 });
    expect(said(effects)[0]).toBe('Theek hai. Jab chahein boliye: shikayat banao.');
    const done = { c_prakash: 30 };
    const db = seedNaka(TODAY);
    expect(escalationDue(db.entries.filter((e) => e.workerId === DEMO_WORKER_ID), db.contractors.filter((c) => c.workerId === DEMO_WORKER_ID), TODAY, done)).toBeUndefined();
  });

  it('asks Sunita, privately, to witness Raju’s day', () => {
    const db = seedNaka(TODAY);
    const call = new Call(db, '+919800000003');
    expect(said(call.log).at(-1)).toBe('Raju keh rahe hain ki parson aap Borivali site par Ramesh thekedaar ke yahan unke saath the. Sahi hai?');
    const effects = call.run('haan');
    expect(effects).toContainEqual({ type: 'answerWitness', id: 'wr_seed_2', yes: true });
    expect(said(effects)).toEqual(['Shukriya. Raju ka woh din aur pakka ho gaya.', 'Ek baat bataiye: aap mistri hain ya helper? Sarkari nyuntam rate isi se tay hota hai.']); // then her skill, asked once
  });
});

describe('asking by voice', () => {
  const db = seedNaka(TODAY);
  const raju = db.workers[0];

  it('checks a contractor (answered by the server)', () => {
    const call = new Call(db);
    call.run('Ramesh ka kitna baaki hai?');
    expect(call.run('Mahesh ke saath kaam karun?')).toEqual([{ type: 'checkContractor', name: 'Mahesh' }]);
    expect(said(call.send({ type: 'CONTRACTOR_REPORT', report: contractorReport(db, raju, 'Mahesh', TODAY) }))).toEqual([
      'Mahesh ke saath teen saathiyon ne kaam kiya. Inmein se teen ka ₹7,100 baaki hai, sabse puraana 17 din se. 2 vaade tode. Mazdoori se ₹200 kaate. Sambhal ke, pehle paise ki baat pakki kar lijiye.',
    ]);
    expect(said(call.send({ type: 'CONTRACTOR_REPORT', report: contractorReport(db, raju, 'Dinesh', TODAY) }))).toEqual([
      'Dinesh ke saath do saathiyon ne kaam kiya. Sabka paisa mil gaya, koi shikayat nahi.',
    ]);
  });

  it('tells the going rate and compares the worker’s own', () => {
    const call = new Call(db);
    call.run('nahi');
    call.run('nahi');
    expect(call.run('Borivali naka pe aaj kya rate chal raha hai?')).toEqual([{ type: 'askRate', site: 'Borivali' }]);
    expect(said(call.send({ type: 'RATE_REPORT', report: rateReport(db, raju, 'Borivali', TODAY) }))).toEqual([
      'Pichhle 7 din mein Borivali mein teen saathiyon ko roz ₹650 se ₹700 mile, aam taur par ₹650.',
      'Aapko aakhri baar ₹650 mile the.',
    ]);
    expect(said(call.send({ type: 'RATE_REPORT', report: { ...rateReport(db, raju, 'Borivali', TODAY), yours: 500 } })).at(-1)).toBe(
      'Aapko aakhri baar ₹500 mile the, yeh kam hai. Agli baar ₹650 maangiye.',
    );
  });

  it('says the legal minimum, and warns once after a save below it', () => {
    const call = new Call(db);
    call.run('nahi');
    call.run('nahi');
    expect(call.say('sarkari rate kitna hai?')).toEqual(['Sarkari kam se kam mazdoori lagbhag ₹864 roz hai. Is mahine 4 din aapko isse kam mila, kul ₹856 ka fark.']);
    call.run('Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile');
    expect(call.say('haan')).toEqual(['Likh liya. Ramesh ka kul baaki ₹1,350.', 'Yaad rakhiye, sarkari kam se kam lagbhag ₹864 roz hai. Yeh ₹214 kam hai.']);
    call.run('kal Suresh ki site pe kaam kiya 700 tay 700 mile');
    expect(call.say('haan')).toHaveLength(1);
  });

  it('asks a co-worker to witness the last day of work', () => {
    const call = new Call(db);
    call.run('nahi');
    call.run('nahi');
    const [req] = call.run('Imran bhi wahan tha');
    expect(req).toMatchObject({ type: 'requestWitness', entryId: 'e_seed_5', name: 'Imran' });
    expect(said(call.send({ type: 'WITNESS_RESULT', ok: true, name: 'Imran', date: '2026-11-25' }))).toEqual([
      'Theek hai, Imran se unki agli call par poochha jayega. Haan kehne par aapka parson ka din aur pakka hoga.',
    ]);
    expect(said(call.send({ type: 'WITNESS_RESULT', ok: false, name: 'Ravi', date: '2026-11-25' }))).toEqual(['Ravi naam ke saathi union mein nahi mile.']);
  });

  it('makes the note for home and lists welfare schemes', () => {
    const call = new Call(db);
    call.run('nahi');
    call.run('nahi');
    expect(call.run('ghar ke liye hisaab banao')).toContainEqual({ type: 'openHomeNote' });
    const schemes = call.run('kaun si yojana milegi?');
    expect(schemes).toContainEqual({ type: 'openStatement' });
    expect(said(schemes)[0]).toMatch(/^Aapke 98 din ka kaam darj hai, 90 ki shart poori\..*₹30,000/);
  });
});

describe('witnesses and "sab milke" on the server side', () => {
  const db = seedNaka(TODAY);
  const raju = db.workers[0];

  it('finds co-workers in the same union only, and lists what they confirmed', () => {
    expect(findCoworker(db, raju, 'Imran')?.name).toBe('Imran');
    expect(findCoworker(db, raju, 'इमरान')?.name).toBe('Imran');
    expect(findCoworker(db, raju, 'Raju')).toBeUndefined();
    expect(witnessesFor(db, raju.id).get('e_seed_3')).toEqual(['Sunita']);
    expect(witnessAsks(db, byName(db, 'Sunita').id)).toEqual([
      { kind: 'witness', id: 'wr_seed_2', fromName: 'Raju', fromNameDeva: 'राजू', date: '2026-11-25', site: 'Borivali', contractor: 'Ramesh' },
    ]);
  });

  it('opens a collective complaint only when enough owed members agree', () => {
    const o = unionOverview(db, DEMO_UNION.id, TODAY);
    expect(o.contractors.find((c) => c.key === 'mahesh')).toMatchObject({ unlocked: true, needed: 3 });
    expect(o.contractors.find((c) => c.key === 'suresh')).toMatchObject({ unlocked: false });
    expect(collectiveAsks(db, raju, TODAY)).toEqual([{ kind: 'collective', key: 'suresh', contractor: 'Suresh', count: 3, needed: 3 }]);
    const after: DB = { ...db, pledges: [...(db.pledges ?? []), { key: 'suresh', workerId: raju.id, yes: true, at: TODAY }] };
    expect(unionOverview(after, DEMO_UNION.id, TODAY).contractors.find((c) => c.key === 'suresh')?.unlocked).toBe(true);
    expect(collectiveAsks(after, raju, TODAY)).toEqual([]);
  });
});

describe('public anchors', () => {
  const db = seedNaka(TODAY);

  it('seeds two weeks of nightly roots, each a Merkle root of chain heads', () => {
    expect(db.anchors).toHaveLength(14);
    const last = db.anchors?.at(-1);
    expect(last?.date).toBe('2026-11-26');
    expect(last?.root).toBe(merkleRoot(last?.leaves ?? []));
    expect(anchorFor(db, '2026-11-26', 'x').root).toBe(last?.root);
  });

  it('proves inclusion without revealing other records', () => {
    const leaves = ['a', 'b', 'c', 'd', 'e'].map((x) => leafOf(x));
    const root = merkleRoot(leaves);
    for (const l of leaves) expect(verifyProof(l, merkleProof(leaves, l) ?? [], root)).toBe(true);
    expect(verifyProof(leafOf('z'), merkleProof(leaves, leaves[0]) ?? [], root)).toBe(false);
  });

  it('dates a shared record by the first anchor that contains it', () => {
    const chain = db.entries.filter((e) => e.workerId === DEMO_WORKER_ID);
    const head = chain.at(-1)?.hash ?? '';
    expect(firstInclusion(db.anchors ?? [], head)?.date).toBe('2026-11-26');
    const r = verifyCode(db, shortCode(chain.find((e) => e.id === 'e_seed_3')?.hash ?? '').slice(3).replace('-', '').toLowerCase());
    expect(r).toMatchObject({ found: true, witnessed: 1 });
    expect(r.anchoredOn).toBe('2026-11-23');
  });
});

describe('a note for home', () => {
  it('reads the week in the family’s language', () => {
    const db = seedDB(TODAY);
    const n = homeNote(db.workers[0], db.entries, db.contractors, TODAY, 'hi');
    expect(n.roman).toBe('Raju ka is hafte ka hisaab: 3 din kaam, ₹1,900 kamaye, ₹1,200 mile. Ramesh par ₹900 baaki, Suresh par ₹300 baaki. Sab theek hai.');
    expect(homeNote(db.workers[0], db.entries, db.contractors, TODAY, 'en').text).toMatch(/^Raju's week: 3 days of work/);
  });
});
