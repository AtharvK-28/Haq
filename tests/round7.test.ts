// Six more: working offline, one entry for a whole gang, a photo as proof, "kaise baat karun?",
// learning when each contractor pays, and where wages are held back.
import { describe, expect, it, vi } from 'vitest';
import { parse } from '@/lib/parser';
import { initialState, reduce, type DialogEvent, type DialogState, type Effect } from '@/lib/dialog/machine';
import { seedNaka, seedDB, DEMO_PHONE, DEMO_UNION } from '@/lib/seed';
import { sessionFor } from '@/lib/store/queries';
import { paydaysFor, paydaySoon, usualPayday } from '@/lib/payday';
import { crewAsks } from '@/lib/crew';
import { hotspots, unpaidByDay, weekOf } from '@/lib/hotspots';
import { sealEntry, verifyChain } from '@/lib/chain';
import { kindLabel, noteDetail } from '@/lib/entryLabel';
import type { DB, Entry } from '@/lib/types';

const TODAY = '2026-11-27'; // Friday
let tick = 0;
const now = () => `2026-11-27T16:00:${String(tick++ % 60).padStart(2, '0')}.000Z`;
const said = (effects: Effect[]) => effects.flatMap((e) => (e.type === 'speak' ? [e.text.roman] : []));
const ctx = () => ({ contractors: seedDB(TODAY).contractors, today: TODAY });

class Call {
  state: DialogState;
  log: Effect[];
  constructor(db: DB, phone = DEMO_PHONE) {
    const s = sessionFor(db, phone, undefined);
    const step = reduce(initialState(), {
      type: 'START', phone, today: TODAY, worker: s.worker, contractors: s.contractors, entries: s.entries, drafts: s.drafts,
      asks: s.asks, minWage: s.minWage, paydays: s.paydays,
    });
    this.state = step.state;
    this.log = step.effects;
  }
  send(ev: DialogEvent): Effect[] {
    const step = reduce(this.state, ev);
    this.state = step.state;
    return step.effects;
  }
  run(text: string): Effect[] {
    return this.send({ type: 'UTTERANCE', text, confidence: 0.9, now: now() });
  }
  say(text: string): string[] {
    return said(this.run(text));
  }
}

describe('intents', () => {
  it.each([
    ['Ramesh se kaise baat karun?', 'HOW_TO_ASK'],
    ['रमेशकडे पैसे कसे मागू?', 'HOW_TO_ASK'],
    ['how do I ask Ramesh for my money?', 'HOW_TO_ASK'],
    ['Ramesh kab paise dete hain?', 'ASK_PAYDAY'],
    ['रमेश कोणत्या दिवशी पैसे देतात?', 'ASK_PAYDAY'],
    ['when does Ramesh usually pay?', 'ASK_PAYDAY'],
    ['Suresh ne aakhri baar kab diye?', 'ASK_LAST_PAYMENT'],
  ])('"%s" → %s', (text, intent) => expect(parse(text, ctx()).intent).toBe(intent));

  it('reads a gang leader’s crew, and a head count is not money', () => {
    const p = parse('aaj Imran, Sunita aur Mohan bhi the, Ramesh ki Borivali site pe, sabko 650 tay, 200 mile', ctx());
    expect(p.intent).toBe('LOG_WORK');
    expect(p.fields).toMatchObject({ contractor: 'Ramesh', site: 'Borivali', agreed: 650, paid: 200, crew: ['Imran', 'Sunita', 'Mohan'] });
    const q = parse('hum paanch log the Ramesh ke yahan, sabko 600 tay', ctx());
    expect(q.fields).toMatchObject({ agreed: 600 });
    expect(q.fields.paid).toBeUndefined();
    expect(q.fields.crew).toBeUndefined();
  });
});

describe('learning when each contractor pays', () => {
  it('needs a clear habit', () => {
    const sat = ['2026-11-07', '2026-11-14', '2026-11-21', '2026-10-31'];
    expect(usualPayday(sat)).toEqual({ weekday: 6, times: 4, of: 4 });
    expect(usualPayday(sat.slice(0, 3))).toBeUndefined();
    expect(usualPayday(['2026-11-07', '2026-11-09', '2026-11-10', '2026-11-11'])).toBeUndefined();
    expect(paydaySoon({ weekday: 6, times: 4, of: 4 }, TODAY)).toBe(1);
    expect(paydaySoon({ weekday: 5, times: 4, of: 4 }, TODAY)).toBe(0);
  });

  it('learns Ramesh pays on Saturdays from consenting co-workers', () => {
    const db = seedNaka(TODAY);
    expect(paydaysFor(db, db.workers[0]).c_ramesh).toMatchObject({ weekday: 6 });
    expect(paydaysFor(db, db.workers[0]).c_suresh).toBeUndefined();
  });

  it('reminds the day before payday, and answers by voice', () => {
    const call = new Call(seedNaka(TODAY));
    expect(said(call.log)[1]).toBe('Kal shanivar hai. Ramesh aam taur par shanivar ko paise dete hain, aur ₹900 baaki hai. Kal maang lijiye.');
    call.run('Ramesh ka kitna baaki hai?');
    expect(call.say('Ramesh kab paise dete hain?')[0]).toMatch(/^Ramesh aam taur par shanivar ko paise dete hain: pichhli \d+ baar mein se \d+ baar\.$/);
    expect(call.say('Suresh kis din paise deta hai?')).toEqual(['Suresh ke paise dene ka abhi koi pakka din nahi dikha.']);
  });
});

describe('"kaise baat karun?"', () => {
  it('gives a polite, firm script with the worker’s own numbers', () => {
    const call = new Call(seedNaka(TODAY));
    call.run('Ramesh ka kitna baaki hai?');
    expect(call.say('Ramesh se kaise baat karun?')).toEqual([
      'Aise boliye: “Ramesh ji, mera do din ka ₹900 baaki hai, 23 Nov se. Mere paas har din ka hisaab likha hai. Kab tak de denge? Ek pakki tareekh bata dijiye.” Woh jo din batayein, mujhe boliye, main yaad dilaungi.',
    ]);
    expect(call.say('Dinesh se kaise baat karun?')).toEqual(['Dinesh ka kuch baaki nahi hai.']);
  });
});

describe('one entry for a whole gang', () => {
  it('saves the leader’s own day after "haan", then offers it to the named crew', () => {
    const call = new Call(seedNaka(TODAY));
    call.run('Ramesh ka kitna baaki hai?');
    call.run('aaj Mohan aur Imran bhi the, Ramesh ki Borivali site pe, sabko 650 tay, 200 mile');
    const effects = call.run('haan');
    const saved = effects.find((e) => e.type === 'saveEntry');
    const req = effects.find((e) => e.type === 'requestCrew');
    expect(req).toMatchObject({ names: ['Mohan', 'Imran'] });
    expect(saved && saved.type === 'saveEntry' && req && req.type === 'requestCrew' && req.entryId === saved.entry.id).toBe(true);
    expect(said(call.send({ type: 'CREW_RESULT', found: [{ name: 'Mohan' }, { name: 'Imran' }], missing: ['Ravi'] }))).toEqual([
      'Mohan aur Imran ki diary mein bhi yeh din jayega, unki agli call par unse poochhkar.',
      'Ravi union mein nahi mile.',
    ]);
  });

  const withCrew = (entryId: string, to: string): DB => {
    const db = seedNaka(TODAY);
    const toId = db.workers.find((w) => w.name === to)?.id ?? '';
    return { ...db, crew: [{ id: 'cr1', entryId, fromWorkerId: db.workers[0].id, toWorkerId: toId, status: 'pending', createdAt: TODAY }] };
  };

  it('asks the crew member on their own call, and saves only after their own read-back', () => {
    const db = withCrew('e_seed_5', 'Mohan'); // parson, Ramesh, Borivali, 650
    expect(crewAsks(db, db.workers.find((w) => w.name === 'Mohan')?.id ?? '')).toEqual([
      { kind: 'crew', id: 'cr1', fromName: 'Raju', fromNameDeva: 'राजू', date: '2026-11-25', site: 'Borivali', contractor: 'Ramesh', agreed: 650 },
    ]);
    const call = new Call(db, '+919800000004');
    const q = said(call.log).at(-1) ?? '';
    // Mohan may first be offered an escalation; answer it, then the crew question comes.
    if (!q.startsWith('Raju')) call.run('nahi');
    expect(said(call.log.concat()).length).toBeGreaterThan(0);
    const yes = call.run('haan');
    expect(yes).toContainEqual({ type: 'answerCrew', id: 'cr1', yes: true });
    expect(yes.some((e) => e.type === 'saveEntry')).toBe(false);
    call.run('kuch nahi mila');
    const save = call.run('haan');
    expect(save.find((e) => e.type === 'saveEntry')).toMatchObject({ entry: { kind: 'work', date: '2026-11-25', agreed: 650, paid: 0, contractorId: 'c_mohan_ramesh' } });
  });

  it('does not add a day the crew member already has', () => {
    const db = withCrew('e_seed_5', 'Imran'); // Imran already logged parson at Ramesh's
    const call = new Call(db, '+919800000002');
    if (call.state.asks?.[0]?.kind !== 'crew') call.run('nahi');
    const effects = call.run('haan');
    expect(said(effects)[0]).toBe('Yeh din aapki diary mein pehle se likha hai.');
    expect(effects.some((e) => e.type === 'saveEntry')).toBe(false);
  });
});

describe('a photo as proof', () => {
  it('is sealed into the chain like any entry, and its hash is part of the seal', () => {
    const db = seedDB(TODAY);
    const photo: Entry = {
      id: 'p_1', workerId: db.workers[0].id, contractorId: 'c_ramesh', kind: 'photo', date: '2026-11-25', agreed: 0, paid: 0,
      transcript: 'photo', confirmed: true, createdAt: `${TODAY}T10:00:00.000Z`, photoHash: 'a'.repeat(64), ref: 'e_seed_5',
    };
    const chain = [...db.entries, sealEntry(photo, db.entries)];
    expect(verifyChain(chain).ok).toBe(true);
    const swapped = chain.map((e) => (e.id === 'p_1' ? { ...e, photoHash: 'b'.repeat(64) } : e));
    expect(verifyChain(swapped).ok).toBe(false);
    expect(kindLabel(photo, 'en')).toBe('Photo proof');
    expect(noteDetail(photo, 'en')).toBe(`SHA-256 ${'a'.repeat(12)}…`);
  });
});

describe('where wages are held back', () => {
  it('pays off the oldest days first', () => {
    const db = seedDB(TODAY);
    const left = unpaidByDay(db.entries);
    expect(left.get('e_seed_3')).toBe(250); // day 5's ₹200 pays day 3 first
    expect(left.get('e_seed_5')).toBe(650);
    expect(left.get('e_seed_2')).toBeUndefined();
  });

  it('groups unpaid wages by naka and week, among members who share', () => {
    const h = hotspots(seedNaka(TODAY), DEMO_UNION.id, TODAY);
    expect(h.weeks).toHaveLength(6);
    expect(h.weeks.at(-1)).toBe(weekOf(TODAY));
    expect(h.sites[0]).toMatchObject({ site: 'Dadar', owed: 7100, workers: 3 });
    expect(h.sites.map((s) => s.site)).toEqual(expect.arrayContaining(['Borivali', 'Andheri', 'Malad']));
  });
});

describe('working offline: the outbox', () => {
  it('sends waiting entries in order, and an empty flush never blocks later ones', async () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    vi.stubGlobal('window', { dispatchEvent: () => true });
    vi.stubGlobal('CustomEvent', class { constructor(public type: string, public init?: unknown) {} });
    const sent: string[] = [];
    let online = false;
    vi.stubGlobal('fetch', async (_url: string, init: { body: string }) => {
      if (!online) throw new TypeError('Failed to fetch');
      const body = JSON.parse(init.body) as { entry: Entry };
      sent.push(body.entry.id);
      return new Response(JSON.stringify(body.entry), { status: 201 });
    });
    const ob = await import('@/lib/outbox');
    expect(await ob.flush()).toBe(0); // nothing waiting: finishes at once
    const e = (id: string): Entry => ({ id, workerId: 'w', contractorId: 'c', kind: 'work', date: TODAY, agreed: 650, paid: 200, transcript: '', confirmed: true, createdAt: id });
    ob.enqueue({ entry: e('a') });
    ob.enqueue({ entry: e('b') });
    expect(await ob.flush()).toBe(0); // still offline: kept
    expect(ob.pending()).toHaveLength(2);
    online = true;
    expect(await ob.flush()).toBe(2);
    expect(sent).toEqual(['a', 'b']);
    expect(ob.pending()).toEqual([]);
    vi.unstubAllGlobals();
  });
});
