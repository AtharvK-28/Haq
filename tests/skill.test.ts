// Skill level for the minimum wage: "main mistri hoon" keeps it, and the minimum compared from then on
// is that level's. Asked once (then monthly) at the start of a call when not known.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { DEFAULT_MIN_WAGES, minWageFor, minWagesFromEnv } from '@/lib/minwage';
import { setSkill } from '@/lib/store/actions';
import type { Entry, Worker } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx = { contractors: db.contractors, today: TODAY };
let tick = 0;
const now = () => `2026-11-27T16:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;

class Call {
  state: DialogState;
  log: Effect[];
  constructor(worker: Worker = db.workers[0], entries: Entry[] = db.entries) {
    const step = reduce(initialState(), {
      type: 'START', phone: DEMO_PHONE, today: TODAY, worker, contractors: db.contractors, entries, drafts: [],
      minWage: DEFAULT_MIN_WAGES[worker.skill ?? 'unskilled'], minWages: DEFAULT_MIN_WAGES,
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
  say(text: string): Effect[] {
    return this.send({ type: 'UTTERANCE', text, confidence: 0.9, now: now() });
  }
}
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const noSkill: Worker = { ...db.workers[0], skill: undefined };

describe('hearing the skill', () => {
  it.each([
    ['main mistri hoon', 'skilled'],
    ['मैं मिस्त्री हूँ', 'skilled'],
    ['मी गवंडी आहे', 'skilled'],
    ['I am a carpenter', 'skilled'],
    ['main helper hoon', 'unskilled'],
    ['मी हेल्पर आहे', 'unskilled'],
    ['main semi skilled hoon', 'semiskilled'],
    ['आधा मिस्त्री', 'semiskilled'],
  ])('"%s" → %s', (text, skill) => {
    const p = parse(text, ctx);
    expect(p.intent).toBe('SET_SKILL');
    expect(p.fields.skill).toBe(skill);
  });
  it('not when it is part of a day of work', () => {
    expect(parse('Ramesh mistri ke saath kaam kiya 650 tay 200 mile', ctx).intent).toBe('LOG_WORK');
  });
});

describe('the minimum for each level', () => {
  it('defaults, per day, from the same monthly table', () => {
    expect(DEFAULT_MIN_WAGES).toEqual({ unskilled: 864, semiskilled: 906, skilled: 964 });
    expect(Math.round(25058 / 26)).toBe(964);
    expect(Math.round(23543 / 26)).toBe(906);
  });
  it('each can be set on the server', () => {
    expect(minWagesFromEnv({ MIN_WAGE_DAILY_SKILLED: '1000' })).toEqual({ unskilled: 864, semiskilled: 906, skilled: 1000 });
    expect(minWageFor({}, 'skilled')).toMatchObject({ daily: 964, label: 'Maharashtra · Zone I · skilled construction' });
    expect(minWageFor({ MIN_WAGE_DAILY_SKILLED: '1000' }, 'skilled').source).toMatch(/MIN_WAGE_DAILY_SKILLED/);
  });
});

describe('on a call', () => {
  it('"main mistri hoon" switches the minimum: a ₹900 day is now below it', () => {
    const call = new Call();
    const out = call.say('main mistri hoon');
    expect(out).toContainEqual({ type: 'setSkill', skill: 'skilled' });
    expect(said(out)[0]).toBe('Likh liya: mistri (kushal). Ab aapke har din ka milaan sarkari rate ₹964 roz se hoga.');
    call.say('Ramesh ki site pe kaam kiya 900 tay 900 mile');
    const saved = said(call.say('haan'));
    expect(saved.join(' ')).toContain('₹964');
  });

  it('is asked once at the start of a call when not known, and the answer is kept', () => {
    const call = new Call(noSkill);
    expect(said(call.log)).toContain('Ek baat bataiye: aap mistri hain ya helper? Sarkari nyuntam rate isi se tay hota hai.');
    expect(call.state.mode).toBe('CONFIRM_ASK');
    const out = call.say('helper');
    expect(out).toContainEqual({ type: 'setSkill', skill: 'unskilled' });
    // …and the call carries on: yesterday's day is offered.
    expect(call.state.mode).toBe('CONFIRM_REPEAT');
  });

  it('a yes or no to it is remembered, so it waits a month', () => {
    const call = new Call(noSkill);
    const out = call.say('nahi');
    expect(out).toContainEqual({ type: 'skillAsked', date: TODAY });
    const asked = new Call({ ...noSkill, skillAsked: '2026-11-20' });
    expect(said(asked.log).join(' ')).not.toContain('mistri hain ya helper');
    const longAgo = new Call({ ...noSkill, skillAsked: '2026-10-01' });
    expect(said(longAgo.log).join(' ')).toContain('mistri hain ya helper');
  });

  it('is not asked of someone still being guided (under 3 days)', () => {
    expect(said(new Call(noSkill, []).log).join(' ')).not.toContain('mistri hain ya helper');
  });
});

describe('the server', () => {
  it('keeps only one of the three levels', () => {
    const d = seedDB(TODAY);
    const w = d.workers[0];
    expect(setSkill(d, w, 'skilled')).toBe(true);
    expect(w.skill).toBe('skilled');
    expect(setSkill(d, w, 'boss')).toBe(false);
    expect(w.skill).toBe('skilled');
  });
});
