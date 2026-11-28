// What happened to my complaint: handed in, hearing dates, reminders, closed, and the story read back.
import { describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedDB, DEMO_PHONE } from '@/lib/seed';
import { complaintCases, hearingNudge, openCases, paidSince } from '@/lib/complaints';
import { checkEntry } from '@/lib/store/actions';
import { entryHash } from '@/lib/chain';
import { kindLabel, noteDetail } from '@/lib/entryLabel';
import { buildMonth } from '@/lib/calendar';
import type { Entry, Lang } from '@/lib/types';

const TODAY = '2026-11-27';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : [])).join(' ');
const saved = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'saveEntry' ? [e.entry] : []));

function call(lang: Lang = 'hi', today = TODAY, entries?: Entry[]) {
  const db = seedDB(TODAY);
  let state: DialogState = reduce(initialState(), {
    type: 'START', phone: DEMO_PHONE, today, lang, worker: db.workers[0], contractors: db.contractors, entries: entries ?? db.entries, drafts: [],
  }).state;
  let n = 0;
  return {
    get state() {
      return state;
    },
    run(text: string): Effect[] {
      const r = reduce(state, { type: 'UTTERANCE', text, confidence: 0.9, now: `${today}T10:00:${String(n++).padStart(2, '0')}.000Z` });
      state = r.state;
      return r.effects;
    },
  };
}

describe('parsing', () => {
  const db = seedDB(TODAY);
  const p = (t: string) => parse(t, { contractors: db.contractors, today: TODAY });
  it.each([
    ['Ramesh ki shikayat labour office mein de di', 'COMPLAINT_FILED'],
    ['मैंने रमेश की शिकायत लेबर ऑफ़िस में दे दी', 'COMPLAINT_FILED'],
    ['रमेशची तक्रार कामगार कार्यालयात दिली', 'COMPLAINT_FILED'],
    ['I filed the complaint against Ramesh at the labour office', 'COMPLAINT_FILED'],
    ['sunwai 5 tareekh ko hai', 'COMPLAINT_HEARING'],
    ['सुनावणी 12 डिसेंबरला आहे', 'COMPLAINT_HEARING'],
    ['the hearing is on 5 December', 'COMPLAINT_HEARING'],
    ['shikayat ka kya hua?', 'COMPLAINT_STATUS'],
    ['तक्रारीचं काय झालं', 'COMPLAINT_STATUS'],
    ['what happened to my complaint', 'COMPLAINT_STATUS'],
    ['sunwai kab hai', 'COMPLAINT_STATUS'],
    ['shikayat ka faisla ho gaya', 'COMPLAINT_CLOSED'],
  ])('%s → %s', (text, intent) => expect(p(text).intent).toBe(intent));

  it('still makes the letter, and still reads a payment', () => {
    expect(p('Ramesh ki shikayat banao').intent).toBe('COMPLAINT');
    expect(p('Ramesh ne shikayat ke baad 500 diye').intent).toBe('LOG_PAYMENT');
  });
  it('reads where, and when', () => {
    expect(p('Ramesh ki shikayat labour office mein de di').fields).toMatchObject({ contractor: 'Ramesh', office: 'labour' });
    expect(p('kal police mein shikayat kar di').fields).toEqual({ date: '2026-11-26', office: 'police' }); // "kal" is yesterday here
    expect(p('Ramesh ki shikayat de di, 5 tareekh ko sunwai hai').fields).toMatchObject({ dueDate: '2026-12-05' });
    expect(p('the hearing is on 5 December').fields.dueDate).toBe('2026-12-05');
    expect(parse('sunwai 10 January ko hai', { contractors: [], today: TODAY }).fields.dueDate).toBe('2027-01-10');
  });
});

describe('the call', () => {
  it('saves a filed complaint at once as a sealed note, and "hatao" can undo it', () => {
    const c = call();
    const out = c.run('Ramesh ki shikayat labour office mein de di');
    expect(saved(out)[0]).toMatchObject({ kind: 'complaint', stage: 'filed', office: 'labour', date: TODAY, agreed: 0, paid: 0 });
    expect(said(out)).toContain('Likh liya: aaj Ramesh thekedaar ki shikayat labour office mein di');
    expect(said(c.run('hatao'))).toContain('Ramesh ki shikayat di. Hata doon?');
  });
  it('asks for the date of a hearing said without one', () => {
    expect(said(call().run('sunwai hai'))).toContain('Sunwai kab hai?');
  });
  it('tells the story back, with what has been paid since', () => {
    const c = call();
    c.run('Ramesh ki shikayat labour office mein de di');
    c.run('sunwai 5 tareekh ko hai');
    c.run('Ramesh ne 500 diye');
    c.run('haan');
    const story = said(c.run('shikayat ka kya hua?'));
    expect(story).toContain('Aapne Ramesh thekedaar ki shikayat aaj labour office mein di thi');
    expect(story).toContain('Sunwai 5 Dec ko hai');
    expect(story).toContain('Tab se unhone ₹500 diye; abhi ₹400 baaki hai');
  });
  it('closes a case and says what is still owed', () => {
    const c = call('en');
    c.run('I filed the complaint against Ramesh at the labour office');
    const out = c.run('the complaint was settled');
    expect(saved(out)[0]).toMatchObject({ stage: 'closed', contractorId: c.state.contractors.find((x) => x.name === 'Ramesh')?.id });
    expect(said(out)).toContain('Your record still shows ₹900 owed');
  });
  it('says when there is nothing on record', () => {
    expect(said(call('mr').run('तक्रारीचं काय झालं'))).toContain('Ajun konatihi takrar nondleli nahi');
  });

  it('reminds the day before, on the day, and asks for the next date after', () => {
    const c = call();
    c.run('Ramesh ki shikayat labour office mein de di, sunwai 5 tareekh ko hai');
    const entries = c.state.entries;
    const worker = seedDB(TODAY).workers[0];
    const greet = (day: string) =>
      said(reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: day, lang: 'hi', worker, contractors: c.state.contractors, entries, drafts: [] }).effects);
    expect(greet('2026-12-04')).toContain('kal Ramesh thekedaar wale maamle ki sunwai hai');
    expect(greet('2026-12-05')).toContain('Aaj Ramesh thekedaar wale maamle ki sunwai hai');
    expect(greet('2026-12-07')).toContain('sunwai parson thi. Agli tareekh');
    expect(greet('2026-12-20')).not.toContain('sunwai');
  });
});

describe('cases', () => {
  const note = (id: string, date: string, extra: Partial<Entry>): Entry => ({
    id, workerId: 'w', contractorId: 'c', kind: 'complaint', date, agreed: 0, paid: 0, transcript: '', confirmed: true, createdAt: `${date}T10:00:00Z`, ...extra,
  });
  const entries = [
    note('a', '2026-11-01', { stage: 'filed', office: 'labour' }),
    note('b', '2026-11-03', { stage: 'hearing', dueDate: '2026-11-20' }),
    { ...note('p', '2026-11-10', {}), kind: 'payment' as const, paid: 400 },
  ];
  it('follows one case per contractor', () => {
    expect(complaintCases(entries)).toEqual([{ contractorId: 'c', filedOn: '2026-11-01', office: 'labour', hearing: '2026-11-20', updatedOn: '2026-11-03' }]);
    expect(paidSince(entries, 'c', '2026-11-01')).toBe(400);
    expect(hearingNudge(entries, '2026-11-19')).toMatchObject({ when: 'tomorrow' });
  });
  it('closes, and a new filing starts a new case', () => {
    const closed = [...entries, note('d', '2026-11-25', { stage: 'closed' })];
    expect(openCases(closed)).toEqual([]);
    expect(hearingNudge(closed, '2026-11-19')).toBeUndefined();
    const again = [...closed, note('e', '2026-11-26', { stage: 'filed', office: 'police' })];
    expect(openCases(again)[0]).toMatchObject({ filedOn: '2026-11-26', office: 'police' });
    expect(openCases(again)[0].hearing).toBeUndefined();
  });
  it('is sealed and validated like any note, and shown in the diary and calendar', () => {
    const e = note('x', '2026-11-01', { stage: 'filed', office: 'labour', dueDate: '2026-11-20' });
    expect(checkEntry(e)).toBeUndefined();
    expect(checkEntry({ ...e, stage: 'won' as never })).toBe('unknown complaint stage');
    expect(entryHash(e, '0')).not.toBe(entryHash({ ...e, office: 'police' }, '0'));
    expect(kindLabel(e, 'hi')).toBe('शिकायत दी');
    expect(noteDetail(e, 'en')).toBe('labour office · hearing 20 Nov');
    const nov = buildMonth([e], '2026-11');
    expect(nov.days[0].note).toBe(true);
    expect(nov.days[19].due).toBe(true);
  });
});
