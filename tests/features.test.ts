import { describe, expect, it } from 'vitest';
import { parse, wordsToNumber } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { sealAll, sealEntry, sha256, verifyChain } from '@/lib/chain';
import { balanceFor } from '@/lib/money';
import type { Entry, Lang, ParseContext } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx: ParseContext = { contractors: db.contractors, today: TODAY };
let tick = 0;
const now = () => `2026-11-27T11:${String(Math.floor(tick / 60) % 60).padStart(2, '0')}:${String(tick++ % 60).padStart(2, '0')}.000Z`;

function said(effects: Effect[]): string[] {
  return effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
}

class Call {
  state: DialogState;
  log: Effect[];
  constructor(lang: Lang = 'hi') {
    const d = seedDB(TODAY);
    const step = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, lang, worker: d.workers[0], contractors: d.contractors, entries: d.entries, drafts: [] });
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
  saves(): Entry[] {
    return this.log.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));
  }
}

describe('repeat ("phir se boliye")', () => {
  it.each(['phir se boliye', 'dobara', 'फिर से बोलिए', 'kya bola?', 'पुन्हा सांगा'])('"%s" is REPEAT', (t) => {
    expect(parse(t, ctx).intent).toBe('REPEAT');
  });

  it('repeats the last read-back, not the retry prompt', () => {
    const call = new Call();
    const readBack = call.say('Ramesh ki site pe kaam kiya 650 tay 200 mile');
    call.say('asdf qwer'); // a failure in between
    expect(call.say('phir se boliye')).toEqual(readBack);
    expect(call.state.mode).toBe('CONFIRMING');
  });
});

describe('undo by voice (append-only)', () => {
  it.each(['pichhli entry hatao', 'galti ho gayi, hata do', 'आखिरी एंट्री हटाओ', 'शेवटची नोंद काढून टाका'])('"%s" is UNDO', (t) => {
    expect(parse(t, ctx).intent).toBe('UNDO');
  });

  it('asks first, then cancels the last entry with a void entry', () => {
    const call = new Call();
    call.say('Ramesh ki site pe kaam kiya 650 tay 200 mile');
    call.say('haan');
    expect(call.say('pichhli entry hatao')).toEqual(['Aakhri entry: Aaj, Ramesh, 650 tay, 200 mile. Hata doon?']);
    expect(call.say('haan')).toEqual(['Hata di. Ramesh ka kul baaki ₹900.']);
    const v = call.saves().at(-1);
    expect(v).toMatchObject({ kind: 'void', voids: call.saves()[0].id, confirmed: true });
    expect(balanceFor(call.state.entries, 'c_ramesh').balance).toBe(900);
  });

  it('keeps the entry on "nahi"', () => {
    const call = new Call();
    call.say('pichhli entry hatao');
    expect(call.say('nahi')).toEqual(['Theek hai, nahi hatayi.']);
    expect(call.saves()).toHaveLength(0);
  });

  it('"hatao" while confirming drops the draft without saving', () => {
    const call = new Call();
    call.say('Ramesh ne 500 diye');
    expect(call.say('hatao')).toEqual(['Theek hai, yeh entry hata di. Phir se boliye.']);
    expect(call.state.draft).toBeNull();
    expect(call.saves()).toHaveLength(0);
  });
});

describe('spoken summary', () => {
  it('parses the period', () => {
    expect(parse('is hafte ka hisaab sunao', ctx).fields.period).toBe('week');
    expect(parse('is mahine ka hisaab', ctx)).toMatchObject({ intent: 'SUMMARY', fields: { period: 'month' } });
    expect(parse('aaj ka hisaab sunao', ctx).fields.period).toBe('today');
    expect(parse('Ramesh ka hisaab sunao', ctx).fields.contractor).toBe('Ramesh');
    expect(parse('Ramesh ka kitna baaki batao', ctx).intent).toBe('ASK_BALANCE');
  });

  it('reads out the last 7 days', () => {
    const call = new Call();
    expect(call.say('is hafte ka hisaab sunao')).toEqual(['Pichhle 7 din: teen din kaam, ₹1,900 kamaye, ₹1,200 mile. Kul baaki ₹1,200.']);
  });

  it('can be limited to one contractor and to today', () => {
    const call = new Call();
    expect(call.say('Ramesh ka hisaab sunao')[0]).toBe('Ramesh thekedaar, pichhle 7 din: teen din kaam, ₹1,900 kamaye, ₹1,000 mile. Kul baaki ₹900.');
    expect(call.say('aaj ka hisaab sunao')[0]).toBe('Aaj koi kaam darj nahi hai. Kul baaki ₹1,200.');
  });
});

describe('several days at once', () => {
  it('parses a day count, per-day wage and total paid', () => {
    const r = parse('teen din Ramesh ki site pe kaam kiya, roz 650 tay, 500 mile', ctx);
    expect(r.intent).toBe('LOG_WORK');
    expect(r.fields).toMatchObject({ days: 3, agreed: 650, paid: 500, contractor: 'Ramesh' });
  });

  it('understands "kul" totals and "roz" payments', () => {
    expect(parse('teen din kaam kiya Ramesh ki site pe kul 1950 tay', ctx).fields.agreed).toBe(650);
    expect(parse('do din Ramesh ki site pe kaam kiya 650 tay roz 200 mile', ctx).fields).toMatchObject({ days: 2, paidPerDay: true });
  });

  it('"do din pehle" is a date, not a day count', () => {
    const r = parse('do din pehle Ramesh ki site pe kaam kiya 650 tay 200 mile', ctx);
    expect(r.fields).toMatchObject({ date: '2026-11-25', agreed: 650, paid: 200 });
    expect(r.fields.days).toBeUndefined();
  });

  it('reads back the range and saves one entry per day, paying the oldest days first', () => {
    const call = new Call();
    expect(call.say('teen din Ramesh ki site pe kaam kiya, roz 650 tay, 800 mile')).toEqual([
      'Teen din, Parson se Aaj, Ramesh thekedaar, Borivali site. Roz 650 tay, kul ₹1,950. 800 mile, 1,150 baaki. Sahi hai?',
    ]);
    expect(call.say('haan')).toEqual(['Likh liya. Ramesh ka kul baaki ₹2,050.']);
    const saved = call.saves();
    expect(saved.map((e) => [e.date, e.agreed, e.paid])).toEqual([
      ['2026-11-25', 650, 650],
      ['2026-11-26', 650, 150],
      ['2026-11-27', 650, 0],
    ]);
    // Undo removes the whole save, not just the last day
    expect(call.say('pichhli entry hatao')[0]).toContain('Parson–Aaj');
    call.say('haan');
    expect(balanceFor(call.state.entries, 'c_ramesh').balance).toBe(900);
  });
});

describe('Marathi', () => {
  it('parses Marathi work, payment and balance', () => {
    expect(parse('आज रमेश ठेकेदाराकडे बोरीवली साइटवर काम केलं साडे सहाशे ठरले दोनशे मिळाले', ctx).fields).toMatchObject({
      contractor: 'Ramesh', agreed: 650, paid: 200,
    });
    expect(parse('रमेशने पाचशे दिले', ctx)).toMatchObject({ intent: 'LOG_PAYMENT', fields: { contractor: 'Ramesh', paid: 500 } });
    expect(parse('रमेशकडे किती बाकी आहे', ctx)).toMatchObject({ intent: 'ASK_BALANCE', fields: { contractor: 'Ramesh' } });
    expect(parse('हो', ctx).intent).toBe('CONFIRM_YES');
    expect(parse('नाही', ctx).intent).toBe('CONFIRM_NO');
    expect(parse('माझं नाव सुनीता आहे', { ...ctx, onboarding: true }).fields.name).toBe('Sunita');
  });

  it.each<[string, number]>([['साडे सहाशे', 650], ['सातशे', 700], ['दीडशे', 150], ['दोनशे पन्नास', 250]])('%s → %d', (t, n) => {
    expect(wordsToNumber(t)).toBe(n);
  });

  it('replies in Marathi, and switches language mid-call', () => {
    const call = new Call('mr');
    expect(said(call.log)).toEqual([
      'Namaskar Raju ji.',
      'Ek aathvan: Suresh kade ₹300 nau divasanpasun baaki aahe.',
      'Aajhi Ramesh thekedarakade kaam kela, Borivali site, 650 tharle?',
    ]);
    expect(call.say('रमेश ठेकेदाराकडे काम केलं 650 ठरले 200 मिळाले')[0]).toBe(
      'Aaj, Ramesh thekedar, Borivali site. 650 tharle, 200 milale, 450 baaki. Barobar aahe?',
    );
    expect(call.say('हो')).toEqual(['Lihun ghetla. Ramesh kade ekun ₹1,350 baaki.']);
    call.send({ type: 'SET_LANG', lang: 'hi' });
    expect(call.say('Ramesh ka kitna baaki hai')[0]).toBe('Ramesh thekedaar ka kul ₹1,350 baaki hai, teen din ka.');
  });
});

describe('tamper-evident chain', () => {
  it('sha256 matches the standard test vectors', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256('मज़दूरी')).toHaveLength(64);
  });

  it('the seed chain verifies', () => {
    const check = verifyChain(seedDB(TODAY).entries);
    expect(check).toMatchObject({ ok: true, count: 5 });
    expect(check.code).toMatch(/^MH-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });

  it('detects an edited amount, a deleted entry and a reordering', () => {
    const entries = seedDB(TODAY).entries;
    const edited = entries.map((e) => (e.id === 'e_seed_3' ? { ...e, paid: 650 } : e));
    expect(verifyChain(edited)).toMatchObject({ ok: false, brokenAt: 'e_seed_3' });
    expect(verifyChain(entries.filter((e) => e.id !== 'e_seed_2')).ok).toBe(false);
    expect(verifyChain([entries[1], entries[0], ...entries.slice(2)]).ok).toBe(false);
  });

  it('appending keeps it valid and attaching audio does not break it', () => {
    const entries = seedDB(TODAY).entries;
    const next = sealEntry({ ...entries[0], id: 'e_new', createdAt: '2026-11-27T12:00:00.000Z', hash: undefined, prevHash: undefined }, entries);
    const chain = [...entries, { ...next, audioUrl: '/api/audio/e_new.webm' }];
    expect(verifyChain(chain).ok).toBe(true);
    expect(verifyChain(sealAll(chain)).ok).toBe(true);
  });
});
