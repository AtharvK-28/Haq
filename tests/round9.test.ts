// Bank SMS, the monthly naka report, and the phone line (IVR).
import { createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogState, type Effect } from '@/lib/dialog/machine';
import { matchPayer, parseBankSms } from '@/lib/sms';
import { monthlyReport, monthRange, shiftMonth } from '@/lib/report';
import { seedDB, seedNaka, DEMO_PHONE, DEMO_UNION } from '@/lib/seed';
import type { Entry } from '@/lib/types';

const TODAY = '2026-11-27';
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));

describe('reading a bank SMS', () => {
  const cs = seedDB(TODAY).contractors;

  it.each([
    ['Rs.500.00 credited to A/c XX4821 on 27-11-26 by UPI from RAMESH KUMAR. UPI Ref 633145872210 -Demo Bank', 500, '2026-11-27', 'Ramesh', '633145872210'],
    ['INR 1,200.00 credited to your A/c XXXXXX4821 on 26/11/2026. Info: UPI/P2A/633145872211/SURESH PATIL. Avl Bal INR 3,410.50', 1200, '2026-11-26', 'Suresh', '633145872211'],
    ['Dear Customer, Acct XX821 is credited with Rs 700.00 on 25-Nov-26 from ramesh.k@okdemo. UPI Ref No 633145872212.', 700, '2026-11-25', 'Ramesh', '633145872212'],
    ['आपके खाते XX4821 में ₹500 जमा हुए, 27-11-2026, रमेश से। Ref 633145872214', 500, '2026-11-27', 'Ramesh', '633145872214'],
  ])('%s', (text, amount, date, who, ref) => {
    const s = parseBankSms(text);
    expect(s).toMatchObject({ credit: true, amount, date, ref });
    expect(matchPayer(s.payer, cs)?.name).toBe(who);
  });

  it('ignores debits and OTPs', () => {
    expect(parseBankSms('Rs.450.00 debited from A/c XX4821 on 27-11-26 to VPA shop@demo. UPI Ref 633145872215').credit).toBe(false);
    expect(parseBankSms('Your OTP for login is 482911. Do not share.').credit).toBe(false);
  });

  it('"bank ka SMS aaya" asks for the SMS', () => {
    expect(parse('bank ka SMS aaya', { contractors: cs, today: TODAY }).intent).toBe('SMS_HELP');
  });
});

describe('a bank SMS in the call', () => {
  const start = (): DialogState => {
    const db = seedDB(TODAY);
    return reduce(initialState(), { type: 'START', phone: DEMO_PHONE, today: TODAY, worker: db.workers[0], contractors: db.contractors, entries: db.entries, drafts: [] }).state;
  };
  const sms = 'Rs.500.00 credited to A/c XX4821 on 27-11-26 by UPI from RAMESH KUMAR. UPI Ref 633145872210 -Demo Bank';

  it('reads it back as a bank-backed payment, saved only on "haan"', () => {
    const a = reduce(start(), { type: 'SMS', text: sms, now: `${TODAY}T10:00:00Z` });
    expect(said(a.effects)).toEqual(['Bank SMS se: Aaj, Ramesh thekedaar se 500 mile. Ab Ramesh ka baaki ₹400. Sahi hai?']);
    expect(a.effects.some((e) => e.type === 'saveEntry')).toBe(false);
    const b = reduce(a.state, { type: 'UTTERANCE', text: 'haan', confidence: 0.9, now: `${TODAY}T10:00:05Z` });
    expect(b.effects.find((e) => e.type === 'saveEntry')).toMatchObject({ entry: { kind: 'payment', paid: 500, bank: true, bankRef: '633145872210', contractorId: 'c_ramesh' } });
    // The same SMS again is not added twice.
    expect(said(reduce(b.state, { type: 'SMS', text: sms, now: `${TODAY}T10:01:00Z` }).effects)).toEqual(['Yeh SMS pehle hi likha ja chuka hai.']);
  });

  it('asks who paid when the sender is unknown', () => {
    const a = reduce(start(), { type: 'SMS', text: 'Rs 300 credited to A/c XX4821 on 27-11-26 from MAHADEV TRADERS. Ref 633145872299', now: `${TODAY}T10:00:00Z` });
    expect(said(a.effects)).toEqual(['Bank SMS: ₹300, aaj, bhejne wale: Mahadev Traders.', 'Kis thekedaar ne paise diye?']);
  });

  it('never reads out a negative balance when more than is owed comes in', () => {
    const a = reduce(start(), { type: 'SMS', text: 'INR 1,200.00 credited to your A/c XXXXXX4821 on 25/11/2026. Info: UPI/P2A/633145872211/SURESH PATIL.', now: `${TODAY}T10:00:00Z` });
    expect(said(a.effects)).toEqual(['Bank SMS se: parson, Suresh thekedaar se 1,200 mile. Yeh baaki se ₹900 zyada hai, aage ke kaam mein jud jayega. Sahi hai?']);
    const plain = reduce(start(), { type: 'UTTERANCE', text: 'Suresh ne 500 diye', confidence: 0.9, now: `${TODAY}T10:00:00Z` });
    expect(said(plain.effects)).toEqual(['Aaj, Suresh thekedaar se 500 mile. Yeh baaki se ₹200 zyada hai, aage ke kaam mein jud jayega. Sahi hai?']);
  });

  it('says so for a debit', () => {
    expect(said(reduce(start(), { type: 'SMS', text: 'Rs.450 debited from A/c XX4821 to shop@demo', now: `${TODAY}T10:00:00Z` }).effects)).toEqual(['Yeh SMS paise aane ka nahi lagta.']);
  });
});

describe('the monthly naka report', () => {
  const db = seedNaka(TODAY);

  it('knows its months', () => {
    expect(monthRange('2026-02')).toEqual(['2026-02-01', '2026-02-28']);
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });

  it('counts the month across sharing members, without names', () => {
    const r = monthlyReport(db, DEMO_UNION.id, '2026-11', TODAY, 864);
    expect(r.members).toBe(5);
    expect(r.workDays).toBeGreaterThan(20);
    expect(r.heldBack).toBeGreaterThan(0);
    expect(r.received).toBeGreaterThan(1000); // includes money paid on the day of work
    expect(r.broken).toBe(2);
    expect(r.cuts).toBe(200);
    expect(r.belowMin.days).toBeGreaterThan(0);
    const mahesh = r.contractors.find((c) => c.name === 'Mahesh');
    expect(mahesh).toMatchObject({ workers: 3, broken: 2, cuts: 200 });
    expect(r.contractors[0].heldBack).toBeGreaterThanOrEqual(r.contractors.at(-1)?.heldBack ?? 0);
    expect(JSON.stringify(r)).not.toMatch(/Raju|Sunita|Imran|Mohan|Lakshmi|98000/);
  });
});

describe('the phone line (IVR)', () => {
  type Route = { POST: (req: Request) => Promise<Response> };
  let voice: Route;
  let gather: Route;
  const post = (route: Route, params: Record<string, string>, headers: Record<string, string> = {}) =>
    route.POST(new Request('http://localhost/api/ivr/x', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(params) }));
  const text = async (r: Promise<Response>) => (await r).text();

  beforeAll(async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mh-ivr-'));
    process.env.IVR_ALLOW_UNSIGNED = '1';
    voice = await import('@/app/api/ivr/voice/route');
    gather = await import('@/app/api/ivr/gather/route');
  });
  afterAll(() => {
    delete process.env.IVR_ALLOW_UNSIGNED;
    delete process.env.TWILIO_AUTH_TOKEN;
  });

  it('greets a caller by number, in Hindi, and listens for speech or keys', async () => {
    const xml = await text(post(voice, { CallSid: 'CA1', From: '+919800000001' }));
    expect(xml).toContain('<Gather input="speech dtmf" language="hi-IN"');
    expect(xml).toContain('नमस्ते राजू जी');
    expect(xml).not.toContain('₹'); // amounts are spoken as "रुपये"
  });

  it('takes keypad answers and speech', async () => {
    const no = await text(post(gather, { CallSid: 'CA1', Digits: '2' })); // "nahi" to the claim-file offer
    expect(no).toContain('जब चाहें बोलिये'); // spoken spelling: "boliye", not "bolige"
    const asked = await text(post(gather, { CallSid: 'CA1', SpeechResult: 'Ramesh ka kitna baaki hai', Confidence: '0.9' }));
    expect(asked).toContain('900 रुपये');
  });

  it('saves a day only after "haan" (key 1), sealed like any other', async () => {
    await text(post(voice, { CallSid: 'CA2', From: '+919800000001' }));
    const read = await text(post(gather, { CallSid: 'CA2', SpeechResult: 'aaj Ramesh ki Borivali site pe kaam kiya 650 tay 200 mile', Confidence: '0.9' }));
    expect(read).toContain('सही है?');
    const { readDB } = await import('@/lib/store/db');
    const before = (await readDB()).entries.length;
    const yes = await text(post(gather, { CallSid: 'CA2', Digits: '1' }));
    expect(yes).toContain('लिख लिया');
    const after = (await readDB()).entries;
    expect(after.length).toBe(before + 1);
    expect(after.at(-1)).toMatchObject({ kind: 'work', agreed: 650, paid: 200 } satisfies Partial<Entry>);
    expect(after.at(-1)?.hash).toBeTruthy();
  });

  it('hangs up after silence', async () => {
    await text(post(voice, { CallSid: 'CA3', From: '+919800000001' }));
    expect(await text(post(gather, { CallSid: 'CA3' }))).toContain('<Gather');
    expect(await text(post(gather, { CallSid: 'CA3' }))).toContain('<Hangup/>');
  });

  it('is closed unless the request is signed (or unsigned testing is on)', async () => {
    delete process.env.IVR_ALLOW_UNSIGNED;
    expect((await post(voice, { CallSid: 'CA4', From: '+919800000001' })).status).toBe(403);
    process.env.TWILIO_AUTH_TOKEN = 'test-token';
    const params = { CallSid: 'CA5', From: '+919800000001' };
    const data = 'http://localhost/api/ivr/x' + Object.keys(params).sort().map((k) => `${k}${params[k as keyof typeof params]}`).join('');
    const sig = createHmac('sha1', 'test-token').update(data).digest('base64');
    expect((await post(voice, params, { 'X-Twilio-Signature': 'bad' })).status).toBe(403);
    expect((await post(voice, params, { 'X-Twilio-Signature': sig })).status).toBe(200);
  });
});
