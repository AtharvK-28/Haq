// Two workers, one phone: "Main Sunita bol rahi hoon" opens her own diary, with her own PIN and record.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse, selfIntro } from '@/lib/parser';
import { initialState, reduce, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { basePhone, displayPhone, normalizePhone } from '@/lib/phone';
import { addHousehold } from '@/lib/store/actions';
import { householdOf, sessionFor } from '@/lib/store/queries';
import { pinHash } from '@/lib/store/auth';
import { maskPhone } from '@/lib/verify';
import type { HouseholdMember } from '@/lib/types';

const TODAY = '2026-11-27';
const SUNITA = `${DEMO_PHONE}#2`;
const HOUSE: HouseholdMember[] = [
  { key: DEMO_PHONE, name: 'Raju', nameDeva: 'राजू' },
  { key: SUNITA, name: 'Sunita', nameDeva: 'सुनीता' },
];
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : [])).join(' ');

function call(opts: { locked?: boolean; household?: HouseholdMember[] } = {}) {
  const db = seedDB(TODAY);
  let state: DialogState = reduce(initialState(), {
    type: 'START', phone: DEMO_PHONE, today: TODAY, lang: 'hi', worker: db.workers[0], locked: opts.locked,
    contractors: opts.locked ? [] : db.contractors, entries: opts.locked ? [] : db.entries, drafts: [], household: opts.household,
  }).state;
  return {
    get state() {
      return state;
    },
    run(text: string): Effect[] {
      const r = reduce(state, { type: 'UTTERANCE', text, confidence: 0.9, now: `${TODAY}T12:00:00.000Z` });
      state = r.state;
      return r.effects;
    },
  };
}

describe('who is speaking', () => {
  it.each([
    ['Main Sunita bol rahi hoon', true],
    ['मैं सुनीता बोल रही हूँ', true],
    ['मी सुनीता बोलतेय', true],
    ['मी सुनीता बोलत आहे', true],
    ['this is Sunita', true],
    ['mai Sunita Devi bol rahi hu', true],
    ['main Sunita hoon', false],
    ['मी सुनीता आहे', false],
  ])('%s → Sunita (strong: %s)', (text, strong) => {
    expect(selfIntro(text)).toMatchObject({ name: 'Sunita', strong });
  });
  it.each(['main theek hoon', 'main ghar pe hoon', 'main Ramesh ke yahan tha', 'main kaam pe hoon', 'Sunita here'])('%s is not an introduction', (text) => {
    expect(selfIntro(text)).toBeUndefined();
  });
  it('is a name while signing up, a switch otherwise', () => {
    expect(parse('main Sunita bol rahi hoon', { contractors: [], today: TODAY, onboarding: true })).toMatchObject({ intent: 'GIVE_NAME', fields: { name: 'Sunita' } });
    expect(parse('main Sunita bol rahi hoon', { contractors: [], today: TODAY })).toMatchObject({ intent: 'SWITCH_PERSON', fields: { name: 'Sunita', introStrong: true } });
  });
});

describe('phone keys', () => {
  it('keeps the person on a shared phone, and shows only the number', () => {
    expect(normalizePhone('98000 00001#2')).toBe('+919800000001#2');
    expect(normalizePhone('+919800000001#1')).toBe('+919800000001');
    expect(normalizePhone('+919800000001#x')).toBe('+919800000001');
    expect(basePhone(SUNITA)).toBe(DEMO_PHONE);
    expect(displayPhone(SUNITA)).toBe(DEMO_PHONE);
    expect(maskPhone(SUNITA)).toBe(maskPhone(DEMO_PHONE));
  });
});

describe('the household on the server', () => {
  it('adds a person with an empty diary of their own', () => {
    const db = seedDB(TODAY);
    expect(addHousehold(db, DEMO_PHONE, 'Sunita', 'सुनीता', 'hi')).toBe(SUNITA);
    expect(addHousehold(db, DEMO_PHONE, 'sunita', undefined, 'hi')).toBe(SUNITA); // same name: the same diary
    expect(householdOf(db, SUNITA).map((m) => m.name)).toEqual(['Raju', 'Sunita']);
    const s = sessionFor(db, SUNITA);
    expect(s.worker?.name).toBe('Sunita');
    expect(s.entries).toEqual([]);
    expect(s.balances.total).toBe(0);
    expect(sessionFor(db, DEMO_PHONE).balances.total).toBeGreaterThan(0); // Raju's diary is untouched
  });
  it('stops at four, and needs someone on the phone first', () => {
    const db = seedDB(TODAY);
    for (const n of ['Sunita', 'Meena', 'Kiran']) addHousehold(db, DEMO_PHONE, n, undefined, 'hi');
    expect(addHousehold(db, DEMO_PHONE, 'Pooja', undefined, 'hi')).toBe('full');
    expect(addHousehold(db, '+919999999999', 'Pooja', undefined, 'hi')).toBe('unknown');
  });
  it('keeps each PIN separate, and shares only names while locked', () => {
    const db = seedDB(TODAY);
    addHousehold(db, DEMO_PHONE, 'Sunita', undefined, 'hi');
    const raju = db.workers.find((w) => w.phone === DEMO_PHONE)!;
    raju.pinHash = pinHash(raju.id, '1234');
    const locked = sessionFor(db, DEMO_PHONE);
    expect(locked.locked).toBe(true);
    expect(locked.entries).toEqual([]);
    expect(locked.household.map((m) => [m.name, m.hasPin])).toEqual([['Raju', true], ['Sunita', false]]);
    expect(JSON.stringify(locked.household)).not.toContain(raju.pinHash);
    expect(sessionFor(db, SUNITA).locked).toBe(false);
  });
});

describe('the call', () => {
  it('offers a new diary for a new person, and makes it only on "haan"', () => {
    const c = call();
    expect(said(c.run('Main Sunita bol rahi hoon'))).toContain('Sunita ji ki alag diary banaun? Raju ji ka hisaab alag rahega');
    expect(said(c.run('Ramesh ka kitna baaki hai'))).toContain('Haan ya nahi'); // only yes or no here
    const yes = c.run('haan');
    expect(yes).toContainEqual({ type: 'createHousehold', name: 'Sunita' });
    expect(c.state.mode).toBe('ENDED');
  });
  it('"nahi" keeps the current diary', () => {
    const c = call();
    c.run('Main Sunita bol rahi hoon');
    expect(said(c.run('nahi'))).toContain('Raju ji ki diary hi chal rahi hai');
    expect(c.state.mode).toBe('AWAIT_COMMAND');
  });
  it('switches to someone already on the phone, even from a short "main Sunita hoon"', () => {
    const c = call({ household: HOUSE });
    const out = c.run('main Sunita hoon');
    expect(out).toContainEqual({ type: 'switchWorker', phone: SUNITA });
    expect(said(out)).toContain('Namaste Sunita ji');
  });
  it('never makes a person out of a short sentence, or in the middle of an entry', () => {
    expect(call().run('main Sunita hoon').some((e) => e.type === 'createHousehold' || e.type === 'switchWorker')).toBe(false);
    const c = call({ household: HOUSE });
    c.run('aaj Ramesh ki site pe kaam kiya 650 tay');
    expect(c.run('main Sunita hoon').some((e) => e.type === 'switchWorker')).toBe(false);
  });
  it('is the same person: carry on', () => {
    expect(said(call({ household: HOUSE }).run('main Raju bol raha hoon'))).toContain('aapki hi diary khuli hai');
  });

  describe('while a diary is locked', () => {
    it('lets another person switch to their own diary', () => {
      const c = call({ locked: true, household: HOUSE });
      expect(c.state.mode).toBe('ASK_PIN');
      expect(c.run('Main Sunita bol rahi hoon')).toContainEqual({ type: 'switchWorker', phone: SUNITA });
    });
    it('goes back to the PIN on "nahi", and never runs a command or opens the diary', () => {
      const c = call({ locked: true, household: HOUSE });
      c.run('Main Meena bol rahi hoon');
      expect(c.state.mode).toBe('CONFIRM_HOUSEHOLD');
      for (const t of ['Ramesh ka kitna baaki hai', 'Marathi mein bolo', 'record banao']) {
        const out = c.run(t);
        expect(c.state.mode).toBe('CONFIRM_HOUSEHOLD');
        expect(out.some((e) => e.type !== 'speak' && e.type !== 'listen')).toBe(false);
      }
      expect(said(c.run('nahi'))).toContain('PIN boliye');
      expect(c.state.mode).toBe('ASK_PIN');
    });
    it('the owner naming themselves is still asked for the PIN', () => {
      const c = call({ locked: true, household: HOUSE });
      expect(said(c.run('Main Raju bol raha hoon'))).toContain('PIN boliye');
      expect(c.state.mode).toBe('ASK_PIN');
    });
  });
});

describe('the phone line', () => {
  type Route = { POST: (req: Request) => Promise<Response> };
  let voice: Route;
  let gather: Route;
  const post = (route: Route, params: Record<string, string>) =>
    route
      .POST(new Request('http://localhost/api/ivr/x', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) }))
      .then((r) => r.text());

  beforeAll(async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-house-'));
    process.env.IVR_ALLOW_UNSIGNED = '1';
    voice = await import('@/app/api/ivr/voice/route');
    gather = await import('@/app/api/ivr/gather/route');
  });
  afterAll(() => {
    delete process.env.IVR_ALLOW_UNSIGNED;
  });

  it('makes Sunita’s diary in the same call, and saves her day into it', async () => {
    await post(voice, { CallSid: 'HH1', From: DEMO_PHONE });
    expect(await post(gather, { CallSid: 'HH1', SpeechResult: 'मैं सुनीता बोल रही हूँ', Confidence: '0.9' })).toContain('अलग डायरी बनाऊँ');
    expect(await post(gather, { CallSid: 'HH1', Digits: '1' })).toContain('नमस्ते सुनीता जी');
    // A new contractor for her: "naya thekedaar?" then the read-back, each answered with key 1 ("haan").
    let xml = await post(gather, { CallSid: 'HH1', SpeechResult: 'aaj Mahesh ki Andheri site pe kaam kiya 500 tay 500 mile', Confidence: '0.9' });
    for (let i = 0; i < 3 && !xml.includes('लिख लिया'); i++) xml = await post(gather, { CallSid: 'HH1', Digits: '1' });
    expect(xml).toContain('लिख लिया');
    const { readDB } = await import('@/lib/store/db');
    const db = await readDB();
    const sunita = db.workers.find((w) => w.phone === SUNITA);
    expect(sunita?.name).toBe('Sunita');
    expect(db.entries.filter((e) => e.workerId === sunita?.id)).toHaveLength(1);
  });
});
