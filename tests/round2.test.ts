import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, isPinMode, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { overdue, unpaidSince } from '@/lib/money';
import { verifyChain, sealEntry } from '@/lib/chain';
import { buildLetter } from '@/lib/letter';
import { maskPhone, parseCode, verifyCode } from '@/lib/verify';
import type { Lang, ParseContext } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx: ParseContext = { contractors: db.contractors, today: TODAY };
let tick = 0;
const now = () => `2026-11-27T12:${String(Math.floor(tick / 60) % 60).padStart(2, '0')}:${String(tick++ % 60).padStart(2, '0')}.000Z`;
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));

class Call {
  state: DialogState;
  log: Effect[];
  constructor(lang: Lang = 'hi', locked = false) {
    const d = seedDB(TODAY);
    const step = reduce(initialState(), {
      type: 'START', phone: DEMO_PHONE, today: TODAY, lang, worker: d.workers[0],
      contractors: locked ? [] : d.contractors, entries: locked ? [] : d.entries, drafts: [], locked,
    });
    this.state = step.state;
    this.log = step.effects;
  }
  send(ev: DialogEvent): Effect[] {
    const step = reduce(this.state, ev);
    this.state = step.state;
    this.log.push(...step.effects);
    return step.effects;
  }
  say(text: string): string[] {
    return said(this.send({ type: 'UTTERANCE', text, confidence: 0.9, now: now() }));
  }
}

describe('overdue-wage nudges', () => {
  it('pays the oldest days first and finds the oldest unpaid day', () => {
    expect(unpaidSince(db.entries, 'c_suresh')).toBe('2026-11-18');
    expect(unpaidSince(db.entries, 'c_ramesh')).toBe('2026-11-23');
  });

  it('lists contractors unpaid for 7+ days', () => {
    expect(overdue(db.entries, db.contractors, TODAY)).toEqual([{ contractorId: 'c_suresh', balance: 300, days: 9 }]);
  });

  it('reminds the worker at the start of the call', () => {
    expect(said(new Call().log)).toContain('Yaad dila doon: Suresh ka ₹300 nau din se baaki hai.');
  });
});

describe('English', () => {
  it('parses English sentences', () => {
    expect(parse('I worked for Ramesh at Borivali site, 650 agreed, 200 received', ctx)).toMatchObject({
      intent: 'LOG_WORK', fields: { contractor: 'Ramesh', site: 'Borivali', agreed: 650, paid: 200 },
    });
    expect(parse('Ramesh paid 500', ctx)).toMatchObject({ intent: 'LOG_PAYMENT', fields: { contractor: 'Ramesh', paid: 500 } });
    expect(parse('got 300 from Suresh', ctx)).toMatchObject({ intent: 'LOG_PAYMENT', fields: { contractor: 'Suresh', paid: 300 } });
    expect(parse('how much does Ramesh owe me?', ctx)).toMatchObject({ intent: 'ASK_BALANCE', fields: { contractor: 'Ramesh' } });
    expect(parse('make a record', ctx).intent).toBe('MAKE_RECORD');
    expect(parse('yes', ctx).intent).toBe('CONFIRM_YES');
    expect(parse('not 650, 600', { ...ctx, expect: 'confirm', draft: { kind: 'work', agreed: 650, paid: 200 } }).fields.correction).toEqual({ field: 'agreed', from: 650, to: 600 });
    expect(parse('my name is Sunita', { ...ctx, onboarding: true }).fields.name).toBe('Sunita');
    expect(parse('three days work for Ramesh, 650 per day, 800 received', ctx).fields).toMatchObject({ days: 3, agreed: 650, paid: 800 });
  });

  it('replies in English and speaks the English line', () => {
    const call = new Call('en');
    expect(said(call.log)).toEqual([
      'Hello Raju.',
      'A reminder: Suresh has owed you ₹300 for nine days.',
      'Did you work for Ramesh again today, Borivali site, 650 agreed?',
    ]);
    expect(call.say('I worked for Ramesh at Borivali site, 650 agreed, 200 received')).toEqual([
      'Today, contractor Ramesh, Borivali site. 650 agreed, 200 received, 450 pending. Is that right?',
    ]);
    const speak = call.log.at(-2);
    expect(speak?.type === 'speak' && speak.lang).toBe('en');
    expect(call.say('yes')).toEqual(['Saved. Ramesh owes you ₹1,350 in total.']);
    expect(call.say('Ramesh paid 500')[0]).toBe('Today, 500 received from Ramesh. Ramesh now owes ₹850. Is that right?');
  });
});

describe('complaint letter by voice', () => {
  it.each(['Ramesh ki shikayat banao', 'रमेश की शिकायत बनाओ', 'रमेशची तक्रार अर्ज बनवा', 'make a complaint letter about Ramesh'])('"%s" is COMPLAINT', (t) => {
    const r = parse(t, ctx);
    expect(r.intent).toBe('COMPLAINT');
    expect(r.fields.contractor).toBe('Ramesh');
  });

  it('opens the letter for the named contractor, or the one owing most', () => {
    const call = new Call();
    const effects = call.send({ type: 'UTTERANCE', text: 'Suresh ki shikayat banao', confidence: 0.9, now: now() });
    expect(effects).toContainEqual({ type: 'openComplaint', contractorId: 'c_suresh' });
    expect(said(effects)[0]).toContain('Suresh thekedaar ke khilaaf shikayat patra bana diya');
    expect(call.send({ type: 'UTTERANCE', text: 'shikayat patra banao', confidence: 0.9, now: now() })).toContainEqual({ type: 'openComplaint', contractorId: 'c_ramesh' });
  });

  it('builds the letter from the sealed record', () => {
    const letter = buildLetter(
      { worker: db.workers[0], contractor: db.contractors[0], entries: db.entries, today: TODAY, code: 'MH-1234-ABCD' },
      'hi',
    );
    expect(letter.subject).toContain('बकाया मज़दूरी');
    expect(letter.totals).toEqual({ days: 3, earned: 1900, received: 1000, owed: 900, oldestDays: 4 });
    expect(letter.paragraphs.join(' ')).toContain('₹900');
    expect(letter.paragraphs.join(' ')).toContain('MH-1234-ABCD');
    expect(buildLetter({ worker: db.workers[0], contractor: db.contractors[1], entries: db.entries, today: TODAY, code: 'x' }, 'en').paragraphs[0]).toContain('contractor Suresh');
  });
});

describe('voice PIN', () => {
  it('reads four digits however they are spoken', () => {
    for (const t of ['char saat do ek', '4721', '47 21', 'चार सात दो एक', 'four seven two one']) {
      expect(parse(t, { ...ctx, expect: 'pin' }).fields.pin).toBe('4721');
    }
    expect(parse('char saat', { ...ctx, expect: 'pin' }).fields.pin).toBeUndefined();
  });

  it('a locked call asks for the PIN, checks it with the server, then greets', () => {
    const call = new Call('hi', true);
    expect(said(call.log)).toEqual(['Namaste Raju ji. Apna chaar ankon ka PIN boliye.']);
    expect(call.say('char saat')).toEqual(['Chaar ank boliye, jaise: chaar saat do ek.']);
    const check = call.send({ type: 'UTTERANCE', text: 'char saat do ek', confidence: 0.9, now: now() });
    expect(check).toEqual([{ type: 'unlock', pin: '4721' }]);
    expect(isPinMode(call.state)).toBe(true);
    expect(call.say('Ramesh ka kitna baaki')).toEqual([]); // ignored while checking
    expect(said(call.send({ type: 'PIN_REJECTED', lockedOut: false }))).toEqual(['PIN galat hai. Phir se boliye.']);
    call.say('4 7 2 1');
    const d = seedDB(TODAY);
    expect(said(call.send({ type: 'UNLOCKED', contractors: d.contractors, entries: d.entries, drafts: [] }))[0]).toBe('Namaste Raju ji.');
    expect(call.say('Ramesh ka kitna baaki hai')[0]).toContain('₹900');
  });

  it('ends the call after too many wrong PINs', () => {
    const call = new Call('hi', true);
    call.say('1111');
    const end = call.send({ type: 'PIN_REJECTED', lockedOut: true });
    expect(said(end)).toEqual(['Kai baar galat PIN. Thodi der baad call kariye.']);
    expect(end).toContainEqual({ type: 'endSession' });
  });

  it('sets a new PIN by saying it twice', () => {
    const call = new Call();
    expect(parse('PIN lagao', ctx).intent).toBe('SET_PIN');
    expect(call.say('PIN lagao')).toEqual(['Naya chaar ankon ka PIN boliye. Ise kisi ko mat bataiye.']);
    expect(call.say('1 2 3 4')).toEqual(['Pakka karne ke liye wahi PIN phir se boliye.']);
    expect(call.say('1 2 3 5')).toEqual(['Dono PIN alag hain. Naya PIN phir se boliye.']);
    call.say('ek do teen char');
    const done = call.send({ type: 'UTTERANCE', text: '1234', confidence: 0.9, now: now() });
    expect(done).toContainEqual({ type: 'setPin', pin: '1234' });
    expect(call.state.pendingPin).toBeUndefined();
    // The PIN is never spoken back
    expect(call.log.some((e) => e.type === 'speak' && /1234|1 2 3 4/.test(e.text.roman))).toBe(false);
  });
});

describe('verify a shared record', () => {
  it('parses codes from a pasted message', () => {
    expect(parseCode('Verification code: MH-EB3A-40E6 (chain intact)')).toBe('eb3a40e6');
    expect(parseCode('mh eb3a 40e6')).toBe('eb3a40e6');
    expect(parseCode('hello')).toBeNull();
    expect(maskPhone('+919800000001')).toBe('+91 ••••• •0001');
  });

  it('summarises the record as it stood when shared, and notices later entries', () => {
    const d = seedDB(TODAY);
    const code = verifyChain(d.entries).code;
    const later = sealEntry({ ...d.entries[0], id: 'e_later', createdAt: '2026-11-27T13:00:00.000Z', hash: undefined, prevHash: undefined }, d.entries);
    const r = verifyCode({ ...d, entries: [...d.entries, later] }, parseCode(code) ?? '');
    expect(r).toMatchObject({ found: true, ok: true, intactNow: true, entries: 5, laterEntries: 1, total: 1200 });
    expect(r.worker).toEqual({ name: 'Raju', phone: '+91 ••••• •0001' });
    expect(verifyCode(d, 'deadbeef').found).toBe(false);
  });

  it('reports a record that was changed after sharing', () => {
    const d = seedDB(TODAY);
    const code = parseCode(verifyChain(d.entries).code) ?? '';
    const tampered = d.entries.map((e) => (e.id === 'e_seed_2' ? { ...e, agreed: 900 } : e));
    expect(verifyCode({ ...d, entries: tampered }, code)).toMatchObject({ found: true, ok: false });
  });
});
