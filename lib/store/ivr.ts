// The phone line: the same conversation over an ordinary call (server only).
//
// A Twilio-compatible voice webhook. Each call keeps its dialog state here (by CallSid); every
// turn runs the same pure reducer as the app, carries out its effects on the server (saves,
// PIN checks, co-worker requests), and answers with TwiML: <Say> for replies and <Gather> for
// speech or keypad input (1 = haan, 2 = nahi, 9 = phir se, 0 = madad, digits for amounts / PIN).
// Not wired to a provider by default: set TWILIO_AUTH_TOKEN (requests are signature-checked)
// and point the number's voice webhook at /api/ivr/voice. Nothing here is needed for the app.

import { createHmac, timingSafeEqual } from 'node:crypto';
import { initialState, reduce, expectationFor, isPinMode, SILENCE_END_S, SILENCE_NUDGE_S, type DialogEvent, type DialogState, type Effect } from '../dialog/machine';
import { mutateDB, readDB } from './db';
import { normalizePhone, sessionFor, workerByPhone } from './queries';
import { checkPin, forgetWorker, issueToken, pinHash } from './auth';
import { answerCrew, answerWitness, escalate, pledge, requestCrew, requestWitness, saveEntry, addHousehold, markPeshgi, setBuilder, setSkill, markSkillAsked } from './actions';
import { contractorReport, rateReport } from '../insights';
import { spokenText } from '../speech/ttsText';
import { todayIST } from '../today';
import type { Lang } from '../types';
import type { PaperKind } from '../paperHtml';

/** One conversation held on the server (a phone call, or a chat on the text line). */
export interface IvrCall {
  state: DialogState;
  phone: string;
  token?: string;
  silences: number;
  updated: number;
}

const g = globalThis as unknown as { __mhIvr?: Map<string, IvrCall> };
const calls = (g.__mhIvr ??= new Map());
const CALL_TTL_MS = 30 * 60 * 1000;

const LANG_CODE: Record<Lang, string> = { hi: 'hi-IN', mr: 'mr-IN', en: 'en-IN' };
/** Provider voice names (optional). Check the provider's voice list for each language. */
function voiceFor(lang: Lang): string | undefined {
  const v = { hi: process.env.IVR_VOICE_HI, mr: process.env.IVR_VOICE_MR, en: process.env.IVR_VOICE_EN }[lang];
  return v || undefined;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ───────── request authenticity ─────────

/**
 * Twilio signs each webhook: base64(HMAC-SHA1(authToken, url + sorted param names and values)).
 * Without TWILIO_AUTH_TOKEN the line is closed, unless IVR_ALLOW_UNSIGNED=1 (local testing only).
 */
export function verifyRequest(url: string, params: Record<string, string>, signature: string | null): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) return process.env.IVR_ALLOW_UNSIGNED === '1';
  if (!signature) return false;
  const base = process.env.IVR_PUBLIC_URL ? `${process.env.IVR_PUBLIC_URL.replace(/\/$/, '')}${new URL(url).pathname}${new URL(url).search}` : url;
  const data = base + Object.keys(params).sort().map((k) => `${k}${params[k]}`).join('');
  const expected = createHmac('sha1', token).update(data, 'utf8').digest('base64');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ───────── running a turn ─────────

export interface Out {
  /** text: what is spoken (Devanagari, or English); roman: the same line in Roman letters. */
  says: Array<{ text: string; roman: string; lang: Lang }>;
  /** Papers the conversation made (a chat can send them as files; a call can't show them). */
  docs: Array<{ kind: PaperKind; contractorId: string }>;
  listen: boolean;
  hangup: boolean;
}

export function step(call: IvrCall, ev: DialogEvent): Effect[] {
  const s = reduce(call.state, ev);
  call.state = s.state;
  return s.effects;
}

/** Carry out effects on the server; events they produce (reports, unlock) are fed back in. */
export async function run(call: IvrCall, first: Effect[]): Promise<Out> {
  const out: Out = { says: [], docs: [], listen: false, hangup: false };
  const queue = [...first];
  const today = todayIST();
  while (queue.length) {
    const e = queue.shift() as Effect;
    const more = (ev: DialogEvent) => queue.push(...step(call, ev));
    switch (e.type) {
      case 'speak':
        out.says.push({ text: e.lang === 'en' ? e.text.roman : e.text.deva, roman: e.text.roman, lang: e.lang });
        break;
      case 'listen':
        out.listen = true;
        break;
      case 'endSession':
        out.hangup = true;
        break;
      case 'saveEntry': {
        const saved = await mutateDB((db) => {
          const w = db.workers.find((x) => x.id === e.entry.workerId);
          return w ? saveEntry(db, w, e.entry, e.contractor) : 'unknown worker';
        });
        if (typeof saved !== 'string' && !e.quiet && (saved.corroborations ?? 0) > 0) more({ type: 'CORROBORATED', count: saved.corroborations ?? 0 });
        break;
      }
      case 'saveDraft':
        await mutateDB((db) => {
          db.drafts = [...db.drafts.filter((x) => x.id !== e.draft.id), { ...e.draft, confirmed: false }];
        });
        break;
      case 'deleteDraft':
        await mutateDB((db) => {
          db.drafts = db.drafts.filter((x) => x.id !== e.id);
        });
        break;
      case 'createWorker':
        await mutateDB((db) => {
          if (!workerByPhone(db, call.phone)) db.workers.push({ ...e.worker, phone: call.phone, createdAt: new Date().toISOString() });
        });
        break;
      case 'unlock': {
        const db = await readDB();
        const w = workerByPhone(db, call.phone);
        const result = w ? checkPin(w, e.pin) : 'wrong';
        if (result === 'ok' && w) {
          call.token = issueToken(w.id);
          const s = sessionFor(db, call.phone, call.token);
          more({ type: 'UNLOCKED', contractors: s.contractors, entries: s.entries, drafts: s.drafts, asks: s.asks });
        } else more({ type: 'PIN_REJECTED', lockedOut: result === 'locked' });
        break;
      }
      case 'setPin':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (w) {
            w.pinHash = pinHash(w.id, e.pin);
            forgetWorker(w.id);
            call.token = issueToken(w.id);
          }
        });
        break;
      case 'setUnionShare':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (w?.unionId) w.shareWithUnion = e.share;
        });
        break;
      case 'setLang':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (w) w.lang = e.lang;
        });
        break;
      case 'checkContractor': {
        const db = await readDB();
        const w = workerByPhone(db, call.phone);
        if (!w) break;
        const r = contractorReport(db, w, e.name, today);
        more({ type: 'CONTRACTOR_REPORT', report: r.enough ? r : { ...r, workers: 0, owedWorkers: 0, owed: 0, oldestDays: 0, brokenPromises: 0, cuts: 0 } });
        break;
      }
      case 'askRate': {
        const db = await readDB();
        const w = workerByPhone(db, call.phone);
        if (!w) break;
        const r = rateReport(db, w, e.site, today);
        more({ type: 'RATE_REPORT', report: r.enough ? r : { ...r, workers: 0, min: 0, max: 0, typical: 0 } });
        break;
      }
      case 'requestWitness': {
        const r = await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          return w ? requestWitness(db, w, e.entryId, e.name, e.nameDeva) : { ok: false, name: e.name };
        });
        more({ type: 'WITNESS_RESULT', ok: r.ok, name: r.name ?? e.name, nameDeva: 'nameDeva' in r ? r.nameDeva : undefined, date: e.date });
        break;
      }
      case 'requestCrew': {
        const r = await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          return w ? requestCrew(db, w, e.entryId, e.names) : { found: [], missing: [] };
        });
        more({ type: 'CREW_RESULT', found: r.found, missing: r.missing });
        break;
      }
      case 'setSkill':
      case 'skillAsked':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (!w) return;
          if (e.type === 'setSkill') setSkill(db, w, e.skill);
          else markSkillAsked(db, w, e.date);
        });
        break;
      case 'setBuilder':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (w) setBuilder(db, w, e.contractorId, e.builder, e.builderDeva);
        });
        break;
      case 'answerWitness':
      case 'answerCrew':
      case 'pledge':
      case 'escalate':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (!w) return;
          if (e.type === 'answerWitness') answerWitness(db, w, e.id, e.yes);
          else if (e.type === 'answerCrew') answerCrew(db, w, e.id, e.yes);
          else if (e.type === 'pledge') pledge(db, w, e.key, e.yes);
          else escalate(db, w, e.contractorId, e.stage);
        });
        break;
      case 'peshgiAsked':
        await mutateDB((db) => {
          const w = workerByPhone(db, call.phone);
          if (w) markPeshgi(db, w, e.contractorId, today);
        });
        break;
      case 'switchWorker':
      case 'createHousehold': {
        // Someone else on this phone: carry on the same call in their diary (their own PIN, if any).
        let key: string | undefined = e.type === 'switchWorker' ? e.phone : undefined;
        if (e.type === 'createHousehold') {
          const made = await mutateDB((db) => addHousehold(db, call.phone, e.name, e.nameDeva, call.state.lang));
          if (made !== 'full' && made !== 'unknown') key = made;
        }
        if (!key) break;
        call.phone = key;
        const s = sessionFor(await readDB(), key, undefined);
        queue.push(
          ...step(call, {
            type: 'START', phone: key, today, lang: s.worker?.lang ?? call.state.lang, worker: s.worker, locked: s.locked,
            contractors: s.contractors, entries: s.entries, drafts: s.drafts, asks: s.asks, minWage: s.minWage, minWages: s.minWages, paydays: s.paydays, household: s.household,
          }),
        );
        break;
      }
      case 'openComplaint':
        out.docs.push({ kind: 'complaint', contractorId: e.contractorId });
        break;
      case 'openClaim':
        out.docs.push({ kind: 'claim', contractorId: e.contractorId });
        break;
      case 'openRecord':
        if (e.contractorId) out.docs.push({ kind: 'record', contractorId: e.contractorId });
        break;
      default:
        // Records, letters, the note for home, the SMS sheet: screens a phone line can't show.
        // The spoken reply already says what was made; the worker can open it in the app.
        break;
    }
  }
  return out;
}

function twiml(call: IvrCall, out: Out): string {
  const lang = call.state.lang;
  const say = (t: { text: string; lang: Lang }) => {
    const voice = voiceFor(t.lang);
    return `<Say language="${LANG_CODE[t.lang]}"${voice ? ` voice="${esc(voice)}"` : ''}>${esc(spokenText(t.text, t.lang))}</Say>`;
  };
  const says = out.says.map(say).join('');
  if (out.listen && !out.hangup) {
    // Speech or keys; the reply can be interrupted, and silence still comes back here.
    return `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech dtmf" language="${LANG_CODE[lang]}" speechTimeout="auto" timeout="${SILENCE_NUDGE_S}" action="/api/ivr/gather" method="POST" actionOnEmptyResult="true">${says}</Gather></Response>`;
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${says}<Hangup/></Response>`;
}

function sweep(): void {
  const now = Date.now();
  for (const [sid, c] of calls) if (now - c.updated > CALL_TTL_MS) calls.delete(sid);
}

/** Start a server-side conversation for a phone: who it is, PIN if they have one, then the greeting. */
export async function startCall(phone: string): Promise<{ call: IvrCall; out: Out }> {
  const db = await readDB();
  const s = sessionFor(db, phone, undefined);
  const call: IvrCall = { state: initialState(), phone, silences: 0, updated: Date.now() };
  const effects = step(call, {
    type: 'START', phone, today: todayIST(), lang: s.worker?.lang, worker: s.worker, locked: s.locked,
    contractors: s.contractors, entries: s.entries, drafts: s.drafts, asks: s.asks, minWage: s.minWage, minWages: s.minWages, paydays: s.paydays, household: s.household,
  });
  return { call, out: await run(call, effects) };
}

/** A new call: who is calling, PIN if they have one, then the usual greeting. */
export async function ivrStart(callSid: string, from: string): Promise<string> {
  sweep();
  const { call, out } = await startCall(normalizePhone(from));
  calls.set(callSid, call);
  if (out.hangup) calls.delete(callSid);
  return twiml(call, out);
}

/** Map keypad digits to what the worker means right now. */
function fromDigits(state: DialogState, digits: string): string {
  if (isPinMode(state)) return digits.split('').join(' ');
  const expect = expectationFor(state);
  if (expect === 'agreed' || expect === 'paid' || expect === 'amount') return digits.replace(/#/g, '');
  if (digits === '1') return 'haan';
  if (digits === '2') return 'nahi';
  if (digits === '9') return 'phir se boliye';
  if (digits === '0') return 'madad';
  return digits.replace(/#/g, '');
}

/** One turn: what the worker said (or pressed), or silence. */
export async function ivrTurn(callSid: string, input: { speech?: string; confidence?: number; digits?: string; from?: string }): Promise<string> {
  let call = calls.get(callSid);
  if (!call) return input.from ? ivrStart(callSid, input.from) : `<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>`;
  call.updated = Date.now();
  const now = new Date().toISOString();
  let effects: Effect[];
  if (input.digits) {
    call.silences = 0;
    effects = step(call, { type: 'UTTERANCE', text: fromDigits(call.state, input.digits), confidence: 1, now });
  } else if (input.speech?.trim()) {
    call.silences = 0;
    effects = step(call, { type: 'UTTERANCE', text: input.speech, confidence: input.confidence, now });
  } else {
    call.silences++;
    effects = step(call, { type: 'SILENCE', seconds: call.silences >= 2 ? SILENCE_END_S : SILENCE_NUDGE_S, now });
  }
  const out = await run(call, effects);
  call = calls.get(callSid) ?? call;
  if (out.hangup) calls.delete(callSid);
  return twiml(call, out);
}

export function ivrCallCount(): number {
  return calls.size;
}
