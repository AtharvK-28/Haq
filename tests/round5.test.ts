// More things a worker can do while talking: promises, advances, cuts, half days, overtime,
// injuries, days without work, questions about the past, fixing a saved entry, language and help by voice.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, duePromises, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, seedNaka, DEMO_PHONE, DEMO_UNION } from '@/lib/seed';
import { unionOverview } from '@/lib/union';
import { buildLetter } from '@/lib/letter';
import { kindLabel, noteDetail } from '@/lib/entryLabel';
import { balanceFor } from '@/lib/money';
import { sealAll, verifyChain } from '@/lib/chain';
import type { Contractor, Entry, Lang, ParseContext } from '@/lib/types';

const TODAY = '2026-11-27'; // a Friday
let tick = 0;
const now = () => `2026-11-27T12:${String(Math.floor(tick / 60) % 60).padStart(2, '0')}:${String(tick++ % 60).padStart(2, '0')}.000Z`;
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const saves = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));

class Call {
  state: DialogState;
  log: Effect[];
  constructor(opts: { lang?: Lang; extra?: Entry[] } = {}) {
    const db = seedDB(TODAY);
    const step = reduce(initialState(), {
      type: 'START', phone: DEMO_PHONE, today: TODAY, lang: opts.lang, worker: db.workers[0],
      contractors: db.contractors, entries: [...db.entries, ...(opts.extra ?? [])], drafts: [],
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

const ctx = (): ParseContext => ({ contractors: seedDB(TODAY).contractors, today: TODAY });

describe('intents for the new voice actions', () => {
  it.each([
    ['Ramesh ne bola shanivar ko 2000 dega', 'PROMISE'],
    ['रमेश ने बोला शनिवार को देगा', 'PROMISE'],
    ['रमेश म्हणाला उद्या देणार', 'PROMISE'],
    ['Ramesh promised to pay 500 on Friday', 'PROMISE'],
    ['Ramesh se 1000 advance liya', 'LOG_PAYMENT'],
    ['Suresh ne 100 kaat liye', 'DEDUCTION'],
    ['सुरेशने 100 कापले', 'DEDUCTION'],
    ['site pe chot lagi', 'INCIDENT'],
    ['aaj kaam nahi mila', 'NO_WORK'],
    ['आज काम मिळालं नाही', 'NO_WORK'],
    ['no work today', 'NO_WORK'],
    ['kal kahan kaam kiya tha?', 'ASK_WHERE'],
    ['काल कुठे काम केलं?', 'ASK_WHERE'],
    ['where did I work yesterday?', 'ASK_WHERE'],
    ['Suresh ne aakhri baar kab diye?', 'ASK_LAST_PAYMENT'],
    ['pichhli paanch entry sunao', 'READ_ENTRIES'],
    ['read my last 2 entries', 'READ_ENTRIES'],
    ['Marathi mein bolo', 'SET_LANG'],
    ['हिंदीत बोला', 'SET_LANG'],
    ['speak English', 'SET_LANG'],
    ['kya kya kar sakte ho?', 'HELP'],
    ['madad', 'HELP'],
  ])('"%s" → %s', (text, intent) => expect(parse(text, ctx()).intent).toBe(intent));

  it('keeps work logs with "nahi mila" money as work', () => {
    expect(parse('aaj Ramesh ke yahan aadha din kaam kiya, kuch nahi mila', ctx()).intent).toBe('LOG_WORK');
    expect(parse('aaj Ramesh ki site pe kaam kiya, 650 tay, kuch nahi mila', ctx()).intent).toBe('LOG_WORK');
  });

  it('reads due dates', () => {
    expect(parse('Ramesh ne bola shanivar ko 2000 dega', ctx()).fields).toMatchObject({ dueDate: '2026-11-28', amount: 2000, contractor: 'Ramesh' });
    expect(parse('Ramesh ne bola agle somvar dega', ctx()).fields.dueDate).toBe('2026-11-30');
    expect(parse('Ramesh ne bola 5 tareekh ko dega', ctx()).fields).toMatchObject({ dueDate: '2026-12-05' });
    expect(parse('Ramesh ne bola 5 tareekh ko dega', ctx()).fields.amount).toBeUndefined();
    expect(parse('Ramesh ne kaha kal dega', ctx()).fields.dueDate).toBe('2026-11-28');
  });

  it('reads overtime and half days', () => {
    const ot = parse('aaj Ramesh ke yahan 650 tay, 2 ghante overtime 150 extra, 200 mile', ctx()).fields;
    expect(ot).toMatchObject({ agreed: 650, overtime: 150, hours: 2, paid: 200 });
    expect(parse('aaj aadha din kaam kiya Ramesh ke yahan', ctx()).fields.half).toBe(true);
  });

  it('reads the language asked for', () => {
    expect(parse('Marathi mein bolo', ctx()).fields.lang).toBe('mr');
    expect(parse('speak English', ctx()).fields.lang).toBe('en');
    expect(parse('हिंदी में बोलो', ctx()).fields.lang).toBe('hi');
  });
});

describe('promises', () => {
  it('records a promise after a yes', () => {
    const call = new Call();
    expect(call.say('Ramesh ne bola shanivar ko 2000 dega')).toEqual(['Ramesh thekedaar ne kal tak ₹2,000 dene ka vaada kiya. Sahi hai?']);
    const effects = call.run('haan');
    expect(saves(effects)).toEqual([expect.objectContaining({ kind: 'promise', contractorId: 'c_ramesh', amount: 2000, dueDate: '2026-11-28', agreed: 0, paid: 0 })]);
    expect(said(effects)).toEqual(['Likh liya. Vaade ka din aane par poochhungi ki paise mile ya nahi.']);
  });

  it('asks when, if no day was said, and takes a new day on "nahi"', () => {
    const call = new Call();
    expect(call.say('Ramesh ne vaada kiya')).toEqual(['Kab dene ko bola? Jaise: shanivar, ya 5 tareekh.']);
    expect(call.say('agle somvar')).toEqual(['Ramesh thekedaar ne somvar tak paise dene ka vaada kiya. Sahi hai?']);
    expect(call.say('nahi, mangalvar ko')).toEqual(['Ramesh thekedaar ne mangalvar tak paise dene ka vaada kiya. Sahi hai?']);
  });

  const due: Entry = {
    id: 'p1', workerId: 'w_9876543210', contractorId: 'c_ramesh', kind: 'promise', date: '2026-11-26', agreed: 0, paid: 0,
    transcript: 'Ramesh ne bola kal dega', confirmed: true, createdAt: '2026-11-26T22:00:00.000Z', amount: 900, dueDate: '2026-11-26',
  };

  it('asks about a promise that fell due at the start of the call', () => {
    const call = new Call({ extra: [due] });
    expect(said(call.log).at(-1)).toBe('Ramesh thekedaar ne kal tak ₹900 dene ka vaada kiya tha. Paise mile?');
    expect(call.state.mode).toBe('CONFIRM_PROMISE');
  });

  it('yes → a payment to confirm (never saved without a second yes)', () => {
    const call = new Call({ extra: [due] });
    const effects = call.run('haan');
    expect(saves(effects)).toEqual([]);
    expect(said(effects)).toEqual(['Aaj, Ramesh thekedaar se 900 mile. Ab Ramesh ka baaki ₹0. Sahi hai?']);
    expect(saves(call.run('haan'))[0]).toMatchObject({ kind: 'payment', paid: 900, contractorId: 'c_ramesh' });
  });

  it('"haan, 500 mile" uses the amount said', () => {
    const call = new Call({ extra: [due] });
    expect(call.say('haan 500 mile')).toEqual(['Aaj, Ramesh thekedaar se 500 mile. Ab Ramesh ka baaki ₹400. Sahi hai?']);
  });

  it('no → the broken promise is noted, and not asked again', () => {
    const call = new Call({ extra: [due] });
    const effects = call.run('nahi');
    const [broken] = saves(effects);
    expect(broken).toMatchObject({ kind: 'broken', promiseId: 'p1', amount: 900, contractorId: 'c_ramesh' });
    expect(said(effects)).toEqual(['Theek hai, likh liya ki vaada toota. Yeh shikayat patra mein bhi aayega.']);
    expect(duePromises([...seedDB(TODAY).entries, due, broken], TODAY)).toEqual([]);
  });

  it('a payment after the promise settles it', () => {
    const paid: Entry = { ...due, id: 'x1', kind: 'payment', paid: 500, createdAt: '2026-11-27T08:00:00.000Z', amount: undefined, dueDate: undefined };
    expect(duePromises([due, paid], TODAY)).toEqual([]);
    expect(duePromises([due], TODAY).map((p) => p.id)).toEqual(['p1']);
  });
});

describe('advances and deductions', () => {
  it('an advance can leave the worker owing the contractor', () => {
    const call = new Call();
    expect(call.say('Ramesh se 1000 advance liya')).toEqual(['Aaj, Ramesh thekedaar se 1,000 advance liya. Aage ki mazdoori mein katega. Sahi hai?']);
    const effects = call.run('haan');
    expect(saves(effects)[0]).toMatchObject({ kind: 'payment', paid: 1000, advance: true });
    expect(said(effects)).toEqual(['Likh liya. Ramesh ka ₹100 advance aap par baaki hai, aage ki mazdoori mein katega.']);
    expect(call.say('Ramesh ka kitna baaki hai')).toEqual(['Ramesh thekedaar ka ₹100 advance aap par baaki hai.']);
  });

  it('a cut is recorded as disputed and does not change what is owed', () => {
    const call = new Call();
    expect(call.say('Suresh ne 100 kaat liye')).toEqual(['Aaj, Suresh thekedaar ne ₹100 kaate. Sahi hai?']);
    const effects = call.run('haan');
    expect(saves(effects)[0]).toMatchObject({ kind: 'deduction', amount: 100, contractorId: 'c_suresh', agreed: 0, paid: 0 });
    expect(balanceFor(call.state.entries, 'c_suresh').balance).toBe(300);
  });

  it('asks how much was cut', () => {
    const call = new Call();
    expect(call.say('Suresh ne paise kaat liye')).toEqual(['Kitne paise kaate?']);
    expect(call.say('sau')).toEqual(['Aaj, Suresh thekedaar ne ₹100 kaate. Sahi hai?']);
  });
});

describe('half days and overtime', () => {
  it('a half day defaults to half the usual wage, read back for a yes', () => {
    const call = new Call();
    expect(call.say('aaj Ramesh ke yahan aadha din kaam kiya, kuch nahi mila')).toEqual([
      'Aaj, Ramesh thekedaar, Borivali site, aadha din. 325 tay, 0 mile, 325 baaki. Sahi hai?',
    ]);
    expect(saves(call.run('haan'))[0]).toMatchObject({ kind: 'work', agreed: 325, half: true });
  });

  it('overtime is added to the day and kept separately', () => {
    const call = new Call();
    expect(call.say('aaj Ramesh ke yahan 650 tay, 2 ghante overtime 150 extra, 200 mile')).toEqual([
      'Aaj, Ramesh thekedaar, Borivali site, 2 ghante overtime 150 milakar. 800 tay, 200 mile, 600 baaki. Sahi hai?',
    ]);
    expect(saves(call.run('haan'))[0]).toMatchObject({ agreed: 800, overtime: 150, hours: 2, paid: 200 });
  });

  it('overtime on its own is not flagged as a suspiciously low wage', () => {
    const call = new Call();
    expect(call.say('aaj 2 ghante overtime kiya Ramesh ke yahan 150 extra, kuch nahi mila')).toEqual([
      'Aaj, Ramesh thekedaar, Borivali site, 2 ghante overtime 150 milakar. 150 tay, 0 mile, 150 baaki. Sahi hai?',
    ]);
  });
});

describe('injury and days without work', () => {
  it('records an injury with the contractor, and gives practical advice', () => {
    const call = new Call();
    expect(call.say('Ramesh ki site pe chot lagi')).toEqual(['Aaj, Ramesh thekedaar ke kaam par chot lagi. Sahi hai?']);
    const effects = call.run('haan');
    expect(saves(effects)[0]).toMatchObject({ kind: 'incident', contractorId: 'c_ramesh' });
    expect(said(effects)[0]).toContain('Doctor ki parchi');
  });

  it('asks whose work it was if not said', () => {
    const call = new Call();
    expect(call.say('aaj chot lagi')).toEqual(['Kis thekedaar ke kaam par chot lagi?']);
  });

  it('a day without work is saved at once (no money), once per day, and can be undone', () => {
    const call = new Call();
    const effects = call.run('aaj kaam nahi mila');
    expect(saves(effects)).toEqual([expect.objectContaining({ kind: 'nowork', contractorId: '', date: TODAY })]);
    expect(said(effects)).toEqual(['Theek hai, likh liya ki aaj kaam nahi mila. Galti ho toh hatao boliye.']);
    expect(saves(call.run('no work today'))).toEqual([]);
    expect(call.say('hatao')).toEqual(['Aakhri entry: Aaj, kaam nahi mila. Hata doon?']);
    const undo = call.run('haan');
    expect(saves(undo)[0]).toMatchObject({ kind: 'void', voids: saves(effects)[0].id });
    expect(said(undo)).toEqual(['Hata di.']);
  });
});

describe('questions about the past', () => {
  it('where did I work', () => {
    const call = new Call();
    expect(call.say('parson kahan kaam kiya tha?')).toEqual(['Parson aapne Borivali site par Ramesh thekedaar ke paas kaam kiya.']);
    expect(call.say('kal kahan kaam kiya tha?')).toEqual(['Kal ka koi kaam darj nahi hai.']);
    call.run('kal kaam nahi mila');
    expect(call.say('kal kahan kaam kiya tha?')).toEqual(['Kal kaam nahi mila tha.']);
  });

  it('when was I last paid', () => {
    const call = new Call();
    expect(call.say('Suresh ne aakhri baar kab diye?')).toEqual(['Suresh thekedaar ne aakhri baar 24 Nov ₹200 diye.']);
    expect(call.say('aakhri paise kab mile')).toEqual(['Aakhri paise parson Ramesh thekedaar se mile, ₹200.']);
  });

  it('how many days with one contractor (no statement opened)', () => {
    const call = new Call();
    const effects = call.run('Ramesh ke yahan kitne din kaam kiya');
    expect(effects.some((e) => e.type === 'openStatement')).toBe(false);
    expect(said(effects)[0]).toMatch(/^Ramesh thekedaar ke paas kul \d+ din ka kaam darj hai\.$/);
  });

  it('reads the last entries, newest first', () => {
    const call = new Call();
    const lines = call.say('pichhli do entry sunao');
    expect(lines).toEqual(['Aakhri do entry suniye.', 'Parson, Ramesh, 650 tay, 200 mile.', '24 Nov, Suresh se 200 mile.']);
    expect(call.say('entry sunao')).toHaveLength(4); // intro + the default three
  });
});

describe('fixing a saved entry', () => {
  it('voids the old entry and seals a corrected one, after a yes', () => {
    const call = new Call();
    expect(call.say('parson ka 650 nahi 600 tha')).toEqual(['Parson, Ramesh, 650 tay, 200 mile. Isme 650 ki jagah 600 kar doon?']);
    const effects = call.run('haan');
    const [v, fixed] = saves(effects);
    expect(v).toMatchObject({ kind: 'void' });
    expect(fixed).toMatchObject({ kind: 'work', agreed: 600, paid: 200, date: '2026-11-25', contractorId: 'c_ramesh' });
    expect(said(effects)).toEqual(['Theek kar diya. Puraani entry record mein kati hui dikhegi. Ramesh ka kul baaki ₹850.']);
    // Still a valid chain once sealed.
    expect(verifyChain(sealAll(call.state.entries.map(({ hash: _h, prevHash: _p, ...e }) => e))).ok).toBe(true);
  });

  it('keeps the entry on "nahi", and says so when nothing matches', () => {
    const call = new Call();
    call.run('parson ka 650 nahi 600 tha');
    expect(call.say('nahi')).toEqual(['Theek hai, nahi badla.']);
    expect(call.say('kal ka 650 nahi 600 tha')[0]).toMatch(/^Woh entry nahi mili/);
  });
});

describe('language and help by voice', () => {
  it('switches language mid-call and says so in the new language', () => {
    const call = new Call();
    const effects = call.run('Marathi mein bolo');
    expect(effects).toContainEqual({ type: 'setLang', lang: 'mr' });
    expect(said(effects)).toEqual(['Theek aahe, aata mi Marathit bolen.']);
    expect(call.say('Ramesh kade kiti baaki aahe')).toEqual(['Ramesh thekedarakade ekun ₹900 baaki aahe, don divasanche.']);
    expect(said(call.run('speak English'))).toEqual(['Okay, I will speak in English now.']);
  });

  it('re-reads an entry being confirmed in the new language', () => {
    const call = new Call();
    call.run('Suresh ne 100 kaat liye');
    expect(call.say('speak English')).toEqual(['Okay, I will speak in English now.', 'Today, Suresh cut ₹100. Is that right?']);
  });

  it('never switches while a PIN is being said', () => {
    const call = new Call();
    call.run('pin lagao');
    expect(call.state.mode).toBe('NEW_PIN');
    expect(call.run('marathi').some((e) => e.type === 'setLang')).toBe(false);
  });

  it('lists everything on "kya kya kar sakte ho"', () => {
    const call = new Call();
    expect(call.say('kya kya kar sakte ho?')[0]).toMatch(/^Aap bol sakte hain: aaj ka kaam aur paise, advance, katauti/);
  });
});

describe('the new kinds in records, letters and the union console', () => {
  const db = seedNaka(TODAY);

  it('the union sees broken promises, disputed cuts and days without work', () => {
    const o = unionOverview(db, DEMO_UNION.id, TODAY);
    const mahesh = o.contractors.find((c) => c.name === 'Mahesh');
    expect(mahesh).toMatchObject({ brokenPromises: 2, cuts: 200 });
    expect(o.workers.find((w) => w.name === 'Raju')?.noWork30).toBe(1);
  });

  it('the complaint letter mentions broken promises and cuts, and keeps notes out of the money table', () => {
    const mohan = db.workers.find((w) => w.name === 'Mohan');
    const imranLakshmi = db.workers.find((w) => w.name === 'Lakshmi');
    if (!mohan || !imranLakshmi) throw new Error('seed changed');
    const letterFor = (w: typeof mohan, lang: Lang) =>
      buildLetter({ worker: w, contractor: db.contractors.find((c) => c.workerId === w.id && c.name === 'Mahesh') as Contractor, entries: db.entries.filter((e) => e.workerId === w.id), today: TODAY, code: 'MH-TEST' }, lang);
    const en = letterFor(mohan, 'en');
    expect(en.notes).toEqual([expect.stringMatching(/^The contractor promised to pay on .+ and did not keep that promise\.$/)]);
    expect(en.paragraphs).toContain(en.notes[0]);
    expect(en.rows.every((e) => e.kind === 'work' || e.kind === 'payment')).toBe(true);
    expect(letterFor(imranLakshmi, 'hi').notes[0]).toContain('₹200');
  });

  it('labels every kind for the screen', () => {
    const e = (kind: Entry['kind'], extra: Partial<Entry> = {}): Entry => ({ id: 'x', workerId: 'w', contractorId: 'c', kind, date: TODAY, agreed: 0, paid: 0, transcript: '', confirmed: true, createdAt: '', ...extra });
    expect(kindLabel(e('payment', { advance: true }), 'en')).toBe('Advance');
    expect(kindLabel(e('deduction'), 'mr')).toBe('कपात (वादग्रस्त)');
    expect(noteDetail(e('promise', { amount: 2000, dueDate: '2026-11-28' }), 'en')).toBe('₹2,000 · by 28 Nov');
    expect(noteDetail(e('work', { half: true, overtime: 150, hours: 2 }), 'hi')).toBe('आधा दिन · 2 घंटे ओवरटाइम ₹150');
  });
});
