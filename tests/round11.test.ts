// Hisaab milao: the contractor's number against the sealed record.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { reconcile } from '@/lib/reconcile';
import type { Entry, Lang } from '@/lib/types';

const TODAY = '2026-11-27';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));

class Call {
  state: DialogState;
  n = 0;
  constructor(lang: Lang = 'hi') {
    const db = seedDB(TODAY);
    this.state = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, lang, worker: db.workers[0], contractors: db.contractors, entries: db.entries, drafts: [] }).state;
  }
  run(text: string): Effect[] {
    const r = reduce(this.state, { type: 'UTTERANCE', text, confidence: 0.9, now: `${TODAY}T12:00:${String(this.n++).padStart(2, '0')}.000Z` });
    this.state = r.state;
    return r.effects;
  }
  say(text: string): string {
    return said(this.run(text)).join(' ');
  }
}

describe('parsing the contractor’s claim', () => {
  const db = seedDB(TODAY);
  const p = (t: string) => parse(t, { contractors: db.contractors, today: TODAY });
  it.each([
    ['Ramesh bol raha hai sirf 500 baaki hai', 500],
    ['Ramesh kehta hai 650 hi baaki hai', 650],
    ['रमेश म्हणतो फक्त पाचशे बाकी', 500],
    ['Ramesh says I am owed only 450', 450],
  ])('%s → RECONCILE', (text, amount) => {
    const r = p(text);
    expect(r.intent).toBe('RECONCILE');
    expect(r.fields.contractor).toBe('Ramesh');
    expect(r.fields.amount).toBe(amount);
  });
  it('leaves balance questions and promises alone', () => {
    expect(p('Ramesh ka kitna baaki hai?').intent).toBe('ASK_BALANCE');
    expect(p('Ramesh ne bola shanivar ko 500 dega').intent).toBe('PROMISE');
  });
});

describe('reconcile()', () => {
  const db = seedDB(TODAY);
  const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
  it('lays out the unpaid days and finds the one missing from his count', () => {
    const r = reconcile(db.entries, ramesh.id, 650);
    expect(r.mine).toBe(900);
    expect(r.diff).toBe(250);
    expect(r.days.map((d) => d.left)).toEqual([250, 650]);
    expect(r.missing?.map((d) => d.left)).toEqual([250]);
  });
  it('gives no guess when no set of days adds up to the gap', () => {
    expect(reconcile(db.entries, ramesh.id, 500).missing).toBeUndefined();
  });
  it('finds several days together', () => {
    const w = (id: string, date: string, amount: number): Entry =>
      ({ id, workerId: 'w', contractorId: 'c', kind: 'work', date, agreed: amount, paid: 0, transcript: '', confirmed: true, createdAt: `${date}T10:00:00Z` });
    const entries = [w('a', '2026-11-01', 300), w('b', '2026-11-02', 450), w('c', '2026-11-03', 700), w('d', '2026-11-04', 500)];
    const r = reconcile(entries, 'c', 1950 - 750);
    expect(r.mine).toBe(1950);
    expect(r.missing?.map((d) => d.date)).toEqual(['2026-11-01', '2026-11-02']);
  });
});

describe('the call', () => {
  it('explains the gap and offers the complaint letter', () => {
    const c = new Call();
    const out = c.say('Ramesh kehta hai 650 hi baaki hai');
    expect(out).toContain('₹900 baaki');
    expect(out).toContain('23 Nov ka ₹250');
    expect(out).toContain('₹250 ka fark');
    expect(out).toContain('Shayad 23 Nov ka din unke hisaab mein nahi hai');
    expect(out).toContain('Shikayat patra banaun?');
    expect(c.state.mode).toBe('CONFIRM_ASK');
    const yes = c.run('haan');
    expect(yes.some((e) => e.type === 'openComplaint')).toBe(true);
    expect(yes.some((e) => e.type === 'saveEntry')).toBe(false);
  });
  it('"nahi" keeps things as they are', () => {
    const c = new Call();
    c.say('Ramesh bol raha hai sirf 500 baaki hai');
    const no = c.run('nahi');
    expect(no.some((e) => e.type === 'openComplaint')).toBe(false);
    expect(said(no).join(' ')).toContain('seal');
  });
  it('says when the numbers match, and when his is higher', () => {
    expect(new Call().say('Ramesh bol raha hai 900 baaki hai')).toContain('hisaab milta hai');
    expect(new Call().say('Ramesh bol raha hai 1000 baaki hai')).toContain('jo zyada hai');
  });
  it('works in Marathi and English', () => {
    expect(new Call('mr').say('रमेश म्हणतो फक्त पाचशे बाकी')).toContain('Takrar arja banvu ka?');
    expect(new Call('en').say('Ramesh says I am owed only 650')).toContain('Probably 23 Nov is missing');
  });
});
