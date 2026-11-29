// Lump-sum work ("theka"): agreeing it moves no money, days on it are work days with no wage, money
// said for it is held for it, and the total is owed only once "theka poora ho gaya" is confirmed.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { balanceFor, balances } from '@/lib/money';
import { workDays } from '@/lib/workdays';
import { buildMonth } from '@/lib/calendar';
import { openTheka, thekaProgress } from '@/lib/theka';
import { peshgiSignals } from '@/lib/peshgi';
import { buildLetter } from '@/lib/letter';
import { checkEntry, saveEntry } from '@/lib/store/actions';
import { verifyChain } from '@/lib/chain';
import { addDays } from '@/lib/parser';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx = { contractors: db.contractors, today: TODAY };
let tick = 0;
const now = () => `2026-11-27T17:${String(Math.floor(tick / 60) % 60).padStart(2, '0')}:${String(tick++ % 60).padStart(2, '0')}.000Z`;

class Call {
  state: DialogState;
  log: Effect[];
  constructor(entries: Entry[] = []) {
    // Enough plain days (paid, long ago) that the call doesn't guide or offer yesterday.
    const old: Entry[] = Array.from({ length: 12 }, (_, i) => ({
      id: `old${i}`, workerId: db.workers[0].id, contractorId: 'c_suresh', kind: 'work', date: addDays(TODAY, -20 - i), agreed: 600, paid: 600, transcript: 't', confirmed: true, createdAt: `${addDays(TODAY, -20 - i)}T10:00:00.000Z`,
    }));
    const step = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: db.contractors, entries: [...old, ...entries], drafts: [] });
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
    return this.send({ type: 'UTTERANCE', text, confidence: 0.9, now: now() }).flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
  }
  saves(): Entry[] {
    return this.log.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));
  }
  balance(): number {
    return balanceFor(this.state.entries, 'c_ramesh').balance;
  }
}

describe('hearing it', () => {
  it.each([
    ['Ramesh ke saath pura kaam 20000 ka theka, 5000 advance mila', 20000, 5000],
    ['रमेश के साथ पूरे काम का 20000 का ठेका', 20000, undefined],
    ['रमेशसोबत 15000 चा ठेका ठरला, 3000 मिळाले', 15000, 3000],
    ['contract with Ramesh, 20000 for the whole job, received 4000', 20000, 4000],
    ['Ramesh ka theka 20000 tay hua', 20000, undefined],
  ])('"%s"', (text, total, paid) => {
    const p = parse(text, ctx);
    expect(p.intent).toBe('THEKA_START');
    expect(p.fields.agreed).toBe(total);
    expect(p.fields.paid).toBe(paid);
    expect(p.fields.contractor).toBe('Ramesh');
  });

  it.each([
    ['Ramesh ka theka poora ho gaya', 'THEKA_DONE'],
    ['ठेका पूरा हो गया', 'THEKA_DONE'],
    ['ठेका संपला', 'THEKA_DONE'],
    ['the contract is finished', 'THEKA_DONE'],
    ['theke ka kitna baaki hai?', 'THEKA_STATUS'],
    ['Ramesh ne theke ke 3000 diye', 'LOG_PAYMENT'],
    ['aaj Ramesh ke theke pe kaam kiya, 2000 mile', 'LOG_WORK'],
    ['Ramesh thekedaar ki site pe kaam kiya 650 tay 200 mile', 'LOG_WORK'],
    ['Ramesh thekedaar ne 500 diye', 'LOG_PAYMENT'],
    ['Ramesh thekedaar ka kitna baaki hai?', 'ASK_BALANCE'],
  ])('"%s" is %s', (text, intent) => {
    expect(parse(text, ctx).intent).toBe(intent);
  });
});

describe('a whole job, on calls', () => {
  it('is read back, kept on "haan", and nothing is owed until it is finished', () => {
    const call = new Call();
    expect(call.say('Ramesh ke saath pura kaam 20000 ka theka, 5000 advance mila')).toEqual([
      'Ramesh thekedaar: poore kaam ka ₹20,000 ka theka, ₹5,000 mil chuke, ₹15,000 kaam poora hone par. Sahi hai?',
    ]);
    expect(call.saves()).toHaveLength(0);
    expect(call.say('haan')[0]).toBe('Likh liya. Kaam poora ho jaye to boliye: theka poora ho gaya.');
    expect(call.saves().map((e) => [e.kind, e.lump, e.paid, e.advance])).toEqual([['agreement', 20000, 0, undefined], ['payment', undefined, 5000, true]]);
    expect(call.balance()).toBe(0); // held for the job: not ₹15,000 owed, and not a ₹5,000 debt

    // a day on it: no wage is asked
    expect(call.say('aaj Ramesh ke yahan kaam kiya')).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
    expect(call.say('nahi')).toEqual(['Aaj, Ramesh thekedaar, Borivali site, theke ka kaam. 0 mile. Sahi hai?']);
    expect(call.say('haan')[0]).toBe('Ramesh ka theka ₹20,000 ka hai: ₹5,000 mil chuke, ₹15,000 kaam poora hone par. ek din kaam hua.');
    const day = call.saves().at(-1)!;
    expect(day).toMatchObject({ kind: 'work', agreed: 0, theka: call.saves()[0].id });
    expect(workDays(call.state.entries, db.contractors, TODAY).days).toBe(13); // it counts for the 90 days

    // more money, and the status
    expect(call.say('Ramesh ne theke ke 3000 diye')).toEqual(['Aaj, Ramesh thekedaar se theke ke 3,000 mile. Ab tak ₹8,000, ₹20,000 mein se. Sahi hai?']);
    call.say('haan');
    expect(call.say('theke ka kitna baaki hai?')).toEqual(['Ramesh ka theka ₹20,000 ka hai: ₹8,000 mil chuke, ₹12,000 kaam poora hone par. ek din kaam hua.']);

    // finished: now it is owed
    expect(call.say('theka poora ho gaya')).toEqual(['Ramesh thekedaar ka theka poora: kul ₹20,000, ₹8,000 mil chuke, ₹12,000 baaki. Sahi hai?']);
    expect(call.balance()).toBe(0);
    expect(call.say('haan')[0]).toBe('Likh liya. Ramesh ka kul baaki ₹12,000.');
    expect(call.balance()).toBe(12000);
    expect(openTheka(call.state.entries, 'c_ramesh')).toBeUndefined();
    expect(workDays(call.state.entries, db.contractors, TODAY).days).toBe(13); // finishing isn't another day
  });

  it('a wage said for the day stays day work', () => {
    const call = new Call();
    call.say('Ramesh ke saath 20000 ka theka');
    call.say('haan');
    expect(call.say('aaj Ramesh ki site pe kaam kiya 650 tay 200 mile')[0]).toBe('Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?');
    call.say('haan');
    expect(call.saves().at(-1)?.theka).toBeUndefined();
  });

  it('the total can be corrected before "haan", and "nahi" saves nothing', () => {
    const call = new Call();
    call.say('Ramesh ke saath 20000 ka theka');
    expect(call.say('20000 nahi 18000')[0]).toContain('₹18,000 ka theka');
    const no = new Call();
    no.say('Ramesh ke saath 20000 ka theka');
    no.say('nahi');
    no.say('nahi');
    expect(no.saves()).toHaveLength(0);
  });

  it('undo takes back the theka and the money said with it', () => {
    const call = new Call();
    call.say('Ramesh ke saath 20000 ka theka, 5000 advance mila');
    call.say('haan');
    expect(call.say('pichhli entry hatao')[0]).toContain('poore kaam ka ₹20,000 ka theka');
    call.say('haan');
    expect(call.balance()).toBe(0);
    expect(openTheka(call.state.entries, 'c_ramesh')).toBeUndefined();
  });

  it('with none running, says so', () => {
    expect(new Call().say('theka poora ho gaya')[0]).toMatch(/^Abhi koi theka nahi chal raha/);
  });
});

const e = (over: Partial<Entry>): Entry => ({ id: 'x', workerId: 'w', contractorId: 'c', kind: 'work', date: TODAY, agreed: 0, paid: 0, transcript: 't', confirmed: true, createdAt: `${TODAY}T10:00:00.000Z`, ...over });
const theka = e({ id: 'th', kind: 'agreement', lump: 20000, date: '2026-11-01', createdAt: '2026-11-01T10:00:00.000Z' });

describe('money around it', () => {
  const owedDay = e({ id: 'd', agreed: 600, date: '2026-10-30', createdAt: '2026-10-30T10:00:00.000Z' });
  it('money for the theka stays the theka’s: day wages are still owed, and the end agrees with the start', () => {
    const rows = [owedDay, theka, e({ id: 'p', kind: 'payment', theka: 'th', paid: 5000, date: '2026-11-02' })];
    expect(thekaProgress(rows, theka)).toMatchObject({ got: 5000, left: 15000 });
    expect(balanceFor(rows, 'c').balance).toBe(600);
    const done = [...rows, e({ id: 'f', theka: 'th', thekaDone: true, agreed: 20000, date: '2026-11-10' })];
    expect(thekaProgress(done, theka)).toMatchObject({ got: 5000, left: 15000 });
    expect(balanceFor(done, 'c').balance).toBe(15600); // 15,000 for the job and the day's 600
  });

  it('ordinary money pays the day wages, not the theka', () => {
    const rows = [owedDay, theka, e({ id: 'p', kind: 'payment', paid: 500, date: '2026-11-02' })];
    expect(thekaProgress(rows, theka).got).toBe(0);
    expect(balanceFor(rows, 'c').balance).toBe(100);
  });

  it('on a call: with day wages owed, money is for them unless the theka is named', () => {
    const owed = db.entries.filter((x) => x.contractorId === 'c_ramesh').map((x) => ({ ...x, date: addDays(x.date, -3) }));
    const call = new Call([...owed]);
    const before = call.balance();
    expect(before).toBeGreaterThan(0);
    call.say('Ramesh ke saath pura kaam 20000 ka theka, 5000 advance mila');
    call.say('haan');
    expect(call.balance()).toBe(before);
    expect(call.say('Ramesh ne 300 diye')[0]).toContain(`Ab Ramesh ka baaki ₹${before - 300}`);
    call.say('haan');
    expect(call.say('Ramesh ne theke ke 3000 diye')[0]).toContain('Ab tak ₹8,000, ₹20,000 mein se');
    call.say('haan');
    expect(call.balance()).toBe(before - 300);
    expect(call.say('Ramesh ka theka poora ho gaya')[0]).toContain('₹8,000 mil chuke, ₹12,000 baaki');
  });

  it('a running theka’s letter adds up: its money is shown, not taken off', () => {
    const d = seedDB(TODAY);
    const own = { workerId: d.workers[0].id, contractorId: 'c_ramesh' };
    const rows = [{ ...owedDay, ...own }, { ...theka, ...own }, e({ id: 'p', kind: 'payment', theka: 'th', paid: 5000, date: '2026-11-02', ...own })];
    const x = buildLetter({ worker: d.workers[0], contractor: d.contractors[0], entries: rows, today: TODAY, code: 'X' }, 'en');
    expect(x.totals).toMatchObject({ earned: 600, received: 0, owed: 600 });
    expect(x.held).toEqual(['p']);
    expect(x.notes.join(' ')).toContain('not finished yet; ₹5,000 has been received for it');
  });

  it('an advance from one contractor does not shrink what another owes', () => {
    const rows = [theka, e({ id: 'p', kind: 'payment', paid: 5000 }), e({ id: 'o', contractorId: 'c2', agreed: 900 })];
    expect(balances(rows, [{ id: 'c', workerId: 'w', name: 'A', aliases: [] }, { id: 'c2', workerId: 'w', name: 'B', aliases: [] }]).total).toBe(900);
  });

  it('is not mistaken for debt bondage, unless more was advanced than the job is worth', () => {
    const days = Array.from({ length: 12 }, (_, i) => e({ id: `t${i}`, theka: 'th', date: addDays('2026-11-02', i), createdAt: `${addDays('2026-11-02', i)}T10:00:00.000Z` }));
    const adv = (paid: number) => e({ id: 'a', kind: 'payment', theka: 'th', advance: true, paid, date: '2026-11-01', createdAt: '2026-11-01T11:00:00.000Z' });
    expect(peshgiSignals([theka, adv(5000), ...days])).toEqual([]);
    expect(peshgiSignals([theka, adv(25000), ...days])).toHaveLength(1);
  });

  it('a day on it is neither "paid" nor "unpaid" in the calendar', () => {
    const month = buildMonth([theka, e({ id: 't', theka: 'th', date: '2026-11-05' })], '2026-11');
    expect(month.days[4].state).toBe('theka');
    expect(month.worked).toBe(1);
  });

  it('the letter counts the total once finished, and says when', () => {
    const d = seedDB(TODAY);
    const own = { workerId: d.workers[0].id, contractorId: 'c_ramesh' };
    const rows = [{ ...theka, ...own }, e({ id: 't', theka: 'th', date: '2026-11-05', ...own }), e({ id: 'f', theka: 'th', thekaDone: true, agreed: 20000, date: '2026-11-10', ...own })];
    const x = buildLetter({ worker: d.workers[0], contractor: d.contractors[0], entries: rows, today: TODAY, code: 'X' }, 'en');
    expect(x.totals).toMatchObject({ days: 1, earned: 20000, owed: 20000, oldestDays: 17 });
    expect(x.notes.join(' ')).toContain('agreed on ₹20,000 for the whole job. I finished it on 10 November 2026.');
  });
});

describe('what the letter may say', () => {
  const d = seedDB(TODAY);
  const own = { workerId: d.workers[0].id, contractorId: 'c_ramesh' };
  const text = (rows: Entry[], builder?: string) =>
    buildLetter({ worker: d.workers[0], contractor: { ...d.contractors[0], builder }, entries: rows, today: TODAY, code: 'X' }, 'en').paragraphs.join(' ');
  const finished = [{ ...theka, ...own }, e({ id: 'f', theka: 'th', thekaDone: true, agreed: 20000, date: '2026-11-10', ...own })];

  it('cites the end-of-shift rule for day wages only, not a theka or by-the-foot work', () => {
    expect(text(finished)).not.toContain('section 17');
    expect(text([e({ id: 'q', agreed: 3000, pieceQty: 200, pieceUnit: 'sqft', pieceRate: 15, date: '2026-11-10', ...own })])).not.toContain('section 17');
    expect(text([...finished, e({ id: 'd', agreed: 650, date: '2026-11-20', ...own })])).toContain('held back for 7 days');
  });

  it('says the builder is named below only when it is, and as it was said', () => {
    expect(text(finished)).not.toContain('written below');
    expect(text(finished, 'Lodha')).toContain('written below');
    const hi = buildLetter({ worker: d.workers[0], contractor: { ...d.contractors[0], builder: 'Lodha' }, entries: finished, today: TODAY, code: 'X' }, 'hi');
    expect(hi.principal).toBe('Lodha');
  });
});

describe('the server', () => {
  it('seals it, and accepts the end only once, for that contractor', () => {
    const d = seedDB(TODAY);
    const w = d.workers[0];
    const own = { workerId: w.id, contractorId: 'c_ramesh' };
    const start = { ...theka, ...own, id: 'e_th' };
    expect(checkEntry(start)).toBeUndefined();
    expect(typeof saveEntry(d, w, { ...start })).toBe('object');
    const end = e({ ...own, id: 'e_end', theka: 'e_th', thekaDone: true, agreed: 20000 });
    expect(saveEntry(d, w, { ...end, contractorId: 'c_suresh' })).toBe('unknown theka');
    expect(typeof saveEntry(d, w, { ...end })).toBe('object');
    expect(saveEntry(d, w, { ...end, id: 'e_end2' })).toBe('this theka is already finished');
    const chain = d.entries.filter((x) => x.workerId === w.id);
    expect(verifyChain(chain).ok).toBe(true);
    expect(verifyChain(chain.map((x) => (x.id === 'e_th' ? { ...x, lump: 15000 } : x))).ok).toBe(false);
  });

  it('rejects a lump on anything but an agreement, or an end without one', () => {
    expect(checkEntry(e({ lump: 5000 }))).toMatch(/lump/);
    expect(checkEntry(e({ thekaDone: true }))).toMatch(/theka/);
  });
});

describe('said in the middle of another entry', () => {
  it('is a theka of its own, not that day’s wage or measure', () => {
    const c = new Call();
    c.say('Ramesh ke yahan 200 square foot tile lagaya, 15 rupaye foot');
    c.say('Suresh ke saath pura kaam 20000 ka theka, 5000 advance mila');
    expect(c.state.draft).toMatchObject({ kind: 'agreement', lump: true, agreed: 20000, paid: 5000, contractorId: 'c_suresh' });
    expect(c.state.draft?.pieceQty).toBeUndefined();
    c.say('haan');
    const [job] = c.saves();
    expect(job).toMatchObject({ kind: 'agreement', lump: 20000, contractorId: 'c_suresh' });
    expect(c.saves().filter((e) => e.kind === 'work')).toEqual([]);
  });
});
