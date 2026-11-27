// Pakki baat (the agreement at hiring), the year in review, the evening reminder, the hisaab card.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, agreementFor, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, seedNaka, DEMO_PHONE } from '@/lib/seed';
import { wallBricks, yearReview } from '@/lib/year';
import { loggedOn, msUntil, REMIND_HOUR, REMIND_TEXT } from '@/lib/reminder';
import { buildLetter } from '@/lib/letter';
import { kindLabel, noteDetail } from '@/lib/entryLabel';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const saves = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));

class Call {
  state: DialogState;
  n = 0;
  constructor() {
    const db = seedDB(TODAY);
    this.state = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: db.contractors, entries: db.entries, drafts: [] }).state;
  }
  run(text: string): Effect[] {
    const r = reduce(this.state, { type: 'UTTERANCE', text, confidence: 0.9, now: `${TODAY}T12:00:${String(this.n++).padStart(2, '0')}.000Z` });
    this.state = r.state;
    return r.effects;
  }
  say(text: string): string[] {
    return said(this.run(text));
  }
}

describe('pakki baat: the agreement at hiring', () => {
  const ctx = { contractors: seedDB(TODAY).contractors, today: TODAY };

  it.each([
    ['Ramesh ke saath 650 roz pe baat pakki hui, das din ka kaam, Borivali', { contractor: 'Ramesh', agreed: 650, days: 10, site: 'Borivali' }],
    ['रमेशसोबत रोज साडेसहाशे पक्की बोलणी झाली, दहा दिवसांचं काम', { contractor: 'Ramesh', agreed: 650, days: 10 }],
    ['deal with Ramesh 650 a day for 10 days', { contractor: 'Ramesh', agreed: 650, days: 10 }],
  ])('"%s"', (text, fields) => {
    const p = parse(text, ctx);
    expect(p.intent).toBe('AGREEMENT');
    expect(p.fields).toMatchObject(fields);
  });

  it('is read back, sealed on "haan", and every later day is checked against it', () => {
    const call = new Call();
    expect(call.say('Ramesh ke saath 700 roz pe baat pakki hui, das din ka kaam, Borivali')).toEqual([
      'Pakki baat: Ramesh thekedaar, Borivali site, roz ₹700, 10 din ka kaam, aaj se. Sahi hai?',
    ]);
    const saved = call.run('haan');
    expect(saves(saved)[0]).toMatchObject({ kind: 'agreement', rate: 700, plannedDays: 10, agreed: 0, paid: 0, contractorId: 'c_ramesh' });
    expect(said(saved)).toEqual(['Likh liya. Ab har din ka hisaab is baat se milaungi.']);

    // A different wage on a later day is questioned, never silently saved.
    expect(call.say('aaj Ramesh ki site pe kaam kiya 650 tay 200 mile')).toEqual(['Aaj roz 700 ki pakki baat hui thi, abhi 650 bol rahe hain. 650 hi likhun?']);
    expect(call.state.mode).toBe('CONFIRM_SANITY');
  });

  it('fills the agreed rate when the day is said without one', () => {
    const call = new Call();
    call.run('Ramesh ke saath 700 roz pe baat pakki hui');
    call.run('haan');
    expect(call.say('aaj Ramesh ke yahan kaam kiya, kuch nahi mila')).toEqual(['Aaj, Ramesh thekedaar, Borivali site. 700 tay, 0 mile, 700 baaki. Sahi hai?']);
  });

  it('only applies from the day it was made, and goes first in the complaint letter', () => {
    const db = seedDB(TODAY);
    const pact: Entry = {
      id: 'ag1', workerId: db.workers[0].id, contractorId: 'c_ramesh', kind: 'agreement', date: '2026-11-22', agreed: 0, paid: 0,
      transcript: '', confirmed: true, createdAt: '2026-11-22T08:00:00.000Z', rate: 700, plannedDays: 10, site: 'Borivali',
    };
    const entries = [...db.entries, pact];
    expect(agreementFor(entries, 'c_ramesh', '2026-11-21')).toBeUndefined();
    expect(agreementFor(entries, 'c_ramesh', '2026-11-25')?.id).toBe('ag1');
    const letter = buildLetter({ worker: db.workers[0], contractor: db.contractors[0], entries, today: TODAY, code: 'x' }, 'en');
    expect(letter.notes[0]).toBe('On 22 November 2026 the contractor and I agreed on ₹700 a day for 10 days of work. On 2 days I was paid less than this agreed rate.');
    expect(kindLabel(pact, 'hi')).toBe('पक्की बात');
    expect(noteDetail(pact, 'en')).toBe('₹700/day · 10 days · Borivali');
  });
});

describe('mera saal: the year in review', () => {
  it.each(['mera saal', 'mera saal sunao', 'saal bhar ka hisaab sunao', 'माझं वर्ष', 'my year'])('"%s" → YEAR_REVIEW', (t) =>
    expect(parse(t, { contractors: seedDB(TODAY).contractors, today: TODAY }).intent).toBe('YEAR_REVIEW'),
  );

  it('does not take the welfare-board question', () => {
    expect(parse('is saal kitne din kaam kiya?', { contractors: seedDB(TODAY).contractors, today: TODAY }).intent).toBe('WORKDAYS');
  });

  it('counts the last 12 months', () => {
    const db = seedNaka(TODAY);
    const mine = (id: string) => ({ entries: db.entries.filter((e) => e.workerId === id), contractors: db.contractors.filter((c) => c.workerId === id) });
    const raju = mine(db.workers[0].id);
    const y = yearReview(raju.entries, raju.contractors, TODAY, 864);
    expect(y).toMatchObject({ days: 98, owed: 2400, contractors: 4, sites: 4, top: { name: 'Prakash', days: 62 } });
    expect(y.earned).toBeGreaterThan(y.received);
    expect(wallBricks(raju.entries, TODAY)).toHaveLength(98);
  });

  it('tells the story by voice and opens the cards', () => {
    const call = new Call();
    const effects = call.run('mera saal');
    expect(effects).toContainEqual({ type: 'openYear' });
    expect(said(effects)[0]).toBe('Aapka saal: 4 din kaam, ₹2,600 kamaye. Sabse zyada Ramesh ke saath, 3 din. ₹1,200 abhi bhi baaki hai. Aapki deewar 4 eent ki hai.');
  });
});

describe('the evening reminder', () => {
  it('knows whether anything was logged on a day', () => {
    const db = seedDB(TODAY);
    expect(loggedOn(db.entries, '2026-11-25')).toBe(true);
    expect(loggedOn(db.entries, TODAY)).toBe(false);
    const noWork: Entry = { id: 'n1', workerId: 'w', contractorId: '', kind: 'nowork', date: TODAY, agreed: 0, paid: 0, transcript: '', confirmed: true, createdAt: `${TODAY}T09:00:00.000Z` };
    expect(loggedOn([...db.entries, noWork], TODAY)).toBe(true);
  });

  it('waits until the next 7 pm', () => {
    const at = (h: number, m = 0) => new Date(2026, 10, 27, h, m, 0, 0);
    expect(msUntil(REMIND_HOUR, at(18, 30))).toBe(30 * 60 * 1000);
    expect(msUntil(REMIND_HOUR, at(19, 0))).toBe(24 * 60 * 60 * 1000);
    expect(msUntil(REMIND_HOUR, at(20, 0))).toBe(23 * 60 * 60 * 1000);
  });

  it('has a line in every language', () => {
    for (const l of ['hi', 'mr', 'en'] as const) expect(REMIND_TEXT[l].body.length).toBeGreaterThan(10);
  });
});
