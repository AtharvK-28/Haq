// The call meets the worker where they are: yesterday's day offered again, new workers guided one
// question at a time, silence or a garbled first try turned into guidance, and a whole sentence
// accepted at every question. Every save still waits for "haan".
import { describe, expect, it } from 'vitest';
import { initialState, reduce, EXAMPLE_UNTIL, GUIDED_UNTIL, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { addDays } from '@/lib/parser';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';
let tick = 0;
const now = () => `2026-11-27T13:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;
const db = seedDB(TODAY);
const raju = db.workers[0];

function said(effects: Effect[]): string[] {
  return effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
}

const work = (date: string, over: Partial<Entry> = {}): Entry => ({
  id: `w_${date}_${Math.random().toString(36).slice(2, 6)}`, workerId: raju.id, contractorId: 'c_ramesh', kind: 'work', date, site: 'Borivali',
  agreed: 650, paid: 650, transcript: 't', confirmed: true, createdAt: `${date}T10:00:00.000Z`, ...over,
});

class Call {
  state: DialogState;
  log: Effect[];
  constructor(entries: Entry[] = db.entries) {
    const step = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, worker: raju, contractors: db.contractors, entries, drafts: [] });
    this.state = step.state;
    this.log = step.effects;
  }
  send(ev: DialogEvent): Effect[] {
    const step = reduce(this.state, ev);
    this.state = step.state;
    this.log.push(...step.effects);
    return step.effects;
  }
  say(text: string, confidence = 0.9): string[] {
    return said(this.send({ type: 'UTTERANCE', text, confidence, now: now() }));
  }
  silent(seconds: number): Effect[] {
    return this.send({ type: 'SILENCE', seconds, now: now() });
  }
  saves(): Entry[] {
    return this.log.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));
  }
}

describe('same as last time', () => {
  it('offers yesterday, and "haan" + the money received is the whole entry', () => {
    const call = new Call();
    expect(said(call.log).at(-1)).toBe('Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?');
    expect(call.state.mode).toBe('CONFIRM_REPEAT');
    expect(call.say('haan')).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
    expect(call.say('do sau')).toEqual(['Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?']);
    expect(call.saves()).toHaveLength(0);
    call.say('haan');
    expect(call.saves()[0]).toMatchObject({ kind: 'work', contractorId: 'c_ramesh', site: 'Borivali', date: TODAY, agreed: 650, paid: 200, confirmed: true });
  });

  it('"haan, 200 mile" in one go goes straight to the read-back', () => {
    const call = new Call();
    expect(call.say('haan, 200 mile')).toEqual(['Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?']);
  });

  it('a different wage said with it is taken', () => {
    const call = new Call();
    expect(call.say('700 tay tha, 300 mile')[0]).toBe('Aaj, Ramesh thekedaar, Borivali site. 700 tay, 300 mile, 400 baaki. Sahi hai?');
  });

  it('the yes/no buttons answer it too', () => {
    const call = new Call();
    expect(said(call.send({ type: 'BUTTON', value: 'yes', now: now() }))).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
  });

  it('"nahi" turns into one question at a time', () => {
    const call = new Call();
    expect(call.say('nahi')).toEqual(['Theek hai, ek-ek karke poochhti hoon.', 'Kis thekedaar ke paas kaam kiya?']);
    expect(call.say('Suresh')).toEqual(['Kitne paise tay hue?']);
  });

  it('any other sentence is handled as itself', () => {
    expect(new Call().say('Suresh ki site pe kaam kiya 600 tay 100 mile')[0]).toBe('Aaj, Suresh thekedaar, Andheri site. 600 tay, 100 mile, 500 baaki. Sahi hai?');
    expect(new Call().say('Ramesh ka kitna baaki hai')[0]).toContain('₹900');
    expect(new Call().say('pichhli entry hatao')[0]).toMatch(/^Aakhri entry: /);
    const off = new Call();
    off.say('aaj kaam nahi mila');
    expect(off.saves().some((e) => e.kind === 'work')).toBe(false);
  });

  it('a garbled answer or silence asks the same question again', () => {
    const call = new Call();
    expect(call.say('asdf qwer')).toEqual(['Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?']);
    expect(said(call.silent(6))).toEqual(['Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?']);
  });

  it('hanging up on the offer keeps no half-made draft', () => {
    const call = new Call();
    const end = call.send({ type: 'HANGUP', now: now() });
    expect(end.some((e) => e.type === 'saveDraft')).toBe(false);
  });

  it('is not offered once today is logged, or when the last day is older than three days', () => {
    expect(new Call([...db.entries, work(TODAY)]).state.mode).toBe('AWAIT_COMMAND');
    const old = Array.from({ length: 12 }, (_, i) => work(addDays(TODAY, -10 - i)));
    expect(new Call(old).state.mode).toBe('AWAIT_COMMAND');
  });

  it('comes after the start-of-call questions are answered', () => {
    // 20 days unpaid: the complaint-letter question comes first, then yesterday is offered.
    const call = new Call([work(addDays(TODAY, -20), { paid: 0 }), work(addDays(TODAY, -1), { paid: 0 })]);
    expect(call.state.mode).toBe('CONFIRM_ASK');
    const after = call.say('nahi');
    expect(after.at(-1)).toBe('Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?');
    expect(call.state.mode).toBe('CONFIRM_REPEAT');
  });

  it('after a half day or piece work, asks the wage instead of assuming it', () => {
    const call = new Call([work(addDays(TODAY, -1), { half: true, agreed: 325 })]);
    expect(said(call.log).at(-1)).toBe('Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site?');
    expect(call.say('haan')).toEqual(['Kitne paise tay hue?']);
  });
});

describe('new workers are guided', () => {
  it(`asks one thing at a time until ${GUIDED_UNTIL} days are saved`, () => {
    const call = new Call([]);
    expect(said(call.log)).toEqual(['Namaste Raju ji. Aaj ka hisaab ek-ek karke likhte hain.', 'Kis thekedaar ke paas kaam kiya?']);
    expect(call.state.mode).toBe('ASK_FIELD');
    expect(call.say('Ramesh')).toEqual(['Kitne paise tay hue?']);
    expect(call.say('650')).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
    expect(call.say('200')[0]).toBe('Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?');
  });

  it('a whole sentence answers every question at once', () => {
    const call = new Call([]);
    expect(call.say('Ramesh ki site pe kaam kiya 650 tay 200 mile')).toEqual(['Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?']);
  });

  it('something else said instead is handled as itself', () => {
    expect(new Call([]).say('Ramesh ne 500 diye')[0]).toContain('Ramesh thekedaar se 500 mile');
    const q = new Call([]);
    const reply = q.say('kul kitna baaki hai');
    expect(reply.at(-1)).toBe('Kis thekedaar ke paas kaam kiya?'); // answered, then the question again
  });

  it('hanging up before saying anything keeps no draft', () => {
    const call = new Call([]);
    expect(call.send({ type: 'HANGUP', now: now() }).some((e) => e.type === 'saveDraft')).toBe(false);
  });

  it(`with a few days saved (under ${EXAMPLE_UNTIL}), the opening gives an example in their own words`, () => {
    const some = Array.from({ length: 5 }, (_, i) => work(addDays(TODAY, -10 - i)));
    expect(said(new Call(some).log)[0]).toBe('Namaste Raju ji. Aaj ka hisaab ek saath boliye, jaise: Ramesh ke yahan kaam kiya, 650 tay, 200 mile.');
  });
});

describe('trouble at the opening means guidance, not a hang-up', () => {
  const plain = () => new Call([...db.entries, work(TODAY)]);

  it('silence asks one thing at a time, asks again, and only then ends', () => {
    const call = plain();
    expect(said(call.silent(6))).toEqual(['Koi baat nahi, ek-ek karke poochhti hoon.', 'Kis thekedaar ke paas kaam kiya?']);
    const again = call.silent(15);
    expect(said(again)).toEqual(['Kis thekedaar ke paas kaam kiya?']);
    expect(again).not.toContainEqual({ type: 'endSession' });
    const end = call.silent(15);
    expect(said(end)).toEqual(['Phir se call kariye. Namaste.']);
    expect(end.some((e) => e.type === 'saveDraft')).toBe(false);
  });

  it('a first try that isn\'t understood starts the questions at once', () => {
    const call = plain();
    expect(call.say('asdf qwer')).toEqual(['Koi baat nahi, ek-ek karke poochhti hoon.', 'Kis thekedaar ke paas kaam kiya?']);
  });

  it('partway through a guided entry, a long silence still keeps what was said', () => {
    const call = new Call([]);
    call.say('Ramesh');
    call.silent(15); // asked again once
    const end = call.silent(15);
    const kept = end.find((e) => e.type === 'saveDraft');
    expect(kept?.type === 'saveDraft' && kept.draft.contractorId).toBe('c_ramesh');
  });
});
