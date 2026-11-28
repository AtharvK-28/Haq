// The peshgi guard: an advance that never shrinks, or cuts beyond it. Noticed and asked, never declared.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { initialState, reduce, type Effect } from '@/lib/dialog/machine';
import { seedNaka } from '@/lib/seed';
import { sessionFor } from '@/lib/store/queries';
import { markPeshgi } from '@/lib/store/actions';
import { peshgiDue, peshgiSignals, STUCK_WORK_DAYS } from '@/lib/peshgi';
import { buildLetter } from '@/lib/letter';
import type { Entry, Lang } from '@/lib/types';

const TODAY = '2026-11-27';
const ARJUN = '+919800000006';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : [])).join(' ');

let n = 0;
const e = (kind: Entry['kind'], date: string, x: Partial<Entry> = {}): Entry => ({
  id: `p${n++}`,
  workerId: 'w',
  contractorId: 'c',
  kind,
  date,
  agreed: 0,
  paid: 0,
  transcript: '',
  confirmed: true,
  createdAt: `${date}T10:00:${String(n % 60).padStart(2, '0')}Z`,
  ...x,
});
const days = (from: number, count: number, paid: number) =>
  Array.from({ length: count }, (_, i) => e('work', `2026-11-${String(from + i).padStart(2, '0')}`, { agreed: 600, paid }));

describe('signals', () => {
  it('flags an advance that has not gone down after 10 work days', () => {
    const entries = [e('payment', '2026-11-01', { paid: 5000, advance: true }), ...days(2, STUCK_WORK_DAYS, 600)];
    expect(peshgiSignals(entries)).toEqual([expect.objectContaining({ kind: 'stuck', advance: 5000, debt: 5000, days: 10, since: '2026-11-01' })]);
  });
  it('stays quiet while the advance is being recovered, or before 10 days', () => {
    expect(peshgiSignals([e('payment', '2026-11-01', { paid: 5000, advance: true }), ...days(2, 12, 300)])).toEqual([]); // ₹300 a day recovered
    expect(peshgiSignals([e('payment', '2026-11-01', { paid: 5000, advance: true }), ...days(2, 9, 600)])).toEqual([]);
    expect(peshgiSignals(days(2, 20, 600))).toEqual([]); // no advance at all
  });
  it('counts from the latest advance, and flags a debt that grew', () => {
    const entries = [
      e('payment', '2026-11-01', { paid: 2000, advance: true }),
      ...days(2, 6, 600),
      e('payment', '2026-11-08', { paid: 2000, advance: true }),
      ...days(9, 10, 600),
    ];
    expect(peshgiSignals(entries)[0]).toMatchObject({ kind: 'stuck', advance: 4000, debt: 4000, days: 10, advanced: 4000 });
  });
  it('flags cuts beyond the advance', () => {
    const entries = [e('payment', '2026-11-01', { paid: 1000, advance: true }), ...days(2, 3, 300), e('deduction', '2026-11-05', { amount: 1500 })];
    expect(peshgiSignals(entries)).toEqual([expect.objectContaining({ kind: 'overcut', advanced: 1000, cut: 1500 })]);
  });
  it('asks again only after 30 days', () => {
    const entries = [e('payment', '2026-10-01', { paid: 5000, advance: true }), ...days(2, 10, 600)];
    expect(peshgiDue(entries, undefined, TODAY)).toBeDefined();
    expect(peshgiDue(entries, { c: '2026-11-10' }, TODAY)).toBeUndefined();
    expect(peshgiDue(entries, { c: '2026-10-20' }, TODAY)).toBeDefined();
  });
});

describe('Arjun’s call', () => {
  const db = seedNaka(TODAY);
  const s = sessionFor(db, ARJUN);
  const start = (lang: Lang, asked?: Record<string, string>) =>
    reduce(initialState(), {
      type: 'START', phone: ARJUN, today: TODAY, lang, worker: { ...s.worker!, peshgiAsked: asked }, contractors: s.contractors, entries: s.entries, drafts: [], asks: s.asks,
    });

  it('asks first, without accusing', () => {
    const st = start('hi');
    expect(said(st.effects)).toContain('Prakash thekedaar se 1 Nov ko ₹5,000 ka advance liya tha. Uske baad das din kaam kiya, phir bhi ₹5,000 baaki hai');
    expect(said(st.effects)).toContain('Kya is advance ki wajah se aap unka kaam chhod nahi sakte?');
    expect(said(st.effects)).not.toContain('bandhua');
  });
  it('on "haan": the 1976 Act, and the labour-office file', () => {
    const r = reduce(start('hi').state, { type: 'UTTERANCE', text: 'haan', confidence: 0.9, now: `${TODAY}T10:00:00Z` });
    expect(r.effects).toContainEqual({ type: 'peshgiAsked', contractorId: 'c_arjun_prakash' });
    expect(r.effects).toContainEqual({ type: 'openClaim', contractorId: 'c_arjun_prakash' });
    expect(said(r.effects)).toContain('1976 ke Bandhua Mazdoori Unmoolan kaanoon');
  });
  it('on "nahi": a gentle note, and still remembered', () => {
    const r = reduce(start('en').state, { type: 'UTTERANCE', text: 'no', confidence: 0.9, now: `${TODAY}T10:00:00Z` });
    expect(r.effects).toContainEqual({ type: 'peshgiAsked', contractorId: 'c_arjun_prakash' });
    expect(said(r.effects)).toContain('An advance should be recovered from your wages');
  });
  it('is not asked again within a month', () => {
    expect(said(start('hi', { c_arjun_prakash: '2026-11-20' }).effects)).not.toContain('advance');
  });
  it('never troubles a worker with no advance', () => {
    expect(peshgiSignals(sessionFor(db, '+919800000001').entries)).toEqual([]);
  });
  it('puts the advance in the claim file, as facts only', () => {
    const prakash = s.contractors.find((c) => c.name === 'Prakash')!;
    const notes = buildLetter({ worker: s.worker!, contractor: prakash, entries: s.entries, today: TODAY, code: 'X' }, 'en').notes.join(' ');
    expect(notes).toContain('the advance has not been recovered from my wages');
    expect(notes).not.toMatch(/bonded/i);
  });
  it('the store remembers the question per contractor', () => {
    const d = seedNaka(TODAY);
    const w = d.workers.find((x) => x.phone === ARJUN)!;
    expect(markPeshgi(d, w, 'c_arjun_prakash', TODAY)).toBe(true);
    expect(w.peshgiAsked).toEqual({ c_arjun_prakash: TODAY });
    expect(markPeshgi(d, w, 'c_ramesh', TODAY)).toBe(false); // not this worker's contractor
  });
});

describe('the phone line', () => {
  it('asks Arjun on a call and remembers it', async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-peshgi-'));
    process.env.IVR_ALLOW_UNSIGNED = '1';
    const voice = await import('@/app/api/ivr/voice/route');
    const gather = await import('@/app/api/ivr/gather/route');
    const post = (route: { POST: (r: Request) => Promise<Response> }, p: Record<string, string>) =>
      route
        .POST(new Request('http://localhost/api/ivr/x', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(p) }))
        .then((r) => r.text());
    expect(await post(voice, { CallSid: 'PG1', From: ARJUN })).toContain('काम छोड़ नहीं सकते');
    expect(await post(gather, { CallSid: 'PG1', Digits: '1' })).toContain('1976');
    const { readDB } = await import('@/lib/store/db');
    const w = (await readDB()).workers.find((x) => x.phone === ARJUN);
    expect(Object.keys(w?.peshgiAsked ?? {})).toEqual(['c_arjun_prakash']);
    delete process.env.IVR_ALLOW_UNSIGNED;
  });
});
