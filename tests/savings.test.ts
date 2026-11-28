// The gullak: a savings goal, money put aside, the nudge after a payment, and privacy.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { activeGoal, goalProgress, savedTotal } from '@/lib/savings';
import { festivalSaid, nextFestivalDate } from '@/lib/festivals';
import { balances } from '@/lib/money';
import { buildLetter } from '@/lib/letter';
import { checkEntry, saveEntry } from '@/lib/store/actions';
import type { Entry, Lang } from '@/lib/types';

const TODAY = '2026-11-27';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : [])).join(' ');
const saved = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));

function call(lang: Lang = 'hi') {
  const db = seedDB(TODAY);
  let state: DialogState = reduce(initialState(), {
    type: 'START', phone: DEMO_PHONE, today: TODAY, lang, worker: db.workers[0], contractors: db.contractors, entries: db.entries, drafts: [],
  }).state;
  let n = 10;
  return {
    db,
    get state() {
      return state;
    },
    run(text: string): Effect[] {
      const r = reduce(state, { type: 'UTTERANCE', text, confidence: 0.9, now: `${TODAY}T10:00:${n++}.000Z` });
      state = r.state;
      return r.effects;
    },
  };
}

describe('festivals', () => {
  it('finds the next festival day from published calendars', () => {
    expect(nextFestivalDate('diwali', TODAY)).toBe('2027-10-29');
    expect(nextFestivalDate('diwali', '2026-11-01')).toBe('2026-11-08');
    expect(nextFestivalDate('christmas', TODAY)).toBe('2026-12-25');
    expect(nextFestivalDate('nope', TODAY)).toBeUndefined();
  });
  it('knows festival words, with Marathi suffixes, but not look-alikes', () => {
    expect(festivalSaid('दिवाळीपर्यंत')).toBe('diwali');
    expect(festivalSaid('Diwali')).toBe('diwali');
    expect(festivalSaid('holiday')).toBeUndefined();
    expect(festivalSaid('id')).toBeUndefined();
  });
});

describe('parsing', () => {
  const p = (t: string) => parse(t, { contractors: [], today: TODAY });
  it.each([
    ['Diwali tak 5000 bachane hain', 'GOAL_SET', { amount: 5000, label: 'diwali', dueDate: '2027-10-29' }],
    ['दिवाळीपर्यंत 5000 वाचवायचे आहेत', 'GOAL_SET', { amount: 5000, label: 'diwali' }],
    ['I want to save 5000 by Diwali', 'GOAL_SET', { amount: 5000, label: 'diwali' }],
    ['31 December tak 3000 bachane hain', 'GOAL_SET', { amount: 3000, dueDate: '2026-12-31' }],
    ['aaj 200 bachaye', 'SAVE', { amount: 200 }],
    ['gullak mein 300 daale', 'SAVE', { amount: 300 }],
    ['आज 200 वाचवले', 'SAVE', { amount: 200 }],
    ['saved 200 today', 'SAVE', { amount: 200 }],
    ['gullak se 100 nikale', 'SAVE', { amount: 100, withdraw: true }],
    ['gullak mein kitna hai?', 'GOAL_STATUS', {}],
    ['बचतीत किती आहे', 'GOAL_STATUS', {}],
    ['how much have I saved', 'GOAL_STATUS', {}],
  ])('%s → %s', (text, intent, fields) => {
    const r = p(text);
    expect(r.intent).toBe(intent);
    expect(r.fields).toMatchObject(fields);
  });
  it('leaves wages alone', () => {
    expect(p('Ramesh ne 500 diye').intent).toBe('LOG_PAYMENT');
  });
});

describe('progress', () => {
  const e = (id: string, kind: Entry['kind'], amount: number, extra: Partial<Entry> = {}): Entry => ({
    id, workerId: 'w', contractorId: '', kind, date: TODAY, agreed: 0, paid: 0, transcript: '', confirmed: true, createdAt: `${TODAY}T10:00:0${id.length}Z`, amount, ...extra,
  });
  it('adds money in, takes money out, and paces the rest', () => {
    const entries = [e('g', 'goal', 1000, { dueDate: '2026-12-27', label: 'diwali' }), e('s1', 'saving', 300), e('s22', 'saving', 100, { withdraw: true })];
    expect(savedTotal(entries)).toBe(200);
    expect(goalProgress(entries, TODAY)).toMatchObject({ saved: 200, left: 800, daysLeft: 30, perDay: 30, reached: false });
  });
  it('a new goal replaces the old one', () => {
    const entries = [e('g', 'goal', 1000), e('g22', 'goal', 3000)];
    expect(activeGoal(entries)?.amount).toBe(3000);
  });
  it('is sealed by the store with no contractor, and can be undone', () => {
    const db = seedDB(TODAY);
    const w = db.workers[0];
    const s = saveEntry(db, w, { ...e('s_store', 'saving', 200), workerId: w.id, contractorId: 'c_anything' });
    expect(typeof s).not.toBe('string');
    expect(s).toMatchObject({ kind: 'saving', contractorId: '', amount: 200 });
    expect((s as Entry).hash).toBeTruthy();
    const undo = saveEntry(db, w, { ...e('v_store', 'void', 0), workerId: w.id, kind: 'void', voids: 's_store', amount: undefined });
    expect(typeof undo).not.toBe('string');
    expect(savedTotal(db.entries.filter((x) => x.workerId === w.id))).toBe(0);
  });
  it('validates like any sealed note', () => {
    expect(checkEntry(e('s', 'saving', 200))).toBeUndefined();
    expect(checkEntry(e('s', 'saving', 0))).toBe('a goal or saving needs an amount');
    expect(checkEntry(e('g', 'goal', 500, { label: 'Diwali!!' }))).toBe('label must be a short word');
  });
});

describe('the call', () => {
  it('sets a goal with the pace, and saves money with what is left', () => {
    const c = call();
    const goal = c.run('Diwali tak 5000 bachane hain');
    expect(saved(goal)[0]).toMatchObject({ kind: 'goal', amount: 5000, label: 'diwali', contractorId: '' });
    expect(said(goal)).toContain('Diwali tak ₹5,000 bachane hain. Yaani 336 din mein roz kareeb ₹20');
    expect(said(c.run('aaj 200 bachaye'))).toContain('ab ₹200 jama hain. Galti ho to hatao boliye. Diwali ke liye ₹4,800 aur chahiye');
  });
  it('refuses to take out more than is in the gullak', () => {
    const c = call();
    c.run('aaj 200 bachaye');
    const out = c.run('gullak se 1000 nikale');
    expect(saved(out)).toEqual([]);
    expect(said(out)).toContain('Gullak mein abhi ₹200 hi hain');
  });
  it('mentions the gullak after a payment, once per call', () => {
    const c = call();
    c.run('Diwali tak 5000 bachane hain');
    c.run('Ramesh ne 500 diye');
    expect(said(c.run('haan'))).toContain('Diwali ke liye gullak mein ₹5,000 aur chahiye');
    c.run('Suresh ne 100 diye');
    expect(said(c.run('haan'))).not.toContain('gullak');
  });
  it('does not mention it on a day something was already put aside', () => {
    const c = call();
    c.run('Diwali tak 5000 bachane hain');
    c.run('aaj 200 bachaye');
    c.run('Ramesh ne 500 diye');
    expect(said(c.run('haan'))).not.toContain('gullak');
  });
  it('reaches the goal, in English and Marathi', () => {
    const en = call('en');
    en.run('I want to save 5000 by Diwali');
    expect(said(en.run('saved 5000 today'))).toContain('Goal reached! ₹5,000 saved for Diwali');
    const mr = call('mr');
    mr.run('दिवाळीपर्यंत 5000 वाचवायचे आहेत');
    expect(said(mr.run('बचतीत किती आहे'))).toContain('Diwalisathi ajun ₹5,000 havet');
  });

  it('stays private: no wage balance changes, and nothing reaches the letter', () => {
    const c = call();
    const before = balances(c.state.entries, c.state.contractors).total;
    c.run('Diwali tak 5000 bachane hain');
    c.run('aaj 200 bachaye');
    expect(balances(c.state.entries, c.state.contractors).total).toBe(before);
    const ramesh = c.state.contractors.find((x) => x.name === 'Ramesh')!;
    const letter = JSON.stringify(buildLetter({ worker: c.db.workers[0], contractor: ramesh, entries: c.state.entries, today: TODAY, code: 'MH-TEST-0000' }, 'hi'));
    expect(letter).not.toMatch(/गुल्लक|gullak|बचा/);
  });
});
