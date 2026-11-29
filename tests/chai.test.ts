// "Chai break": heard however the mic writes it, and answered in the middle of an entry without losing it.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogState } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';

const TODAY = '2026-11-29';
const db = seedDB(TODAY);
const worker = db.workers.find((w) => w.phone === DEMO_PHONE)!;

function call(...before: string[]) {
  let state: DialogState = reduce(initialState(), {
    type: 'START', phone: DEMO_PHONE, today: TODAY, worker, contractors: db.contractors, entries: db.entries.filter((e) => e.workerId === worker.id), drafts: [],
  }).state;
  const say = (text: string): string => {
    const step = reduce(state, { type: 'UTTERANCE', text, confidence: 0.9, now: `${TODAY}T12:00:00.000Z` });
    state = step.state;
    return step.effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : [])).join(' ');
  };
  before.forEach(say);
  return { say, get state() { return state; } };
}

describe('chai break', () => {
  it.each(['chai break', 'चाय ब्रेक', 'चाई ब्रेक', 'टी ब्रेक', 'छाय ब्रेक', 'चाय ब्रेक ले लो जरा भाई', 'tea break', 'चहा ब्रेक'])('hears "%s"', (text) => {
    expect(parse(text, { contractors: db.contractors, today: TODAY }).intent).toBe('CHAI_BREAK');
  });
  it.each(['chai ke 20 rupaye kaate', 'Ramesh ki site pe kaam kiya, chai mili'])('"%s" is not a chai break', (text) => {
    expect(parse(text, { contractors: db.contractors, today: TODAY }).intent).not.toBe('CHAI_BREAK');
  });
  it('answers while a wage is being asked, then asks again', () => {
    const c = call('nahi', 'nahi', 'Ramesh ki site pe kaam kiya');
    expect(c.state.askField).toBe('agreed');
    expect(c.say('chai break')).toMatch(/Haq ki baat.*Kitne paise tay hue/);
    expect(c.state.draft?.contractorId).toBe('c_ramesh');
    expect(c.state.askField).toBe('agreed');
  });
  it('answers during a read-back, saves nothing, and reads it back again', () => {
    const c = call('nahi', 'nahi', 'Ramesh ki Borivali site pe kaam kiya 650 tay 200 mile');
    expect(c.state.mode).toBe('CONFIRMING');
    expect(c.say('चाय ब्रेक')).toMatch(/Haq ki baat.*450 baaki\. Sahi hai/);
    expect(c.say('haan')).toMatch(/Likh liya/);
  });
  it('answers before an undo is confirmed, and still waits for the yes', () => {
    const c = call('nahi', 'nahi', 'pichhli entry hatao');
    expect(c.say('chai break')).toMatch(/Haq ki baat.*Haan ya nahi/);
    expect(c.state.mode).toBe('CONFIRM_UNDO');
  });
});
