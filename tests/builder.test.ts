// The builder by voice: "Ramesh ki site Lodha builder ki hai" is read back, kept on "haan", and then
// fills the principal-employer line on the letter and the helpline summary.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { buildLetter } from '@/lib/letter';
import { paperHtml } from '@/lib/paperHtml';
import { setBuilder } from '@/lib/store/actions';
import { caseFacts, caseLines } from '@/lib/caseSummary';
import type { Contractor, Entry } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx = { contractors: db.contractors, today: TODAY };
let tick = 0;
const now = () => `2026-11-27T15:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;

class Call {
  state: DialogState;
  log: Effect[];
  constructor(entries: Entry[] = db.entries, contractors: Contractor[] = db.contractors) {
    const step = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors, entries, drafts: [] });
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

describe('hearing the builder', () => {
  it.each([
    ['Ramesh ki site Lodha builder ki hai', 'Lodha', 'Ramesh'],
    ['builder Lodha hai', 'Lodha', undefined],
    ['लोढा की साइट है', 'Lodha', undefined],
    ['साइट लोढाची आहे', 'Lodha', undefined],
    ['the site belongs to Godrej', 'Godrej', undefined],
    ['Suresh ki site Hiranandani company ki hai', 'Hiranandani', 'Suresh'],
  ])('"%s"', (text, builder, contractor) => {
    const p = parse(text, ctx);
    expect(p.intent).toBe('SET_BUILDER');
    expect(p.fields.builder).toBe(builder);
    expect(p.fields.contractor).toBe(contractor);
  });

  it.each(['Mahesh ki site pe kaam kiya 700 tay 300 mile', 'Ramesh ki site kahan hai', 'Ramesh ki site hai', 'Borivali site hai', 'site pe chot lagi'])('not a builder: "%s"', (text) => {
    expect(parse(text, ctx).intent).not.toBe('SET_BUILDER');
  });
});

describe('on a call', () => {
  it('reads it back and keeps it only on "haan"', () => {
    const call = new Call();
    expect(said(call.say('Ramesh ki site Lodha builder ki hai'))).toEqual(['Ramesh thekedaar ki site Lodha ki hai. Sahi hai?']);
    const yes = call.say('haan');
    expect(yes).toContainEqual({ type: 'setBuilder', contractorId: 'c_ramesh', builder: 'Lodha' });
    expect(said(yes)[0]).toContain('Likh liya.');
    expect(call.state.contractors.find((c) => c.id === 'c_ramesh')?.builder).toBe('Lodha');
    expect(call.state.mode).toBe('AWAIT_COMMAND'); // not followed by "same as yesterday?"
  });

  it('"nahi" keeps nothing', () => {
    const call = new Call();
    call.say('builder Lodha hai');
    const no = call.say('nahi');
    expect(no.some((e) => e.type === 'setBuilder')).toBe(false);
    expect(said(no)).toEqual(['Theek hai, nahi likha.']);
  });

  it('without a contractor named, it is for the one last worked for', () => {
    const call = new Call();
    const q = said(call.say('लोढा की साइट है'))[0];
    const last = db.entries.filter((e) => e.kind === 'work').sort((a, b) => b.date.localeCompare(a.date))[0];
    const name = db.contractors.find((c) => c.id === last.contractorId)!.name;
    expect(q).toBe(`${name} thekedaar ki site Lodha ki hai. Sahi hai?`);
    expect(call.say('haan')).toContainEqual({ type: 'setBuilder', contractorId: last.contractorId, builder: 'Lodha', builderDeva: 'लोढा' });
  });

  it('with no contractor at all, it asks whose site', () => {
    expect(said(new Call([], []).say('builder Lodha hai'))).toContainEqual('Kis thekedaar ki site? Aise boliye: Ramesh ki site Lodha builder ki hai.');
  });
});

describe('where it shows', () => {
  const ramesh = { ...db.contractors.find((c) => c.id === 'c_ramesh')!, builder: 'Lodha', builderDeva: 'लोढा' };

  it('fills the principal-employer line on the letter, in the letter\'s language', () => {
    const hi = buildLetter({ worker: db.workers[0], contractor: ramesh, entries: db.entries, today: TODAY, code: 'X' }, 'hi');
    const en = buildLetter({ worker: db.workers[0], contractor: ramesh, entries: db.entries, today: TODAY, code: 'X' }, 'en');
    expect(hi.principal).toBe('लोढा');
    expect(en.principal).toBe('Lodha');
    expect(paperHtml({ kind: 'complaint', letter: en, phone: '+919800000001', code: 'X', lang: 'en' })).toContain('<span class="hint">Lodha</span>');
    const none = buildLetter({ worker: db.workers[0], contractor: { ...ramesh, builder: undefined }, entries: db.entries, today: TODAY, code: 'X' }, 'en');
    expect(none.principal).toBeUndefined();
  });

  it('and the helpline summary', () => {
    const f = caseFacts(db.entries, ramesh, TODAY)!;
    const line = caseLines(f, { name: { roman: 'Raju', deva: 'राजू' }, contractor: { roman: 'Ramesh', deva: 'रमेश' } }, 'hi', TODAY).find((l) => l.key === 'caseBuilder');
    expect(line?.vars.builder).toEqual({ roman: 'Lodha', deva: 'लोढा' });
  });
});

describe('the server keeps only a plain name, on the worker\'s own contractor', () => {
  it('accepts a name and rejects anything else', () => {
    const d = seedDB(TODAY);
    const w = d.workers[0];
    expect(setBuilder(d, w, 'c_ramesh', 'Lodha Developers', 'लोढा')).toBe(true);
    expect(d.contractors.find((c) => c.id === 'c_ramesh')).toMatchObject({ builder: 'Lodha Developers', builderDeva: 'लोढा' });
    expect(setBuilder(d, w, 'c_ramesh', '<script>alert(1)</script>')).toBe(false);
    expect(setBuilder(d, { ...w, id: 'someone_else' }, 'c_ramesh', 'Lodha')).toBe(false);
  });
});
