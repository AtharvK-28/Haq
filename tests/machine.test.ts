import { describe, expect, it } from 'vitest';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';

const TODAY = '2026-11-27';
let tick = 0;
const now = () => `2026-11-27T10:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;

function startDemo(drafts = seedDB(TODAY).drafts) {
  const db = seedDB(TODAY);
  return reduce(initialState(), {
    type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0],
    contractors: db.contractors, entries: db.entries, drafts,
  });
}

/** The same demo, with today's day already logged (fully paid): no "same as yesterday?" offer, same balances. */
function startPlain() {
  const db = seedDB(TODAY);
  const today = { ...db.entries.find((e) => e.kind === 'work' && e.contractorId === 'c_ramesh')!, id: 'e_today', date: TODAY, agreed: 650, paid: 650, createdAt: `${TODAY}T08:00:00.000Z` };
  return reduce(initialState(), {
    type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0],
    contractors: db.contractors, entries: [...db.entries, today], drafts: db.drafts,
  });
}

function said(effects: Effect[]): string[] {
  return effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
}

class Call {
  state: DialogState;
  log: Effect[] = [];
  constructor(start = startDemo()) {
    this.state = start.state;
    this.log = start.effects;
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
}

describe('dialog machine: PRD §4 demo flow', () => {
  it('runs log → correct → confirm → balance → payment → record', () => {
    const call = new Call();
    expect(said(call.log)).toEqual([
      'Namaste Raju ji.',
      'Yaad dila doon: Suresh ka ₹300 nau din se baaki hai.', // overdue nudge
      'Aaj bhi Ramesh thekedaar ke yahan kaam kiya, Borivali site, 650 tay?', // yesterday, offered again
    ]);

    // 2. log a day (a whole sentence works instead of answering the offer)
    expect(call.say('Aaj Ramesh thekedaar ki Borivali site pe kaam kiya, 650 tay hua, 200 mile')).toEqual([
      'Aaj, Ramesh thekedaar, Borivali site. 650 tay, 200 mile, 450 baaki. Sahi hai?',
    ]);
    expect(call.state.mode).toBe('CONFIRMING');

    // 3b. correct one field
    expect(call.say('Nahi, 650 nahi 600')).toEqual([
      'Aaj, Ramesh thekedaar, Borivali site. 600 tay, 200 mile, 400 baaki. Sahi hai?',
    ]);
    // ...and back again so the totals match the script
    call.say('600 nahi 650');

    // 3a. confirm
    expect(call.say('Haan')).toEqual(['Likh liya. Ramesh ka kul baaki ₹1,350.']);
    const saves = call.log.filter((e) => e.type === 'saveEntry');
    expect(saves).toHaveLength(1);

    // 4. balance
    expect(call.say('Ramesh ka kitna baaki hai?')).toEqual(['Ramesh thekedaar ka kul ₹1,350 baaki hai, teen din ka.']);

    // 5. payment
    expect(call.say('Ramesh ne 500 diye')).toEqual(['Aaj, Ramesh thekedaar se 500 mile. Ab Ramesh ka baaki ₹850. Sahi hai?']);
    expect(call.say('haan')).toEqual(['Likh liya. Ramesh ka kul baaki ₹850.']);

    // 6. record
    const effects = call.send({ type: 'UTTERANCE', text: 'Ramesh ka record banao', confidence: 0.9, now: now() });
    expect(effects).toContainEqual({ type: 'openRecord', contractorId: 'c_ramesh' });
    expect(said(effects)[0]).toContain('Ramesh thekedaar ka record bana diya');
  });

  it('never saves without a spoken yes', () => {
    const call = new Call();
    call.say('Ramesh ne 500 diye');
    call.say('nahi');
    expect(call.state.mode).toBe('ASK_WHAT_WRONG');
    call.say('nahi');
    expect(call.log.some((e) => e.type === 'saveEntry')).toBe(false);
    expect(call.state.draft).toBeNull();
  });

  it('draft → NO → CORRECTION → YES saves the corrected value', () => {
    const call = new Call();
    call.say('Ramesh ki site pe kaam kiya 650 tay 200 mile');
    call.say('nahi');
    expect(call.say('650 nahi 700')[0]).toContain('700 tay');
    call.say('haan');
    const save = call.log.find((e) => e.type === 'saveEntry');
    expect(save?.type === 'saveEntry' && save.entry.agreed).toBe(700);
    expect(save?.type === 'saveEntry' && save.entry.confirmed).toBe(true);
  });
});

describe('dialog machine: PRD §6 error handling', () => {
  it('noise at the opening goes straight to one question at a time', () => {
    const call = new Call(startPlain());
    expect(call.say('', 0.9)).toEqual(['Koi baat nahi, ek-ek karke poochhti hoon.', 'Kis thekedaar ke paas kaam kiya?']);
    expect(call.state.slotMode).toBe(true);
    expect(call.say('Ramesh')).toEqual(['Kitne paise tay hue?']);
    expect(call.say('saat sau')).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
    expect(call.say('teen sau')[0]).toBe('Aaj, Ramesh thekedaar, Borivali site. 700 tay, 300 mile, 400 baaki. Sahi hai?');
  });

  it('later in a call, retries once on noise, then switches to slot mode', () => {
    const call = new Call(startPlain());
    call.say('Ramesh ka kitna baaki hai');
    expect(call.say('', 0.9)).toEqual(['Awaaz saaf nahi aayi, ek baar phir boliye.']);
    expect(call.say('kuch bhi', 0.2)).toEqual(['Koi baat nahi, ek-ek karke poochhti hoon.', 'Kis thekedaar ke paas kaam kiya?']);
    expect(call.state.slotMode).toBe(true);
  });

  it('treats confidence 0 as 0.7 (Chrome quirk)', () => {
    const call = new Call();
    expect(call.say('Ramesh ka kitna baaki hai', 0)[0]).toContain('₹900');
  });

  it('asks only for the missing field', () => {
    const call = new Call();
    expect(call.say('kal suresh ke yahan kaam kiya saade chhe sau tay')).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
    expect(call.say('kuch nahi mila')[0]).toBe('Kal, Suresh thekedaar, Andheri site. 650 tay, 0 mile, 650 baaki. Sahi hai?');
  });

  it('confirms a fuzzy contractor match', () => {
    const call = new Call();
    expect(call.say('Rakesh ne 300 diye')).toEqual(['Ramesh thekedaar, Borivali wale?']);
    expect(call.say('haan')[0]).toContain('Ramesh thekedaar se 300 mile');
  });

  it('confirms a new contractor and creates it on save', () => {
    const call = new Call();
    expect(call.say('Mahesh ki Dadar site pe kaam kiya 700 tay 300 mile')).toEqual(['Naya thekedaar: Mahesh. Sahi hai?']);
    expect(call.say('haan')[0]).toBe('Aaj, Mahesh thekedaar, Dadar site. 700 tay, 300 mile, 400 baaki. Sahi hai?');
    call.say('haan');
    const save = call.log.find((e) => e.type === 'saveEntry');
    expect(save?.type === 'saveEntry' && save.contractor?.name).toBe('Mahesh');
    expect(call.state.contractors).toHaveLength(3);
  });

  it('questions suspicious numbers', () => {
    const call = new Call();
    expect(call.say('Ramesh ki site pe kaam kiya 200 tay 650 mile')).toEqual(['200 tay aur 650 mile? Sahi hai?']);
    expect(call.say('nahi')).toEqual(['Kya galat hai? Jaise boliye: 650 nahi 600.']);
    const call2 = new Call();
    expect(call2.say('Ramesh ki site pe kaam kiya 9000 tay 0 mile')[0]).toContain('9,000 tay? Yeh aam se bahut zyada hai');
    expect(call2.say('haan')[0]).toContain('9,000 tay');
  });

  it('nudges at 6 s of silence and ends at 15 s, keeping the draft', () => {
    const call = new Call();
    call.say('Ramesh ki site pe kaam kiya 650 tay');
    // The question waiting is asked again, not just "main sun rahi hoon".
    expect(said(call.send({ type: 'SILENCE', seconds: 6, now: now() }))).toEqual(['Kitne paise mile? Kuch nahi mile toh "nahi" boliye.']);
    const end = call.send({ type: 'SILENCE', seconds: 15, now: now() });
    expect(said(end)).toEqual(['Phir se call kariye. Namaste.']);
    const draft = end.find((e) => e.type === 'saveDraft');
    expect(draft?.type === 'saveDraft' && draft.draft).toMatchObject({ confirmed: false, agreed: 650, missing: ['paid'] });
    expect(end).toContainEqual({ type: 'endSession' });
  });

  it('reads out an unconfirmed draft at the next session start', () => {
    const db = seedDB(TODAY);
    const draft = { ...db.entries[2], id: 'd_1', confirmed: false, date: TODAY, missing: ['paid' as const] };
    const call = new Call(startDemo([draft]));
    expect(said(call.log)).toEqual([
      'Namaste Raju ji. Pichhli baar ki ek entry pushti baaki hai.',
      'Yaad dila doon: Suresh ka ₹300 nau din se baaki hai.',
      'Kitne paise mile? Kuch nahi mile toh "nahi" boliye.',
    ]);
    call.say('200');
    call.say('haan');
    expect(call.log).toContainEqual({ type: 'deleteDraft', id: 'd_1' });
  });

  it('answers unknown intent with help, once the call is under way', () => {
    const call = new Call(startPlain());
    call.say('Ramesh ka kitna baaki hai');
    expect(call.say('asdf qwer')).toEqual(['Aap bol sakte hain: aaj ka kaam, kitna baaki, ya record banao. Sab jaanne ke liye boliye: madad.']);
  });

  it('gives the total balance across contractors', () => {
    const call = new Call();
    expect(call.say('kul kitna baaki hai')).toEqual(['Kul ₹1,200 baaki hai. Ramesh ₹900, Suresh ₹300.']);
  });

  it('onboards an unknown phone by voice', () => {
    const call = new Call(reduce(initialState(), { type: 'START', phone: '+919811111111', today: TODAY, worker: null, contractors: [], entries: [], drafts: [] }));
    expect(said(call.log)[0]).toContain('Aapka naam kya hai?');
    const effects = call.send({ type: 'UTTERANCE', text: 'Mera naam Sunita hai', confidence: 0.9, now: now() });
    expect(effects[0]).toMatchObject({ type: 'createWorker', worker: { name: 'Sunita', phone: '+919811111111' } });
    // A new worker is guided: one question at a time.
    expect(said(effects)).toEqual(['Dhanyavaad Sunita ji. Ab aaj ka hisaab ek-ek karke likhte hain.', 'Kis thekedaar ke paas kaam kiya?']);
    expect(call.state.mode).toBe('ASK_FIELD');
  });
});
