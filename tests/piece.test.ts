// Piece rate ("theka", by the square foot): tilers, painters and plasterers are paid for area, and
// measurement is where their disputes start. "200 square foot, 15 rupaye foot" → ₹3,000 agreed,
// with the measure and the rate kept and sealed on the entry.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { entryHash, GENESIS } from '@/lib/chain';
import { buildLetter } from '@/lib/letter';
import { noteDetail, siteCell } from '@/lib/entryLabel';
import { checkEntry } from '@/lib/store/actions';
import type { Entry, Lang, ParseContext } from '@/lib/types';

const TODAY = '2026-11-27';
const db = seedDB(TODAY);
const ctx: ParseContext = { contractors: db.contractors, today: TODAY };

describe('hearing a piece rate', () => {
  it.each([
    ['aaj Ramesh ki Borivali site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile', 200, 'sqft', 15, 3000, 1000],
    ['आज रमेश की साइट पे 300 फ़ुट प्लास्टर किया, 12 रुपये फ़ुट के हिसाब से, 2000 मिले', 300, 'sqft', 12, 3600, 2000],
    ['Ramesh ke yahan 150 running feet skirting kiya, 20 ka foot, kuch nahi mila', 150, 'rft', 20, 3000, 0],
    ['आज रमेशकडे 250 चौरस फूट टाइल्स बसवल्या, फुटाला 18 रुपये, 2000 मिळाले', 250, 'sqft', 18, 4500, 2000],
    ['worked for Ramesh, 400 sq ft at 10 rupees per foot, received 1500', 400, 'sqft', 10, 4000, 1500],
    ['Ramesh ki site pe 200 sq ft kiya, 15 rupaye ek foot, 500 mile', 200, 'sqft', 15, 3000, 500],
    ['Ramesh ke yahan 120 वर्ग फुट, रेट 25, 1000 मिले', 120, 'sqft', 25, 3000, 1000],
  ])('"%s"', (text, qty, unit, rate, agreed, paid) => {
    const p = parse(text, ctx);
    expect(p.intent).toBe('LOG_WORK');
    expect(p.fields).toMatchObject({ pieceQty: qty, pieceUnit: unit, pieceRate: rate, agreed, paid, contractor: 'Ramesh' });
  });

  it('a total said out loud wins over the multiplication, and the rate is still kept', () => {
    const p = parse('Ramesh ki site pe 200 square foot, 15 rupaye foot, kul 2800 tay, 1000 mile', ctx);
    expect(p.fields).toMatchObject({ pieceQty: 200, pieceRate: 15, agreed: 2800, paid: 1000 });
  });

  it('the measure without a rate is kept, and the wage is asked for', () => {
    const p = parse('Ramesh ke yahan 200 foot tile lagaya, 1000 mile', ctx);
    expect(p.fields).toMatchObject({ pieceQty: 200, pieceUnit: 'sqft', paid: 1000 });
    expect(p.fields.agreed).toBeUndefined();
    expect(p.missing).toContain('agreed');
  });

  it('a day wage is unchanged', () => {
    const p = parse('aaj Ramesh ki site pe kaam kiya 650 tay 200 mile', ctx);
    expect(p.fields).toMatchObject({ agreed: 650, paid: 200 });
    expect(p.fields.pieceQty).toBeUndefined();
  });
});

let tick = 0;
const now = () => `2026-11-27T12:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;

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
  say(text: string): Array<{ deva: string; roman: string }> {
    return this.send({ type: 'UTTERANCE', text, confidence: 0.9, now: now() }).flatMap((e) => (e.type === 'speak' ? [e.text] : []));
  }
  saves(): Entry[] {
    return this.log.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));
  }
}

describe('on a call', () => {
  it('reads the measure and rate back, and saves them only after "haan"', () => {
    const call = new Call();
    const back = call.say('aaj Ramesh ki Borivali site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile');
    expect(back[0].deva).toContain('200 स्क्वेयर फ़ुट, 15 रुपये फ़ुट');
    expect(back[0].roman).toContain('3,000 tay, 1,000 mile, 2,000 baaki');
    expect(call.saves()).toHaveLength(0);
    call.say('haan');
    const e = call.saves()[0];
    expect(e).toMatchObject({ kind: 'work', agreed: 3000, paid: 1000, pieceQty: 200, pieceUnit: 'sqft', pieceRate: 15 });
  });

  it('reads it back in Marathi and English too', () => {
    const mr = new Call('mr');
    expect(mr.say('आज रमेशकडे 250 चौरस फूट टाइल्स बसवल्या, फुटाला 18 रुपये, 2000 मिळाले')[0].deva).toContain('250 चौरस फूट, फुटाला 18 रुपये');
    const en = new Call('en');
    expect(en.say('worked for Ramesh, 400 sq ft at 10 rupees per foot, received 1500')[0].roman).toContain('400 square feet at 10 rupees a foot');
  });

  it('correcting the wage drops the measure that no longer matches it', () => {
    const call = new Call();
    call.say('aaj Ramesh ki Borivali site pe 200 square foot tile lagaya, 15 rupaye foot, 1000 mile');
    call.say('haan');
    call.say('aaj ka 3000 nahi 3500 tha');
    call.say('haan');
    const fixed = call.saves().at(-1)!;
    expect(fixed.agreed).toBe(3500);
    expect(fixed.pieceQty).toBeUndefined();
    expect(fixed.pieceRate).toBeUndefined();
  });
});

describe('checked before it is stored', () => {
  const ok: Entry = { id: 'e1', workerId: 'w', contractorId: 'c', kind: 'work', date: TODAY, agreed: 3000, paid: 0, transcript: 't', confirmed: true, createdAt: `${TODAY}T10:00:00.000Z`, pieceQty: 150.5, pieceUnit: 'sqft', pieceRate: 20 };
  it('accepts a measure, unit and rate', () => expect(checkEntry(ok)).toBeUndefined());
  it.each([
    [{ pieceQty: -5 }, 'pieceQty'],
    [{ pieceRate: 0 }, 'pieceRate'],
    [{ pieceUnit: 'brass' as 'sqft' }, 'unit'],
    [{ pieceQty: undefined }, 'measure'],
  ])('rejects %o', (bad, msg) => {
    expect(checkEntry({ ...ok, ...bad })).toMatch(msg);
  });
});

describe('sealed and shown', () => {
  const base: Entry = { id: 'e1', workerId: 'w', contractorId: 'c', kind: 'work', date: TODAY, agreed: 3000, paid: 1000, transcript: 't', confirmed: true, createdAt: `${TODAY}T10:00:00.000Z`, pieceQty: 200, pieceUnit: 'sqft', pieceRate: 15 };
  it('the measure and rate are part of the seal', () => {
    expect(entryHash(base, GENESIS)).not.toBe(entryHash({ ...base, pieceQty: 180 }, GENESIS));
    expect(entryHash(base, GENESIS)).not.toBe(entryHash({ ...base, pieceRate: 12 }, GENESIS));
  });
  it('an entry without them hashes as before', () => {
    const { pieceQty: _q, pieceUnit: _u, pieceRate: _r, ...plain } = base;
    expect(entryHash(plain, GENESIS)).toBe(entryHash({ ...plain, pieceQty: undefined }, GENESIS));
  });
  it('the diary detail shows the measure × rate', () => {
    expect(noteDetail(base, 'hi')).toBe('200 स्क्वेयर फ़ुट × ₹15');
    expect(noteDetail(base, 'mr')).toBe('200 चौरस फूट × ₹15');
    expect(noteDetail(base, 'en')).toBe('200 sq ft × ₹15');
    expect(noteDetail({ ...base, pieceUnit: 'rft' }, 'en')).toBe('200 running ft × ₹15');
  });
  it('paper tables show the site with the measure', () => {
    expect(siteCell({ ...base, site: 'Borivali' }, 'en')).toBe('Borivali · 200 sq ft × ₹15');
    expect(siteCell({ ...base, site: 'Borivali', half: true }, 'en')).toBe('Borivali · 200 sq ft × ₹15');
    const { pieceQty: _q, pieceUnit: _u, pieceRate: _r, ...day } = base;
    expect(siteCell({ ...day, site: 'Borivali' }, 'en')).toBe('Borivali');
    expect(siteCell(day, 'en')).toBe('—');
  });
  it('a piece-rate day is not counted as "paid less than the agreed day rate" in the letter', () => {
    const d = seedDB(TODAY);
    const ramesh = d.contractors.find((c) => c.name === 'Ramesh')!;
    const pact: Entry = { ...base, id: 'p1', workerId: d.workers[0].id, contractorId: ramesh.id, kind: 'agreement', date: '2026-11-20', agreed: 0, paid: 0, rate: 700, pieceQty: undefined, pieceUnit: undefined, pieceRate: undefined };
    const piece: Entry = { ...base, id: 'w1', workerId: d.workers[0].id, contractorId: ramesh.id, agreed: 450, paid: 0, pieceQty: 30, pieceRate: 15 };
    const letter = buildLetter({ worker: d.workers[0], contractor: ramesh, entries: [pact, piece], today: TODAY, code: 'X' }, 'en');
    expect(letter.notes.join(' ')).not.toMatch(/paid less than this agreed rate/);
  });
});
