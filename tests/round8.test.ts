// Fun, with a purpose: "haq ki baat, chai ke saath" and festival wishes.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { chaiLine, chaiLines } from '@/lib/chai';
import { FESTIVALS, festivalOn } from '@/lib/festivals';
import type { Lang } from '@/lib/types';

const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const ctx = { contractors: seedDB('2026-11-27').contractors, today: '2026-11-27' };

function start(today: string, lang: Lang = 'hi') {
  const db = seedDB(today);
  return reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today, lang, worker: db.workers[0], contractors: db.contractors, entries: db.entries, drafts: [] });
}

describe('chai break', () => {
  it.each(['chai break', 'chai break ho jaye', 'चहा ब्रेक', 'haq ki baat', 'tea break'])('"%s" → CHAI_BREAK', (t) => expect(parse(t, ctx).intent).toBe('CHAI_BREAK'));

  it('has a line for every language, a new one each day, and the next one on asking again', () => {
    expect(chaiLines('hi').length).toBeGreaterThanOrEqual(20);
    expect(chaiLines('mr').length).toBeGreaterThanOrEqual(15);
    for (const l of [...chaiLines('hi'), ...chaiLines('mr'), ...chaiLines('en')]) {
      expect(l.deva.length).toBeGreaterThan(10);
      expect(l.roman.length).toBeGreaterThan(10);
    }
    expect(chaiLine('hi', '2026-11-27')).not.toEqual(chaiLine('hi', '2026-11-28'));
    expect(chaiLine('hi', '2026-11-27', 1)).toEqual(chaiLine('hi', '2026-11-28'));
  });

  it('speaks it in the call, and the next one if asked again', () => {
    const s = start('2026-11-27');
    const a = reduce(s.state, { type: 'UTTERANCE', text: 'chai break', confidence: 0.9, now: '2026-11-27T10:00:00Z' });
    expect(said(a.effects)[0]).toMatch(/^Haq ki baat, chai ke saath: /);
    const b = reduce(a.state, { type: 'UTTERANCE', text: 'chai break', confidence: 0.9, now: '2026-11-27T10:00:05Z' });
    expect(said(b.effects)[0]).not.toBe(said(a.effects)[0]);
    const mr = reduce(start('2026-11-27', 'mr').state, { type: 'UTTERANCE', text: 'चहा ब्रेक', confidence: 0.9, now: '2026-11-27T10:00:00Z' });
    expect(said(mr.effects)[0]).toMatch(/^Hakkachi goshta, chahasobat: /);
  });
});

describe('festival wishes', () => {
  it('knows the days', () => {
    expect(festivalOn('2026-11-08')?.id).toBe('diwali');
    expect(festivalOn('2026-11-09')?.id).toBe('diwali');
    expect(festivalOn('2026-03-19')?.id).toBe('gudipadwa');
    expect(festivalOn('2026-05-01')?.id).toBe('mayday');
    expect(festivalOn('2027-05-01')?.id).toBe('mayday');
    expect(festivalOn('2026-12-25')?.id).toBe('christmas');
    expect(festivalOn('2026-11-27')).toBeUndefined();
  });

  it('are just wishes: no money talk', () => {
    for (const f of FESTIVALS) {
      for (const lang of ['hi', 'mr', 'en'] as Lang[]) {
        expect(`${f.wish[lang].deva} ${f.wish[lang].roman}`).not.toMatch(/bonus|बोनस|paisa|पैसा|पैसे|₹|baaki|बाकी/i);
      }
    }
  });

  it('greets right after the namaste, in the worker’s language', () => {
    expect(said(start('2026-11-08').effects).slice(0, 2)).toEqual(['Namaste Raju ji. Aaj ka hisaab boliye.', 'Diwali ki shubhkaamnayein! Aapke ghar roshni aur khushiyan rahein.']);
    expect(said(start('2026-11-08', 'mr').effects)[1]).toBe('Diwalichya hardik shubhechha! Gharat anand ani prakash nando.');
    expect(said(start('2026-11-08', 'en').effects)[1]).toBe('Happy Diwali! Light and joy to your home.');
    // Gudi Padwa: Marathi for everyone.
    expect(said(start('2026-03-19').effects)[1]).toMatch(/^Gudhipadvyachya hardik shubhechha!/);
    expect(said(start('2026-11-27').effects)[1]).not.toMatch(/shubh/i);
  });
});
