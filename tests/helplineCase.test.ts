// "Helpline pe kya bolun?": the worker's case, as short lines to say to a helpline counsellor,
// read out on the call and printed at the top of the claim file.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { caseFacts, caseLines, oldestCase } from '@/lib/caseSummary';
import { renderReply } from '@/lib/dialog/replies';
import { spokenText } from '@/lib/speech/ttsText';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx = { contractors: db.contractors, today: TODAY };
let tick = 0;
const now = () => `2026-11-27T14:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;

class Call {
  state: DialogState;
  log: Effect[];
  constructor(entries: Entry[] = db.entries) {
    const step = reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: db.contractors, entries, drafts: [] });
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

describe('asking what to say', () => {
  it.each(['helpline pe kya bolun?', 'हेल्पलाइन पर क्या बोलूं', 'labour line ko kya bataun', 'हेल्पलाइनला काय सांगू', 'what do I tell the helpline'])('"%s"', (t) => {
    expect(parse(t, ctx).intent).toBe('HELPLINE');
  });
  it('a complaint handed in at the helpline is still that', () => {
    const p = parse('helpline pe shikayat de di', ctx);
    expect(p.intent).toBe('COMPLAINT_FILED');
    expect(p.fields.office).toBe('helpline');
  });
});

describe('on a call', () => {
  it('reads out the longest-unpaid case, the number, and opens the claim file', () => {
    const call = new Call();
    const out = call.say('helpline pe kya bolun?');
    const lines = said(out);
    const c = oldestCase(db.entries, db.contractors, TODAY)!;
    expect(lines[0]).toBe('India Labourline par phone karke yeh boliye:');
    expect(lines[1]).toBe('Mera naam Raju hai, main dihaadi mazdoor hoon.');
    expect(lines[2]).toContain(`Maine ${c.name} thekedaar ke yahan`);
    expect(lines.some((l) => /baaki hai, sabse purana .* din se\./.test(l))).toBe(true);
    expect(lines.at(-1)).toBe('India Labourline ka number: 1800 833 9020, call muft hai.');
    expect(out).toContainEqual({ type: 'openClaim', contractorId: c.id });
  });

  it('a named contractor gets their own case', () => {
    expect(said(new Call().say('Ramesh ke liye helpline pe kya bolun'))[2]).toContain('Maine Ramesh thekedaar ke yahan');
  });

  it('with nothing owed, just the number', () => {
    expect(said(new Call([]).say('helpline pe kya bolun'))).toContainEqual(
      'Abhi kisi thekedaar par aapka kuch baaki nahi hai. India Labourline ka number: 1800 833 9020.',
    );
  });

  it('the voice reads the number digit by digit', () => {
    const lines = new Call().say('हेल्पलाइन पर क्या बोलूं').flatMap((e) => (e.type === 'speak' ? [e.text.deva] : []));
    expect(spokenText(lines.at(-1)!, 'hi')).toContain('एक आठ शून्य शून्य, आठ तीन तीन, नौ शून्य दो शून्य');
  });
});

describe('the lines themselves', () => {
  const ramesh = db.contractors.find((c) => c.name === 'Ramesh')!;
  const who = { name: { roman: 'Raju', deva: 'राजू' }, contractor: { roman: 'Ramesh', deva: 'रमेश' } };

  it('state the facts from the record, in each language', () => {
    const f = caseFacts(db.entries, ramesh, TODAY)!;
    expect(f.owed).toBeGreaterThan(0);
    for (const lang of ['hi', 'mr', 'en'] as const) {
      const lines = caseLines(f, who, lang, TODAY).map((l) => renderReply(l.key, l.vars, lang));
      expect(lines.length).toBeGreaterThanOrEqual(4);
      expect(lines.map((l) => l.roman).join(' ')).toContain('Ramesh');
      expect(lines.map((l) => (lang === 'en' ? l.roman : l.deva)).join(' ')).toContain(`₹${new Intl.NumberFormat('en-IN').format(f.owed)}`);
    }
  });

  it('mention broken promises, cuts and the builder only when there are some', () => {
    const base = caseFacts(db.entries, ramesh, TODAY)!;
    const keys = (f: typeof base) => caseLines(f, who, 'hi', TODAY).map((l) => l.key);
    expect(keys({ ...base, broken: 0, cuts: 0 })).not.toContain('caseBroken');
    expect(keys({ ...base, broken: 2, cuts: 150, builder: 'Lodha' })).toEqual(expect.arrayContaining(['caseBroken', 'caseCuts', 'caseBuilder']));
  });

  it('a first day in another year carries its year', () => {
    const f = { ...caseFacts(db.entries, ramesh, TODAY)!, from: '2025-12-23', to: '2026-10-27' };
    const who2 = renderReply(caseLines(f, who, 'en', TODAY)[1].key, caseLines(f, who, 'en', TODAY)[1].vars, 'en');
    expect(who2.roman).toContain('from 23 Dec 2025 to 27 Oct.');
  });

  it('nothing owed, no case', () => {
    expect(caseFacts([], ramesh, TODAY)).toBeUndefined();
  });
});
